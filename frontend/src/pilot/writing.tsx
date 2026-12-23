import { ExamWorkspace, ExamStart, type ExamTarget } from "./exam";
import { fromWire, toWire, rangeLinks } from "./examModel";
import {
  Link2,
  CircleCheck,
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  Timer,
  Play,
  ArrowLeft,
  BookOpen,
  PenLine,
  ArrowRight,
} from "lucide-react";
import { CitationReview } from "./review";
import { EvidencePanel, Passage } from "./evidence";
import { useEffect, useState, useRef } from "react";
import { api } from "./api";
import { date, form, options } from "./planning";
import type { Context } from "./tools";
export type Block = {
  id: string;
  section: string;
  prompt: string;
  answer: string;
  notes: string;
  objection: string;
  yes: string;
  no: string;
  evidence: string | null;
  retained?: boolean;
};
export type Doc = {
  team: string;
  witness: string | null;
  id: string;
  author: string;
  editable: boolean;
  template: boolean;
  title: string;
  kind: string;
  side: string;
  target: number;
  actual: number;
  shared: boolean;
  editors: string[];
  presenter: string;
  approved: number;
  version: number;
  removed: string;
};
type Shelf = {
  documents: Doc[];
  budgets: { side: string; category: string; seconds: number }[];
  alternates: boolean;
};
type Version = { at: string; author: string; version: number; blocks: Block[] };
type Detail = {
  versions: Version[];
  comments: { id: string; parent: string; body: string; author: string; suggestion: boolean }[];
  people: { person: string; block: string; cursor_position: number }[];
  times: { block: string; seconds: number; at: string }[];
};
export const blank = (): Block => ({
  id: crypto.randomUUID(),
  section: "",
  prompt: "",
  answer: "",
  notes: "",
  objection: "",
  yes: "",
  no: "",
  evidence: null,
});
const sides = ["PLAINTIFF", "DEFENSE"];
export function Writing(ctx: Context) {
  const { run, root, plan, captain, name } = ctx;
  const [target, switchTo] = useState<ExamTarget>();
  const [filter, filterBy] = useState("All");
  const [data, set] = useState<Shelf>(),
    [id, select] = useState("");
  async function load() {
    set(await api(root));
  }
  useEffect(() => {
    run(load);
  }, [root]);
  if (!data) return <p>Loading writing desk…</p>;
  const d = data.documents.find((x) => x.id === id);
  const picker = (
    <ExamStart
      {...ctx}
      documents={data.documents}
      target={target}
      cancel={() => switchTo(undefined)}
      select={async (id) => {
        await load();
        select(id);
        switchTo(undefined);
        window.scrollTo(0, 0);
      }}
    />
  );
  if (d && !d.removed)
    return (
      <>
        {target && picker}
        <Editor
          key={d.id}
          switchTo={switchTo}
          {...ctx}
          d={d}
          reload={load}
          close={() => {
            select("");
            run(load);
          }}
        />
      </>
    );
  const kinds = [
    "DIRECT",
    "CROSS",
    "OPENING",
    "CLOSING",
    "PRETRIAL",
    "WITNESS",
    ...(data.alternates ? ["ALTERNATE"] : []),
  ];
  return (
    <>
      <div className="examShelf">
        <h1>Examinations</h1>
        {picker}
      </div>
      <div className="examSettings noPrint">
        <details className="panel noPrint">
          <summary>
            <Plus size={16} />
            New document
          </summary>
          <form
            onSubmit={(e) => {
              const f = form(e);
              run(async () => {
                const blocks = f.source
                  ? (await api<Detail>(root + "/" + f.source)).versions[0].blocks
                  : [blank()];
                const uuid = await api<string>(root, {
                  title: f.title,
                  kind: f.kind,
                  side: f.side,
                  template: !!f.template,
                  shared: !!f.shared || !!f.template,
                  editors: [],
                  target: 0,
                  blocks,
                });
                await load();
                select(uuid);
              });
            }}
          >
            <label>
              Document title
              <input required name="title" />
            </label>
            <div className="pair">
              <label>
                Type
                <select name="kind">
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Side
                <select name="side">
                  {sides.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Start from
              <select name="source">
                <option value="">Blank page</option>
                {data.documents
                  .filter((x) => x.template && !x.removed)
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              <input name="shared" type="checkbox" /> Share with team
            </label>
            {captain && (
              <label>
                <input name="template" type="checkbox" /> Create a shared template
              </label>
            )}
            <button className="primary">Create document</button>
          </form>
        </details>
        {captain && (
          <details className="panel noPrint">
            <summary>Time budgets and alternates</summary>
            <form
              onSubmit={(e) => {
                const f = form(e);
                run(async () => {
                  await api(root + "/budget", {
                    ...f,
                    seconds: +f.seconds,
                    alternates: !!f.alternates,
                  });
                  await load();
                });
              }}
            >
              <label>
                Side
                <select name="side">
                  {sides.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select name="category">
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Seconds
                <input type="number" name="seconds" required min="1" />
              </label>
              <label>
                <input type="checkbox" name="alternates" defaultChecked={data.alternates} /> Enable
                alternate exams
              </label>
              <button>Set budget</button>
            </form>
          </details>
        )}
        {ctx.entries.some((e) => ["DIRECT", "CROSS"].includes(e.kind)) && (
          <details className="panel">
            <summary>Private quick drafts</summary>
            {ctx.oldDrafts}
          </details>
        )}
      </div>
      {data.budgets.map((b) => {
        const used = data.documents
          .filter(
            (x) =>
              x.side === b.side && x.kind === b.category && x.shared && !x.removed && !x.template,
          )
          .reduce((a, x) => a + (x.actual || x.target), 0);
        return (
          <p key={b.side + b.category}>
            {b.side} · {b.category} · {used} / {b.seconds} seconds{" "}
            {used > b.seconds ? "· Over budget" : "· " + (b.seconds - used) + "s left"}
          </p>
        );
      })}
      <div className="bar docFilters">
        {["All", ...new Set(data.documents.map((x) => x.kind))].map((kind) => (
          <button key={kind} aria-pressed={filter === kind} onClick={() => filterBy(kind)}>
            {kind === "All" ? "All documents" : kind[0] + kind.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
      {!data.documents.length && (
        <div className="noteEmpty">
          <PenLine />
          <strong>No documents yet</strong>
          <p>Select a witness above or start a new document.</p>
        </div>
      )}
      <div className="docList">
        {data.documents
          .filter((x) => filter === "All" || x.kind === filter)
          .map((x) => (
            <article key={x.id}>
              <small>
                {x.shared ? "Team" : "Private"} · {x.side} · {x.kind}{" "}
                {x.template ? "· Template" : ""}
              </small>
              <h3>{x.title}</h3>
              <small>
                Target {x.target ? x.target + "s" : "unset"} · Last rehearsal{" "}
                {x.actual ? x.actual + "s" : "—"}
              </small>
              <p>
                {name(x.presenter || x.author)} ·{" "}
                {x.approved === x.version ? "Approved" : "Revision " + x.version}
              </p>
              {x.removed ? (
                <button
                  onClick={() =>
                    run(async () => {
                      await api(root + "/" + x.id + "/archive/true", {});
                      await load();
                    })
                  }
                >
                  Restore
                </button>
              ) : (
                <button onClick={() => select(x.id)}>
                  Open document <ArrowRight size={16} />
                </button>
              )}
            </article>
          ))}
      </div>
    </>
  );
}
async function readDetail(url: string) {
  const detail = await api<Detail>(url);
  return {
    ...detail,
    versions: detail.versions.map((v) => ({ ...v, blocks: v.blocks.map(fromWire) })),
  };
}
function Editor({
  switchTo,
  open,
  refreshSources,
  d,
  root,
  name,
  plan,
  links: annotations,
  pages,
  entries,
  run,
  captain,
  close,
  reload,
}: Context & {
  switchTo: (t: ExamTarget) => void;
  d: Doc;
  close: () => void;
  reload: () => Promise<void>;
}) {
  const [full, setFull] = useState(false);
  const [witness, viewWitness] = useState(false),
    [hidden, collapse] = useState<string[]>([]);
  const [pace, rate] = useState(130),
    [scope, track] = useState(""),
    [layout, printAs] = useState("Full"),
    [compare, choose] = useState(0);
  const drag = useRef(-1);
  const url = root + "/" + d.id;
  const [detail, set] = useState<Detail>(),
    [blocks, update] = useState<Block[]>([]),
    [version, rev] = useState(0),
    [error, warn] = useState(""),
    [saving, wait] = useState(false),
    [focus, point] = useState(0),
    [show, toggle] = useState(true),
    [present, mode] = useState(false),
    [start, time] = useState(0),
    [elapsed, tick] = useState(0);
  const saved = useRef<Block[]>([]),
    cursor = useRef({ block: "", position: 0 });
  const dirty = version > 0 && saved.current !== blocks;
  const latestBlocks = useRef(blocks);
  latestBlocks.current = blocks;
  function accept(v: Version) {
    point(0);
    saved.current = v.blocks;
    update(v.blocks);
    rev(v.version);
    warn("");
  }
  async function refresh() {
    const v = await readDetail(url);
    set(v);
    return v.versions[0];
  }
  useEffect(() => {
    run(async () => accept(await refresh()));
  }, [url]);
  useEffect(() => {
    if (!dirty) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    function protect(e: MouseEvent) {
      if (
        (e.target as Element).closest("header,nav,.tabs") &&
        !(e.target as Element).closest(".findButton,.identity,.navToggle") &&
        !confirm("Leave and discard unsaved changes?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", guard);
    document.addEventListener("click", protect, true);
    return () => {
      window.removeEventListener("beforeunload", guard);
      document.removeEventListener("click", protect, true);
    };
  }, [dirty]);
  useEffect(() => {
    if (!dirty || saving || error) return;
    const timer = setTimeout(async () => {
      wait(true);
      try {
        const v = await api<number>(url + "/save", { version, blocks: blocks.map(toWire) });
        saved.current = blocks;
        rev(v);
        await refresh();
      } catch (e) {
        warn((e as Error).message);
        await refresh().catch(() => {});
      } finally {
        wait(false);
      }
    }, 950);
    return () => clearTimeout(timer);
  }, [dirty, blocks, saving, error, version, url]);
  useEffect(() => {
    if (!version || saving) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const [p] = await api<{ version: number; comments: number; people: Detail["people"] }[]>(
          url + "/presence",
          cursor.current,
        );
        if (!active) return;
        if (p.version !== version || p.comments !== detail?.comments.length) {
          const v = await readDetail(url);
          if (!active) return;
          set(v);
          if (p.version !== version) {
            if (!dirty && latestBlocks.current === saved.current) accept(v.versions[0]);
            else warn("Revision conflict. Compare versions.");
          }
        } else set((old) => old && { ...old, people: p.people });
      } catch {
        if (active) warn("Connection interrupted. Check your access and retry.");
      }
    }, 6000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [version, saving, dirty, detail?.comments.length, url]);
  useEffect(() => {
    if (!start) return;
    const timer = setInterval(() => tick(Math.floor((Date.now() - start) / 1000)), 250);
    return () => clearInterval(timer);
  }, [start]);
  if (!detail || !blocks.length) return <p>Opening document…</p>;
  const latest = detail.versions[0],
    edit = d.editable && !present && !witness,
    locked = dirty || saving || !!error;
  function patch(i: number, changes: Partial<Block>) {
    update(blocks.map((b, j) => (j === i ? { ...b, ...changes } : b)));
  }
  function move(i: number, j: number) {
    const next = blocks.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    update(next);
    point(j);
  }
  function post(path: string, value = {}, el?: HTMLFormElement) {
    run(async () => {
      await api(url + "/" + path, value);
      el?.reset();
      await refresh();
      await reload();
    });
  }
  const ids = new Set(
    [...blocks, ...detail.versions.flatMap((v) => v.blocks)].flatMap((b) =>
      b.evidence ? [b.evidence] : [],
    ),
  );
  const links = [...annotations, ...rangeLinks(ids, pages, open, d.side)];
  const isExam = d.kind === "DIRECT" || d.kind === "CROSS";
  const compact = isExam && !full;
  const visibleLinks = links.filter((l) => !d.shared || l.team);
  const stale = blocks.filter(
    (b) => b.evidence && !b.retained && !visibleLinks.find((l) => l.id === b.evidence)?.latest,
  );
  const incomplete =
    d.kind === "CROSS" &&
    blocks.some((b) => !b.prompt.trim() || !visibleLinks.some((l) => l.id === b.evidence));
  const words = blocks
    .map((b) => b.prompt + " " + b.answer)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return (
    <>
      {compact && (
        <ExamWorkspace
          {...{
            d,
            blocks,
            pages,
            links: visibleLinks,
            focus,
            point,
            update,
            locked,
            version,
            dirty,
            saving,
            switchTo,
            close,
            refreshSources,
          }}
          failed={!!error}
          cursor={(block, position) => {
            cursor.current = { block, position };
          }}
          rehearse={() => {
            mode(true);
            setFull(true);
            window.scrollTo(0, 0);
          }}
          expand={() => setFull(true)}
        />
      )}
      <div className={compact ? "paperCopy" : "examContents"}>
        <div className="bar noPrint deskActions">
          {isExam && (
            <button
              onClick={() => {
                viewWitness(false);
                mode(false);
                setFull(false);
                window.scrollTo(0, 0);
              }}
            >
              <ArrowLeft size={16} />
              Return to {d.kind === "CROSS" ? "cross" : "direct"}
            </button>
          )}
          <button disabled={locked} onClick={close}>
            <ArrowLeft size={16} />
            All documents
          </button>
          <button
            aria-pressed={witness}
            onClick={() => {
              viewWitness(!witness);
              mode(false);
              toggle(true);
            }}
          >
            <BookOpen size={16} />
            {witness ? "Exit witness view" : "Witness view"}
          </button>
          <button
            onClick={() => {
              viewWitness(false);
              mode(!present);
            }}
          >
            <Play size={15} />
            {present ? "Return to desk" : "Rehearse"}
          </button>
          <button onClick={() => toggle(!show)}>{show ? "Hide answers" : "Show answers"}</button>
          <button
            disabled={!!start && !elapsed}
            onClick={() => {
              if (start) {
                post("time", { seconds: elapsed, block: scope });
                time(0);
              } else {
                time(Date.now());
                tick(0);
              }
            }}
          >
            <Timer size={16} />
            {start ? "Record " + elapsed + "s" : "Start timer"}
          </button>
        </div>
        <details className="panel noPrint timing">
          <summary>Timing and print options</summary>
          <div className="pair">
            <label>
              Words per minute
              <select value={pace} onChange={(e) => rate(+e.target.value)}>
                {[90, 100, 110, 120, 130, 140, 150, 160, 180, 200].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Time this part
              <select disabled={!!start} value={scope} onChange={(e) => track(e.target.value)}>
                <option value="">Entire document</option>
                {blocks.map((b, i) => (
                  <option key={b.id} value={b.id}>
                    {i + 1}. {b.section || b.prompt.slice(0, 48)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Print layout
              <select value={layout} onChange={(e) => printAs(e.target.value)}>
                <option>Full</option>
                <option>Questions only</option>
                <option>Witness</option>
              </select>
            </label>
          </div>
        </details>
        <h3 className="scriptTitle">
          {d.title}
          <span className="noPrint">{d.side.toLowerCase()}</span>
        </h3>
        <div className="onlyPrint">
          {d.side} · {d.kind} · Revision {version} ·{" "}
          {d.approved === version && !dirty ? "Approved" : "Draft"} · {layout}
        </div>
        {locked && (
          <strong className="onlyPrint">Unsaved draft · check changes before using</strong>
        )}
        {stale.length > 0 && (
          <div className="conflict">
            <strong>
              {stale.length} citation{stale.length === 1 ? "" : "s"} to review
            </strong>
            <button
              className="noPrint"
              onClick={() =>
                document.getElementById("q-" + stale[0].id)?.scrollIntoView({ block: "center" })
              }
            >
              Go to first
            </button>
          </div>
        )}
        {d.kind === "CROSS" && !witness && (
          <details className="panel noPrint">
            <summary>Cross matrix</summary>
            {blocks.map((b, i) => (
              <div key={b.id}>
                <strong>
                  {i + 1}. {b.prompt}
                </strong>
                <div className="pair">
                  <p>Yes · {b.yes || "No follow-up"}</p>
                  <p>No · {b.no || "No follow-up"}</p>
                </div>
                {edit && (
                  <button
                    className="noPrint"
                    onClick={() => {
                      const fields = document
                        .getElementById("q-" + b.id)
                        ?.querySelector<HTMLDetailsElement>(".prepFields");
                      if (fields) {
                        fields.open = true;
                        fields.scrollIntoView({ block: "center" });
                        fields
                          .querySelector<HTMLTextAreaElement>(".field-yes textarea")
                          ?.focus({ preventScroll: true });
                      }
                    }}
                  >
                    Edit branches
                  </button>
                )}
              </div>
            ))}
          </details>
        )}
        {compare > 0 && !witness && (
          <article className="noPrint">
            <button onClick={() => choose(0)}>Close comparison</button>
            <div className="pair">
              {[detail.versions.find((v) => v.version === compare)?.blocks || [], blocks].map(
                (list, index) => (
                  <div key={index}>
                    <b>{index ? "Current draft" : "Revision " + compare}</b>
                    {list.map((b) => (
                      <p key={b.id}>
                        {b.section} {b.prompt} {b.answer} {b.notes} {b.objection} {b.yes} {b.no}{" "}
                        {links.find((l) => l.id === b.evidence)?.label}
                      </p>
                    ))}
                  </div>
                ),
              )}
            </div>
          </article>
        )}
        <small className="noPrint scriptMeta">
          <CircleCheck size={16} /> {d.kind} · {words} words · ~{Math.ceil((words * 60) / pace)}s at{" "}
          {pace} wpm {d.target ? "· Target " + d.target + "s" : ""} ·{" "}
          {dirty ? "Unsaved changes" : saving ? "Saving…" : "Saved v" + version}{" "}
          {d.approved === version && !dirty ? "· Approved" : ""}
        </small>
        {detail.people.map((p) => (
          <small className="noPrint" key={p.person}>
            {name(p.person)} · section {blocks.findIndex((b) => b.id === p.block) + 1} · character{" "}
            {p.cursor_position}
          </small>
        ))}
      </div>
      {error && (
        <article role="alert">
          {error}
          {latest.version !== version ? (
            <>
              <MergeDraft
                key={latest.version}
                base={saved.current}
                local={blocks}
                remote={latest.blocks}
                links={visibleLinks}
                apply={(next) => {
                  point(0);
                  saved.current = latest.blocks;
                  update(next);
                  rev(latest.version);
                  warn("");
                }}
              />
              <button onClick={() => accept(latest)}>Discard my edits and load latest</button>
              <button
                onClick={() => {
                  saved.current = latest.blocks;
                  rev(latest.version);
                  warn("");
                }}
              >
                Save my edited copy as next revision
              </button>
            </>
          ) : (
            <button onClick={() => warn("")}>Retry</button>
          )}
        </article>
      )}
      <div className={compact ? "paperCopy" : "examContents"}>
        <div
          className={
            (present || witness ? "flow" : "writingGrid") +
            (witness ? " witnessMode" : present ? " presentation" : "")
          }
        >
          <section className="flow">
            {blocks.map((b, i) => {
              const source = visibleLinks.find((x) => x.id === b.evidence);
              return (
                <article
                  data-question={i + 1}
                  data-current={focus === i}
                  id={"q-" + b.id}
                  className={
                    layout === "Full" ? "" : layout === "Witness" ? "witnessPrint" : "promptPrint"
                  }
                  key={b.id}
                  onDragOver={(e) => {
                    if (drag.current >= 0) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (drag.current >= 0) move(drag.current, i);
                    drag.current = -1;
                  }}
                  onFocus={() => point(i)}
                  onClick={() => point(i)}
                >
                  {edit ? (
                    <>
                      <div className="bar noPrint reorder">
                        <b
                          draggable
                          onDragStart={(e) => {
                            drag.current = i;
                            e.dataTransfer.setData("text/plain", String(i + 1));
                          }}
                          onDragEnd={() => (drag.current = -1)}
                          style={{ cursor: "grab" }}
                        >
                          ⠿ {i + 1}
                        </b>
                        <button
                          title="Move up"
                          aria-label="Move up"
                          disabled={!i}
                          onClick={() => move(i, i - 1)}
                        >
                          <ArrowUp size={17} />
                        </button>
                        <button
                          title="Move down"
                          aria-label="Move down"
                          disabled={i === blocks.length - 1}
                          onClick={() => move(i, i + 1)}
                        >
                          <ArrowDown size={17} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            update([...blocks.slice(0, i + 1), blank(), ...blocks.slice(i + 1)]);
                            point(i + 1);
                            requestAnimationFrame(() =>
                              document
                                .querySelectorAll<HTMLTextAreaElement>(".field-prompt textarea")
                                [i + 1]?.focus(),
                            );
                          }}
                        >
                          <Plus size={17} />
                          Insert below
                        </button>
                        <button
                          title="Remove"
                          aria-label="Remove"
                          disabled={blocks.length === 1}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (
                              (b.prompt ||
                                b.answer ||
                                b.notes ||
                                b.objection ||
                                b.yes ||
                                b.no ||
                                b.evidence ||
                                b.section) &&
                              !confirm("Remove this section and its notes from the draft?")
                            )
                              return;
                            update(blocks.filter((x) => x !== b));
                            point(0);
                          }}
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                      <div className="answerTools noPrint">
                        <button
                          className="mobileEvidence noPrint"
                          onClick={() => {
                            point(i);
                            const evidence =
                              document.querySelector<HTMLDetailsElement>(".evidencePanel");
                            if (evidence) {
                              evidence.open = true;
                              evidence.scrollIntoView({ block: "start" });
                              evidence.querySelector("summary")?.focus({ preventScroll: true });
                            }
                          }}
                        >
                          Find evidence
                        </button>
                        {show && (
                          <button
                            className="noPrint answerControl"
                            aria-expanded={!hidden.includes(b.id)}
                            onClick={() =>
                              collapse(
                                hidden.includes(b.id)
                                  ? hidden.filter((id) => id !== b.id)
                                  : [...hidden, b.id],
                              )
                            }
                          >
                            {hidden.includes(b.id) ? "Reveal answer" : "Collapse answer"}
                          </button>
                        )}
                      </div>
                      {(
                        [
                          ["section", "prompt", "answer"],
                          ["objection", "yes", "no", "notes"],
                        ] as const
                      ).map((group, j) => {
                        const fields = group
                          .filter(
                            (k) =>
                              ((show && !hidden.includes(b.id)) || k !== "answer") &&
                              (d.kind === "CROSS" || !["yes", "no"].includes(k)),
                          )
                          .map((k) => (
                            <label key={k} className={"noPrint field-" + k}>
                              <span>
                                {k === "prompt"
                                  ? "Question or script"
                                  : k === "yes" || k === "no"
                                    ? "If " + k
                                    : k[0].toUpperCase() + k.slice(1)}
                              </span>
                              <textarea
                                placeholder={
                                  k === "section"
                                    ? "Section heading"
                                    : k === "prompt"
                                      ? "Write your question…"
                                      : k === "answer"
                                        ? "Expected answer…"
                                        : undefined
                                }
                                rows={1}
                                value={b[k]}
                                onSelect={(e) =>
                                  (cursor.current = {
                                    block: b.id,
                                    position: e.currentTarget.selectionStart,
                                  })
                                }
                                onChange={(e) => patch(i, { [k]: e.target.value })}
                              />
                            </label>
                          ));
                        return j === 0 ? (
                          <div key="text" className="coreFields noPrint">
                            {fields}
                          </div>
                        ) : (
                          <details key="prep" className="prepFields noPrint">
                            <summary>
                              {d.kind === "CROSS"
                                ? "Branches, objections and notes"
                                : "Objections and notes"}
                              {group.some((k) => b[k]) ? " · Added" : ""}
                            </summary>
                            {fields}
                          </details>
                        );
                      })}
                    </>
                  ) : null}
                  <div className={edit ? "onlyPrint" : ""}>
                    <h4>{b.section}</h4>
                    <p>
                      <strong>
                        {i + 1}. {b.prompt}
                      </strong>
                    </p>
                    <p className={"answer " + (!show || hidden.includes(b.id) ? "onlyPrint" : "")}>
                      {b.answer}
                    </p>
                    <div className="annotations">
                      {b.yes && <p>Yes · {b.yes}</p>}
                      {b.no && <p>No · {b.no}</p>}
                      {b.objection && <p>Objection · {b.objection}</p>}
                      {b.notes && <p>Notes · {b.notes}</p>}
                    </div>
                  </div>
                  {b.evidence && !source && (
                    <p className="conflict">
                      Source unavailable. Check your access or choose a replacement.
                    </p>
                  )}
                  {d.kind === "CROSS" && layout === "Questions only" && !witness && source && (
                    <small className="onlyPrint">{source.citation}</small>
                  )}
                  {source && !witness && (
                    <blockquote>
                      {!source.latest && (
                        <CitationReview
                          key={source.id}
                          source={source}
                          pages={pages}
                          links={visibleLinks}
                          retained={b.retained}
                          change={
                            edit ? (id) => patch(i, { evidence: id, retained: false }) : undefined
                          }
                          keep={edit ? () => patch(i, { retained: true }) : undefined}
                        />
                      )}
                      <span className="longCitation">{source.quote}</span>
                      <Passage link={source} />
                      <br />
                      <button className="sourceJump" disabled={locked} onClick={source.jump}>
                        <Link2 size={15} />
                        {source.citation}
                      </button>
                      {edit && (
                        <button
                          className="noPrint"
                          onClick={() => patch(i, { evidence: null, retained: false })}
                        >
                          Unlink
                        </button>
                      )}
                    </blockquote>
                  )}
                </article>
              );
            })}
            {edit && (
              <button
                className="primary noPrint"
                onClick={() => {
                  point(blocks.length);
                  update([...blocks, blank()]);
                  requestAnimationFrame(() =>
                    document
                      .querySelectorAll<HTMLTextAreaElement>(".field-prompt textarea")
                      [blocks.length]?.focus(),
                  );
                }}
              >
                Add section or question
              </button>
            )}
          </section>
          {!present && !witness && (
            <aside className="flow noPrint">
              <EvidencePanel
                links={links}
                entries={entries}
                shared={d.shared}
                side={d.side}
                focus={focus}
                linked={blocks[focus]?.evidence ?? null}
                insert={
                  edit
                    ? (l) => {
                        const b = blocks[focus];
                        if (
                          b.evidence &&
                          b.evidence !== l.id &&
                          !confirm(
                            "Insert this quote and replace the citation on question " +
                              (focus + 1) +
                              "?",
                          )
                        )
                          return;
                        const prompt = b.prompt + (b.prompt ? " " : "") + "“" + l.quote + "”";
                        patch(focus, { prompt, evidence: l.id, retained: false });
                        requestAnimationFrame(() =>
                          document
                            .querySelectorAll<HTMLTextAreaElement>(".field-prompt textarea")
                            [focus]?.focus(),
                        );
                      }
                    : undefined
                }
                attach={
                  edit
                    ? (id) => {
                        if (
                          blocks[focus]?.evidence &&
                          blocks[focus].evidence !== id &&
                          !confirm("Replace the citation on question " + (focus + 1) + "?")
                        )
                          return;
                        patch(focus, { evidence: id, retained: false });
                        if (matchMedia("(max-width:800px)").matches)
                          requestAnimationFrame(() =>
                            document
                              .getElementById("q-" + blocks[focus].id)
                              ?.scrollIntoView({ block: "start" }),
                          );
                      }
                    : undefined
                }
              />
              <details className="panel">
                <summary>Review · {detail.comments.length}</summary>
                {detail.comments.map((c) => (
                  <p key={c.id}>
                    <b>{name(c.author)}</b> {c.suggestion ? "suggested " : ""}
                    {c.parent
                      ? "↳ " +
                        detail.comments.find((a) => a.id === c.parent)?.body.slice(0, 40) +
                        " · "
                      : ""}
                    {c.body}
                  </p>
                ))}
                <form
                  onSubmit={(e) => {
                    const f = form(e);
                    post(
                      "comment",
                      { body: f.body, parent: f.parent || null, suggestion: !!f.suggestion },
                      e.currentTarget,
                    );
                  }}
                >
                  <label>
                    Reply to
                    <select name="parent">
                      <option value="">New thread</option>
                      {detail.comments.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.body.slice(0, 60)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Comment
                    <textarea name="body" required />
                  </label>
                  <label>
                    <input type="checkbox" name="suggestion" /> Suggestion
                  </label>
                  <button>Post comment</button>
                </form>
              </details>
              <details className="panel">
                <summary>Version history</summary>
                {detail.versions.map((v) => (
                  <details key={v.version}>
                    <summary>
                      v{v.version} · {name(v.author)} · {date(v.at)}
                    </summary>
                    <button
                      onClick={() => {
                        choose(v.version);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Compare to draft
                    </button>
                    {v.blocks.map((b) => (
                      <p key={b.id}>
                        {b.section} {b.prompt} {b.answer} {b.notes} {b.yes} {b.no} {b.objection}
                      </p>
                    ))}
                    {edit && (
                      <button
                        disabled={locked || v.version === version}
                        onClick={() => {
                          point(0);
                          update(v.blocks.slice());
                        }}
                      >
                        Restore as new revision
                      </button>
                    )}
                  </details>
                ))}
              </details>
              <details className="panel">
                <summary>Rehearsals</summary>
                {detail.times.map((t) => (
                  <p key={t.at}>
                    {date(t.at)} ·{" "}
                    {t.block ? blocks.find((b) => b.id === t.block)?.section || "Question" : "Full"}{" "}
                    · {t.seconds}s
                  </p>
                ))}
              </details>
              {d.shared && captain && (
                <details className="panel">
                  <summary>Captain controls</summary>
                  {incomplete && (
                    <p>Every cross question needs text and a line citation before approval.</p>
                  )}
                  <button
                    disabled={locked || incomplete}
                    onClick={() => post("approve/" + version)}
                  >
                    Approve revision
                  </button>
                  <form
                    onSubmit={(e) => {
                      const f = form(e);
                      post("settings", {
                        version,
                        editors: new FormData(e.currentTarget).getAll("editors"),
                        presenter: f.presenter || null,
                        target: +f.target,
                      });
                    }}
                  >
                    <label>
                      Editors
                      <select multiple name="editors" defaultValue={d.editors}>
                        {options(plan)}
                      </select>
                    </label>
                    <label>
                      Presenter
                      <select name="presenter" defaultValue={d.presenter || ""}>
                        <option value="">Unassigned</option>
                        {options(plan)}
                      </select>
                    </label>
                    <label>
                      Target seconds
                      <input
                        name="target"
                        type="number"
                        min="0"
                        max="7200"
                        defaultValue={d.target}
                      />
                    </label>
                    <button disabled={locked}>Update settings</button>
                  </form>
                </details>
              )}
              {(captain || plan.me === d.author) && (
                <button disabled={locked} onClick={() => post("archive/false")}>
                  Archive document
                </button>
              )}
            </aside>
          )}
        </div>
      </div>
    </>
  );
}

// Field choices stay local until the editor confirms the combined revision.
function MergeDraft({
  base,
  local,
  remote,
  apply,
  links,
}: {
  base: Block[];
  local: Block[];
  remote: Block[];
  apply: (b: Block[]) => void;
  links: Context["links"];
}) {
  const [choices, set] = useState<Record<string, boolean>>({});
  const fields = [
    "section",
    "prompt",
    "answer",
    "objection",
    "notes",
    "yes",
    "no",
    "evidence",
  ] as const;
  const row = (list: Block[], id: string) => list.find((b) => b.id === id);
  const ids = (list: Block[]) => list.map((b) => b.id);
  const original = ids(base).join(),
    mine = ids(local).join(),
    theirs = ids(remote).join();
  const order = choices.order ?? mine === original;
  const unique = Array.from(
    new Set([...ids(order ? remote : local), ...ids(order ? local : remote)]),
  );
  const changes = [];
  const next: Block[] = [];
  const display = (b?: Block) =>
    b
      ? [
          b.section,
          b.prompt,
          b.answer,
          b.objection,
          b.notes,
          b.yes,
          b.no,
          links.find((l) => l.id === b.evidence)?.citation,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Deleted";
  function choice(key: string, title: string, a: string, b: string, useRemote: boolean) {
    return (
      <fieldset key={key}>
        <legend>{title}</legend>
        <div className="pair">
          {[a, b].map((v, i) => (
            <label key={i}>
              <input
                type="radio"
                name={key}
                checked={useRemote === !!i}
                onChange={() => set({ ...choices, [key]: !!i })}
              />
              {i ? "Their edit" : "My edit"}
              <p>{v || "Empty"}</p>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (mine !== theirs && mine !== original && theirs !== original)
    changes.push(
      choice(
        "order",
        "Question order",
        local.map((b) => b.prompt.slice(0, 32)).join(" → "),
        remote.map((b) => b.prompt.slice(0, 32)).join(" → "),
        order,
      ),
    );
  for (const [index, id] of unique.entries()) {
    const old = row(base, id),
      a = row(local, id),
      b = row(remote, id);
    if (!a || !b) {
      const use = choices[id] ?? (!old ? !!b : JSON.stringify(a) === JSON.stringify(old));
      changes.push(
        choice(
          id,
          "Question " + (index + 1),
          a ? display(a) : old ? "Deleted" : "Not added",
          b ? display(b) : old ? "Deleted" : "Not added",
          use,
        ),
      );
      const block = use ? b : a;
      if (block) next.push(block);
      continue;
    }
    const combined = { ...a };
    for (const k of fields) {
      const value = (q?: Block) =>
        k === "evidence" ? JSON.stringify([q?.evidence, !!q?.retained]) : q?.[k];
      if (value(a) === value(b)) continue;
      const key = id + "/" + k,
        use = choices[key] ?? value(a) === value(old);
      const show = (q: Block) =>
        k === "evidence"
          ? (links.find((l) => l.id === q.evidence)?.citation || "No citation") +
            (q.retained ? " · Retained" : "")
          : q[k];
      changes.push(choice(key, "Question " + (index + 1) + " · " + k, show(a), show(b), use));
      if (use) {
        if (k === "evidence") {
          combined.evidence = b.evidence;
          combined.retained = b.retained;
        } else combined[k] = b[k];
      }
    }
    next.push(combined);
  }
  return (
    <div className="flow noPrint">
      <h4>Review concurrent changes</h4>
      <p>
        Edits to different fields are preselected. Choose what to keep for each difference. New
        questions missing from the selected order appear at the end.
      </p>
      {changes}
      <button
        className="primary"
        disabled={!next.length || next.length > 500}
        onClick={() => apply(next)}
      >
        Save combined revision
      </button>
    </div>
  );
}
