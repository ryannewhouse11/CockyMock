import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  FilePlus2,
  LockKeyhole,
  Plus,
  Search,
  SlidersHorizontal,
  Users,
  X,
} from "lucide-react";
import { api, type Page } from "./api";
import { label } from "./board";
import { packetIndex } from "./navigation";
import { witnessName } from "./examModel";
import { blank, type Doc, type Shelf } from "./writing";
import { options } from "./planning";
import type { Context } from "./tools";
import "./examShelf.css";

export type ShelfView = { side: string; shared: boolean; other: boolean; query: string };
type Props = {
  ctx: Context;
  data: Shelf;
  view: ShelfView;
  change: (view: ShelfView) => void;
  openDoc: (d: Doc) => void;
  created: (id: string) => Promise<void>;
  reload: () => Promise<void>;
};
type Draft = { kind: string; witness?: string };
const exams = ["DIRECT", "CROSS"];
const sides = ["PLAINTIFF", "DEFENSE"];
const types = (data: Shelf) => [
  ...exams,
  "OPENING",
  "CLOSING",
  "PRETRIAL",
  "WITNESS",
  ...(data.alternates ? ["ALTERNATE"] : []),
];
const isExam = (d: Doc) => exams.includes(d.kind) && !d.template;
function Visibility({
  shared,
  set,
  disabled = false,
  icons = false,
}: {
  shared: boolean;
  set: (on: boolean) => void;
  disabled?: boolean;
  icons?: boolean;
}) {
  return (
    <div className="scopeButtons" role="group" aria-label="Visibility">
      <button type="button" disabled={disabled} aria-pressed={!shared} onClick={() => set(false)}>
        {icons && <LockKeyhole size={16} />}Private
      </button>
      <button type="button" aria-pressed={shared} onClick={() => set(true)}>
        {icons && <Users size={17} />}Team
      </button>
    </div>
  );
}
function status(doc: Doc) {
  const approved = doc.approved === doc.version;
  return (
    <>
      {approved ? "Approved" : doc.approved ? "In revision" : "Draft"}
      {approved && <Check className="shelfCheck" size={18} strokeWidth={3} />}
    </>
  );
}
export function ExamShelf(props: Props) {
  const { ctx, data, view, change, openDoc, reload } = props;
  const { captain, pages, root, name, run } = ctx;
  const [dialog, setDialog] = useState<Draft | "settings">();
  const { shared, other, side, query } = view;
  const patch = (p: Partial<ShelfView>) => change({ ...view, ...p });
  const witnesses = packetIndex(pages)
    .filter((x) => x.section === "Witnesses")
    .map((x) => x.page);
  const byId = new Map(witnesses.map((p) => [p.source.document, witnessName(p)]));
  const lookup = (d: Doc) => (d.witness ? byId.get(d.witness) : undefined);
  const term = query.trim().toLowerCase();
  const match = (...text: (string | undefined)[]) => text.join(" ").toLowerCase().includes(term);
  const scope = data.documents.filter(
    (d) => d.shared === shared && (other ? !isExam(d) : isExam(d) && d.side === side),
  );
  const active = scope.filter((d) => !d.removed);
  const visible = active.filter((d) =>
    match(lookup(d), d.title, d.presenter ? name(d.presenter) : undefined, d.kind),
  );
  const budgets = data.budgets.filter((b) => b.side === side);
  const archived = scope.filter((d) => d.removed && match(d.title, lookup(d)));
  const others = witnesses.filter(
    (p) => !active.some((d) => d.witness === p.source.document) && match(witnessName(p)),
  );
  function item(d: Doc) {
    const witness = lookup(d);
    const duplicate =
      witness && active.some((x) => x !== d && x.witness === d.witness && x.kind === d.kind);
    const title = !d.template && witness && !duplicate ? witness : d.title;
    const subtitle =
      !d.template &&
      witness &&
      !duplicate &&
      d.title.toLowerCase() !== (witness + " · " + label(d.kind)).toLowerCase()
        ? d.title
        : undefined;
    const count =
      d.kind === "CROSS" && d.questions
        ? d.cited + " of " + d.questions + " cited"
        : d.questions + (d.questions === 1 ? " question" : " questions");
    return (
      <button className="shelfEntry" key={d.id} onClick={() => openDoc(d)} title={d.title}>
        <span>
          <strong>{title}</strong>
          {subtitle && <span className="shelfSubtitle">{subtitle}</span>}
          <span className="shelfMeta">
            {other
              ? (d.template ? "Template · " : "") + label(d.side) + " · " + label(d.kind)
              : count}{" "}
            · {status(d)}
            {d.presenter && <> · {name(d.presenter)}</>}
            {duplicate && <> · {name(d.author)}</>}
          </span>
        </span>
        <ArrowRight size={28} />
      </button>
    );
  }
  return (
    <div className="examShelf">
      <div className="pageHeading shelfHeading">
        <h1>Examinations</h1>
        {captain && (
          <button onClick={() => setDialog("settings")}>
            <SlidersHorizontal size={19} />
            Settings
          </button>
        )}
        <button
          className="primary"
          onClick={() => setDialog({ kind: other ? "OPENING" : "DIRECT" })}
        >
          <Plus size={21} />
          New document
          <ChevronDown size={18} />
        </button>
      </div>
      <div className="shelfToolbar">
        <div className="shelfSides" role="group" aria-label="Document lists">
          {sides.map((s) => (
            <button
              key={s}
              aria-pressed={!other && side === s}
              onClick={() => patch({ side: s, other: false, query: "" })}
            >
              {label(s)}
            </button>
          ))}
          <button
            className="otherTab"
            aria-pressed={other}
            onClick={() => patch({ other: true, query: "" })}
          >
            Other documents
          </button>
        </div>
        <label className="shelfSearch">
          <Search size={21} />
          <input
            aria-label={other ? "Search documents" : "Search witnesses"}
            type="search"
            placeholder={other ? "Search documents" : "Search witnesses"}
            value={query}
            onChange={(e) => patch({ query: e.target.value })}
          />
        </label>
        <Visibility shared={shared} set={(shared) => patch({ shared })} />
      </div>
      {other ? (
        <div className="otherList">
          {visible.map(item)}
          {!visible.length && (
            <p className="shelfEmpty">
              {term
                ? "No matching documents."
                : "No " + (shared ? "team" : "private") + " documents yet."}
            </p>
          )}
          {!shared && ctx.entries.some((e) => exams.includes(e.kind)) && (
            <details>
              <summary>Private quick drafts</summary>
              {ctx.oldDrafts}
            </details>
          )}
        </div>
      ) : (
        <>
          <div className="shelfColumns">
            {exams.map((kind) => {
              const plural = kind === "CROSS" ? "crosses" : "directs";
              const docs = visible.filter((d) => d.kind === kind);
              return (
                <section className="examColumn" key={kind} aria-label={label(kind)}>
                  <div className="columnTitle">
                    <h2>{label(kind)}</h2>
                    <button onClick={() => setDialog({ kind })}>
                      <Plus size={21} /> New {kind.toLowerCase()}
                    </button>
                  </div>
                  {docs.map(item)}
                  {!docs.length && (
                    <p className="shelfEmpty">
                      {term
                        ? "No matching " + plural + "."
                        : "No " + label(side) + " " + plural + " yet."}
                    </p>
                  )}
                </section>
              );
            })}
          </div>
          {others.length > 0 && (
            <details
              className="moreWitnesses"
              key={term ? "filtered" : "all"}
              open={!!term || !active.length}
            >
              <summary>Other witnesses</summary>
              {others.map((p) => (
                <div className="witnessChoice" key={p.source.document}>
                  <strong>{witnessName(p)}</strong>
                  {exams.map((kind) => (
                    <button
                      key={kind}
                      onClick={() => setDialog({ kind, witness: p.source.document })}
                    >
                      <Plus size={16} />
                      {label(kind)}
                    </button>
                  ))}
                </div>
              ))}
            </details>
          )}
          {!witnesses.length && (
            <button onClick={() => ctx.tab("Reader")}>
              Add a witness in Case room <ArrowRight size={18} />
            </button>
          )}
        </>
      )}
      {!captain && shared && !other && budgets.length > 0 && (
        <details>
          <summary>Time budgets</summary>
          {budgets.map((b) => (
            <BudgetLine key={b.category} budget={b} data={data} />
          ))}
        </details>
      )}
      {archived.length > 0 && (
        <details>
          <summary>Recently archived</summary>
          {archived.map((d) => (
            <div key={d.id} className="witnessChoice">
              {d.title}
              <button
                onClick={() =>
                  run(async () => {
                    await api(root + "/" + d.id + "/archive/true", {});
                    await reload();
                  })
                }
              >
                Restore
              </button>
            </div>
          ))}
        </details>
      )}
      {dialog && (
        <DocumentDialog
          {...props}
          witnesses={witnesses}
          initial={dialog}
          cancel={() => setDialog(undefined)}
        />
      )}
    </div>
  );
}

function Choice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="shelfField">
      <span>{title}</span>
      {children}
    </div>
  );
}
function DocumentDialog({
  ctx,
  data,
  view,
  created,
  reload,
  openDoc,
  witnesses,
  initial,
  cancel,
}: Props & { witnesses: Page[]; initial: Draft | "settings"; cancel: () => void }) {
  const settings = initial === "settings";
  const { root, captain, plan } = ctx;
  const ref = useRef<HTMLDialogElement>(null);
  const [kind, type] = useState(settings ? "DIRECT" : initial.kind);
  const [side, pickSide] = useState(view.side);
  const [shared, share] = useState(view.shared);
  const [template, makeTemplate] = useState(false);
  const [source, from] = useState("");
  const [witness, pick] = useState(
    (!settings && initial.witness) || (witnesses.length === 1 ? witnesses[0].source.document : ""),
  );
  const [custom, title] = useState<string>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");

  const exam = exams.includes(kind);
  const target = exam ? witnesses.find((p) => p.source.document === witness) : undefined;
  const suggested = target ? witnessName(target) + " · " + label(kind) : "";

  const team = template || shared;
  const templates = data.documents.filter((d) => d.template && !d.removed && d.kind === kind);
  const matches =
    target && !template
      ? data.documents.filter(
          (d) =>
            !d.template &&
            !d.removed &&
            d.kind === kind &&
            d.side === side &&
            d.shared === team &&
            d.witness === witness,
        )
      : [];
  const suffix = matches.length ? " (" + (matches.length + 1) + ")" : "";
  const value = custom ?? suggested.slice(0, 160 - suffix.length) + suffix;
  const budget = data.budgets.find((b) => b.side === side && b.category === kind);
  const [id, createdId] = useState("");
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    fail("");
    wait(true);
    try {
      if (settings) {
        await api(root + "/budget", {
          side,
          category: kind,
          seconds: Number(f.get("seconds")),
          alternates: f.has("alternates"),
        });
        await reload();
        cancel();
        return;
      }
      if (id) {
        await created(id);
        return;
      }
      if (!value.trim()) {
        fail("Give your document a title.");
        return;
      }
      const blocks = source
        ? (await api<{ versions: { blocks: unknown[] }[] }>(root + "/" + source)).versions[0].blocks
        : [{ ...blank(), section: exam ? "Background" : "" }];
      const uuid = await api<string>(root, {
        title: value.trim(),
        kind,
        side,
        shared: team,
        template,
        witness: target?.source.document ?? null,
        editors: [],
        presenter: f.get("presenter") || null,
        blocks,
      });
      createdId(uuid);
      await created(uuid);
    } catch (err) {
      fail((err as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      className="shelfDialog"
      ref={ref}
      aria-labelledby="newDocTitle"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) cancel();
      }}
    >
      <div className="modalHeading">
        <span>{settings ? <SlidersHorizontal /> : <FilePlus2 />}</span>
        <h2 id="newDocTitle">{settings ? "Exam settings" : "New document"}</h2>
        <button type="button" aria-label="Close" disabled={busy} onClick={cancel}>
          <X size={21} />
        </button>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={busy || !!id}>
          <div className="fieldPair">
            <label>
              {settings ? "Category" : "Document type"}
              <select
                value={kind}
                onChange={(e) => {
                  type(e.target.value);
                  from("");
                }}
              >
                {types(data).map((k) => (
                  <option key={k} value={k}>
                    {label(k)}
                  </option>
                ))}
              </select>
            </label>
            {exam && !settings ? (
              <label>
                Witness
                <select value={witness} onChange={(e) => pick(e.target.value)}>
                  <option value="">Unassigned</option>
                  {witnesses.map((p) => (
                    <option key={p.source.document} value={p.source.document}>
                      {witnessName(p)}
                    </option>
                  ))}
                </select>
              </label>
            ) : settings ? (
              <label>
                Time budget (seconds)
                <input
                  key={side + kind}
                  required
                  type="number"
                  name="seconds"
                  min="1"
                  max="86400"
                  defaultValue={budget?.seconds}
                />
              </label>
            ) : null}
          </div>
          {!settings && (
            <label>
              Document title
              <input
                maxLength={160}
                required
                placeholder="Give your document a title"
                value={value}
                onChange={(e) => title(e.target.value)}
              />
            </label>
          )}
          <div className="fieldPair">
            <Choice title="Side">
              <div className="scopeButtons" role="group" aria-label="Side">
                {sides.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={side === s}
                    onClick={() => pickSide(s)}
                  >
                    {label(s)}
                  </button>
                ))}
              </div>
            </Choice>
            {!settings && (
              <Choice title="Visibility">
                <Visibility shared={team} disabled={template} set={share} icons />
              </Choice>
            )}
          </div>
          {settings ? (
            <>
              <label className="checkLine">
                <input type="checkbox" name="alternates" defaultChecked={data.alternates} />
                Enable alternate exams for the team
              </label>
              {data.budgets
                .filter((b) => b.side === side)
                .map((b) => (
                  <BudgetLine key={b.category} budget={b} data={data} />
                ))}
            </>
          ) : (
            <>
              {matches.length > 0 && (
                <div className="existingExam">
                  <strong>Already on this side</strong>
                  {matches.map((d) => (
                    <button type="button" key={d.id} onClick={() => openDoc(d)}>
                      Open {d.title} <ArrowRight size={16} />
                    </button>
                  ))}
                </div>
              )}
              {templates.length > 0 && (
                <label>
                  Start from
                  <select value={source} onChange={(e) => from(e.target.value)}>
                    <option value="">Blank document</option>
                    {templates.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {captain && team && !template && (
                <label>
                  Presenter
                  <select name="presenter">
                    <option value="">Unassigned</option>
                    {options(plan)}
                  </select>
                </label>
              )}
              {captain && (
                <label className="checkLine">
                  <input
                    type="checkbox"
                    checked={template}
                    onChange={(e) => makeTemplate(e.target.checked)}
                  />
                  Save as a shared template
                </label>
              )}
            </>
          )}
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <div className="modalFooter">
          <button type="button" disabled={busy} onClick={cancel}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy
              ? "Saving…"
              : settings
                ? "Save settings"
                : id
                  ? "Open document"
                  : template
                    ? "Create template"
                    : matches.length
                      ? "Create another"
                      : "Create document"}
            {!settings && <ArrowRight size={18} />}
          </button>
        </div>
      </form>
    </dialog>
  );
}

function BudgetLine({ data, budget: b }: { data: Shelf; budget: Shelf["budgets"][number] }) {
  const used = data.documents
    .filter(
      (d) => d.shared && !d.template && !d.removed && d.side === b.side && d.kind === b.category,
    )
    .reduce((a, d) => a + (d.actual || d.target), 0);
  return (
    <div className="budgetLine">
      {label(b.category)}
      <span>
        {used} / {b.seconds} seconds {used > b.seconds ? " · Over budget" : ""}
      </span>
    </div>
  );
}
