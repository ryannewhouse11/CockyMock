import { Glyph, PacketTree, packetIndex, startingPage } from "./navigation";
import { Link2, Highlighter, LockKeyhole, Users, Bookmark, Settings2 } from "lucide-react";
import { Finder } from "./finder";
import { Upload, Search } from "lucide-react";
import { Tools } from "./tools";
import { useEffect, useRef, useState } from "react";
import { api, type Page, type Source, type Mark } from "./api";

const tags = ["Helpful", "Damaging", "Bias", "Neutral", "Background"];
const title = (s: string) => s[0] + s.slice(1).toLowerCase();
import {
  Board,
  Links,
  cite,
  current,
  lineAt,
  points,
  path as pointLabel,
  type Entry,
} from "./board";
import { Packet } from "./packet";
import { Original } from "./original";
import { Planning, Today, useTeam } from "./planning";
import { Dashboard } from "./dashboard";
export function Reader({
  team,
  captain,
  view,
  tab,
}: {
  team: string;
  captain: boolean;
  view: string;
  tab: (v: string) => void;
}) {
  const work = useTeam(team);
  const props = work.plan ? { ...work, plan: work.plan, view, tab, captain } : null;
  const base = "workspace/" + team + "/sources";

  const [destination, setDestination] = useState("");
  function follow(entry: Entry) {
    setDestination(entry.id);
    tab(
      entry.kind === "COMPLAINT" ? "Complaint" : entry.kind === "THEORY" ? "Theories" : "Compare",
    );
  }
  const [format, formatAs] = useState("Lines");
  const [pages, library] = useState<Page[]>([]);
  const [entries, records] = useState<Entry[]>([]);
  const [pdf, original] = useState(0);
  const lines = (p: Page, a: number, b: number) => cite(p, a, b, format);
  const [sources, setSources] = useState<Source[]>([]);
  const [page, setPage] = useState<Page>();
  const [index, setIndex] = useState<ReturnType<typeof packetIndex>>([]);
  const [draft, setDraft] = useState<{ start: number; end: number }>();
  const [mine, setMine] = useState(true);
  const [shared, setShared] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [overlaps, showGroup] = useState<string[]>([]);
  const [focus, setFocus] = useState<Mark>();
  const [query, setQuery] = useState("");
  const [target, locate] = useState<number>(),
    [miss, missing] = useState(false);

  const paper = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDetailsElement>(null);
  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }
  function open(p: Page, h?: Mark, at?: number) {
    if (h?.visibility === "PRIVATE") setMine(true);
    if (h?.visibility === "TEAM") setShared(true);
    replace(undefined);
    original(0);
    tab("Reader");
    showGroup([]);
    setPage(p);
    missing(false);
    locate(at === undefined ? undefined : p.text.slice(0, at).split("\n").length - 1);
    setFocus(h);
    setDraft(undefined);
    setQuery("");
    if (h || at !== undefined)
      requestAnimationFrame(() => {
        if (h) {
          const side = document.querySelector<HTMLElement>(".workspace aside");
          const note = document.getElementById("note-" + h.id);
          if (side && note) side.scrollTop = note.offsetTop - 12;
        }
        const n = h?.start ?? at ?? 0;
        const items = Array.from(
          paper.current?.querySelectorAll<HTMLElement>("[data-offset]") ?? [],
        );
        items
          .reverse()
          .find((x) => Number(x.dataset.offset) <= n)
          ?.scrollIntoView({ block: "center" });
      });
  }
  async function load(id?: string) {
    const [items, data] = await Promise.all([
      api<Page[]>(base + "/library"),
      api<Entry[]>(base + "/entries"),
    ]);
    library(items);
    records(data);
    setSources(items.map((p) => p.source));
    const next = packetIndex(items);
    setIndex(next);
    const p = items.find((x) => x.source.id === id) ?? startingPage(next);
    if (p) {
      if (id) {
        showImport(false);
        open(p);
      } else setPage(p);
    }
  }
  const list = load;
  const [replacement, replace] = useState<Mark>();
  function carry(p: Page, h: Mark, start?: number, d?: Entry) {
    if (start === undefined) {
      open(p);
      replace(h);
      return;
    }
    void run(async () => {
      const mark = await api<string>(base + "/" + p.source.id + "/replace", {
        original: h.id,
        version: h.version,
        start,
        end: start + h.quote.length,
      });
      if (d) await save({ ...d, mark });
      await load(p.source.id);
    });
  }
  async function save(change: Partial<Entry>) {
    setError("");
    try {
      await api(base + "/entries", { body: "", ...change });
      records(await api<Entry[]>(base + "/entries"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed.");
      throw e;
    }
  }
  useEffect(() => {
    void run(() => list());
  }, [base]);
  const highlightForm = useRef<HTMLFormElement>(null);
  const [anchor, position] = useState({ left: 0, top: 0 });
  const [checked, check] = useState<string[]>([]);
  function select() {
    const sel = window.getSelection(),
      root = paper.current;
    if (!page || !root || !sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return;
    const pre = range.cloneRange();
    pre.selectNodeContents(root);
    pre.setEnd(range.startContainer, range.startOffset);
    const start = pre.toString().length,
      end = start + range.toString().length;
    if (!page.text.slice(start, end).trim()) return;
    const rect = range.getBoundingClientRect();
    position({
      left: Math.max(12, Math.min(rect.left, window.innerWidth - 430)) + window.scrollX,
      top: window.scrollY + (rect.top > 170 ? rect.top - 64 : rect.bottom + 8),
    });
    if (draft?.start !== start || draft?.end !== end) check([]);
    showGroup([]);
    setDraft({ start, end });
    setFocus(undefined);
    setError("");
  }
  const path = base + "/" + page?.source.id;
  const shown =
    page?.highlights.filter((h) =>
      h.visibility === "TEAM" ? shared : h.visibility === "PRIVATE" ? mine : true,
    ) ?? [];
  const matching = shown
    .filter((h) => !overlaps.length || overlaps.includes(h.id))
    .filter((h) =>
      [
        h.quote,
        h.note,
        h.perspective,
        ...h.categories,
        ...entries
          .filter((e) => e.kind === "LINK" && e.mark === h.id)
          .map((e) => {
            const t = entries.find((x) => x.id === e.point);
            return e.title + " " + (t ? pointLabel(t, entries) : "");
          }),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
    );
  const active = focus && (shown.includes(focus) || focus.id.startsWith("range:")) ? focus : draft;
  async function action(h: Mark, verb: string, body: object = {}) {
    if (
      verb === "submit" &&
      !window.confirm(
        "Send a copy of the quote, tags, side settings, linked points and note to your captains for review?",
      )
    )
      return;
    await run(async () => {
      await api(path + "/highlights/" + h.id + "/" + verb, body);
      await load(page?.source.id);
    });
  }
  function jump(h: Mark) {
    if (pdf && page) {
      original(+lineAt(page, page.text.slice(0, h.start).split("\n").length - 1).split(":")[0]);
      return;
    }
    setFocus(h);
    setDraft(undefined);
    paper.current
      ?.querySelector('[data-offset="' + h.start + '"]')
      ?.scrollIntoView({ block: "center" });
  }
  const [collection, setCollection] = useState("PACKET");
  const [importing, showImport] = useState(false);
  function upload(target?: string) {
    showImport(true);
    if (target) setCollection(target);
    tab("Reader");
    requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLDetailsElement>("details.upload");
      if (panel) {
        panel.open = true;
        panel.scrollIntoView({ block: "start" });
        panel.querySelector("select")?.focus({ preventScroll: true });
      }
    });
  }
  let offset = 0;
  return (
    <>
      {draft && view === "Reader" && !replacement && !pdf && (
        <div
          role="toolbar"
          aria-label="Quick highlight"
          className="quickHighlight noPrint"
          style={anchor}
        >
          {tags.map((t) => (
            <button
              key={t}
              aria-label={"Toggle " + t}
              title={t}
              aria-pressed={checked.includes(t.toUpperCase())}
              onClick={() =>
                highlightForm.current
                  ?.querySelector<HTMLInputElement>('input[value="' + t.toUpperCase() + '"]')
                  ?.click()
              }
            >
              <i className={t.toUpperCase()} />
            </button>
          ))}
          {points(entries).length > 0 && (
            <button
              className="quickLink"
              title="Link to a case point"
              onClick={() => {
                const panel =
                  highlightForm.current?.querySelector<HTMLDetailsElement>(".selectionLink");
                if (panel) {
                  panel.open = true;
                  panel.querySelector("select")?.focus();
                  panel.scrollIntoView({ block: "nearest" });
                }
              }}
            >
              <Link2 size={16} />
              Link
            </button>
          )}
          <button onClick={() => highlightForm.current?.querySelector("textarea")?.focus()}>
            Note
          </button>
          <button
            className="primary"
            disabled={busy || !checked.length}
            onClick={() => highlightForm.current?.requestSubmit()}
          >
            Save
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {view === "Questions" && (
        <div className="pageHeading">
          <small className="eyebrow">Private discussion</small>
          <h1>Captain questions</h1>
        </div>
      )}
      <Finder {...{ pages, open, tab }} />
      {work.notice}
      {["Training", "Strategy", "Competition"].includes(view) && (
        <>
          <div className="pageHeading noPrint">
            <small className="eyebrow">Trial preparation</small>
            <h1>{view}</h1>
          </div>
          <div className="tabs noPrint">
            {["Training", "Strategy", "Competition"].map((t) => (
              <button key={t} aria-pressed={view === t} onClick={() => tab(t)}>
                <Glyph name={t} />
                {t === "Training" ? "Practice sets" : t}
              </button>
            ))}
          </div>
        </>
      )}
      {["Exams", "Writing", "Training", "Strategy", "Competition"].includes(view) ? (
        props && (
          <Tools
            key={view}
            {...props}
            view={view === "Exams" ? "Writing" : view}
            {...{ pages, entries, open, format }}
            refreshSources={async () => {
              const items = await api<Page[]>(base + "/library");
              library(items);
              setIndex(packetIndex(items));
              setPage((old) => items.find((x) => x.source.id === old?.source.id) ?? items[0]);
            }}
            oldDrafts={
              <Board
                follow={follow}
                destination=""
                view="Exams"
                {...{ pages, page, entries, save, captain, open, mine, shared, format, carry }}
              />
            }
          />
        )
      ) : ["Team", "Schedule", "Availability", "Attendance", "Assignments"].includes(view) ? (
        props ? (
          <Planning {...props} />
        ) : (
          work.reload
        )
      ) : view === "Home" ? (
        <>
          {props && <Today {...props} />}
          <Dashboard {...{ pages, entries, captain, open, tab, busy }} upload={upload} />
        </>
      ) : (
        <>
          {["Reader", "Overview", "Compare", "Complaint", "Theories", "Changes"].includes(view) && (
            <>
              <div className="welcome caseTitle">
                <div>
                  <small className="eyebrow">{captain ? "Captain" : "Team"} workspace</small>
                  <h1>Case analysis</h1>
                </div>
                <div className="scopeSwitch noPrint" role="group" aria-label="Visible highlights">
                  <button
                    aria-pressed={mine}
                    onClick={() => {
                      showGroup([]);
                      setMine(!mine);
                      if (mine && !shared) setShared(true);
                    }}
                  >
                    <LockKeyhole size={14} />
                    Personal
                  </button>
                  <button
                    aria-pressed={shared}
                    onClick={() => {
                      showGroup([]);
                      setShared(!shared);
                      if (shared && !mine) setMine(true);
                    }}
                  >
                    <Users size={15} />
                    Team
                  </button>
                </div>
                {page && (
                  <label className="citeStyle noPrint">
                    <Settings2 size={16} />
                    <select
                      aria-label="Citations"
                      title="Citation format"
                      value={format}
                      onChange={(e) => formatAs(e.target.value)}
                    >
                      <option>Lines</option>
                      <option>Pages</option>
                      <option>Both</option>
                    </select>
                  </label>
                )}
                {captain && (
                  <button
                    className="primary"
                    aria-expanded={importing && view === "Reader"}
                    onClick={() => (importing && view === "Reader" ? showImport(false) : upload())}
                  >
                    <Upload size={17} />{" "}
                    {importing && view === "Reader" ? "Close import" : "Add material"}
                  </button>
                )}
              </div>
              <nav className="bar tabs" aria-label="Case analysis">
                {["Reader", "Overview", "Compare", "Complaint", "Theories", "Changes"].map((t) => (
                  <button
                    key={t}
                    aria-pressed={t === view}
                    onClick={() => {
                      setDestination("");
                      tab(t);
                    }}
                  >
                    <Glyph name={t} />
                    {t}
                  </button>
                ))}
              </nav>
            </>
          )}
          {!page && ["Overview", "Changes"].includes(view) && (
            <article className="empty">
              <h2>{view}</h2>
              <p>
                {view === "Overview"
                  ? "Your witness summaries will appear here after the first source is added."
                  : "Compare releases here after a captain publishes a revised packet."}
              </p>
              <button onClick={() => tab("Reader")}>Open reader</button>
            </article>
          )}
          {view !== "Reader" ? (
            !page && ["Overview", "Changes"].includes(view) ? null : (
              <Board
                follow={follow}
                destination={destination}
                key={view + destination}
                {...{
                  view,
                  pages,
                  page,
                  entries,
                  save,
                  captain,
                  open,
                  mine,
                  shared,
                  format,
                  carry,
                }}
              />
            )
          ) : (
            <>
              {captain && (
                <div className="importShelf" hidden={!importing}>
                  <Packet initial={collection} {...{ base, sources, done: list }} />
                  <details ref={editor} className="upload">
                    <summary>Add a numbered source page</summary>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget,
                          data = Object.fromEntries(new FormData(form));
                        void run(async () => {
                          const id = await api<string>(base, {
                            ...data,
                            page: Number(data.page),
                            firstLine: Number(data.firstLine),
                            document: data.document || null,
                          });
                          await list(id);
                          form.reset();
                          setQuery("");
                          if (editor.current) editor.current.open = false;
                        });
                      }}
                    >
                      <label>
                        Source
                        <select name="document">
                          <option value="">New document</option>
                          {Array.from(
                            new Map(
                              sources
                                .filter((s) => s.series === "MANUAL")
                                .map((s) => [s.document, s.title]),
                            ),
                          ).map(([id, t]) => (
                            <option key={id} value={id}>
                              New revision of {t}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="pair">
                        <label>
                          Witness or document
                          <input name="title" required maxLength={160} />
                        </label>
                        <label>
                          Release name
                          <input name="release" required maxLength={60} />
                        </label>
                        <label>
                          Packet page
                          <input type="number" name="page" min="1" defaultValue="1" required />
                        </label>
                        <label>
                          First line
                          <input type="number" name="firstLine" min="1" defaultValue="1" required />
                        </label>
                      </div>
                      <label>
                        Source text · one original line per row, without numbering
                        <textarea rows={8} required name="text" maxLength={200000} />
                      </label>
                      <button disabled={busy} className="primary">
                        Save source for team
                      </button>
                    </form>
                  </details>
                </div>
              )}
              {!page ? (
                <p>
                  {busy
                    ? "Opening sources…"
                    : "No sources yet. A captain can import a PDF or add a numbered witness statement."}
                </p>
              ) : (
                <div className="workspace" aria-busy={busy}>
                  <PacketTree key={page.source.id} {...{ index, page, open }} />
                  <div className="mobileSource noPrint">
                    <select
                      aria-label="Witness and release"
                      value={page.source.id}
                      onChange={(e) => open(pages.find((p) => p.source.id === e.target.value)!)}
                    >
                      {index.map(({ page: { source: s } }) => (
                        <option key={s.id} value={s.id}>
                          {s.title} · {s.release}
                        </option>
                      ))}
                    </select>
                    <button
                      aria-label="Find a section"
                      onClick={() =>
                        document.querySelector<HTMLDialogElement>("#finder")?.showModal()
                      }
                    >
                      <Search size={18} />
                    </button>
                  </div>
                  <article>
                    <small className="eyebrow">
                      {page.source.release} · Page {page.source.page}
                    </small>
                    <h2>{page.source.title}</h2>
                    {!current(page, pages) && (
                      <p role="alert">Earlier release · check Changes before citing.</p>
                    )}
                    {page.source.series !== "MANUAL" && (
                      <div className="bar">
                        <button
                          onClick={() => {
                            const n =
                              focus?.start ??
                              Number(
                                Array.from(
                                  paper.current?.querySelectorAll<HTMLElement>("[data-offset]") ??
                                    [],
                                ).find((el) => el.getBoundingClientRect().top > 80)?.dataset
                                  .offset ?? 0,
                              );
                            original(
                              pdf
                                ? 0
                                : +lineAt(page, page.text.slice(0, n).split("\n").length - 1).split(
                                    ":",
                                  )[0],
                            );
                          }}
                        >
                          {pdf ? "Formatted reader" : "Original PDF"}
                        </button>
                        {pdf > 0 && (
                          <select
                            aria-label="PDF page"
                            value={pdf}
                            onChange={(e) => original(+e.target.value)}
                          >
                            {Array.from(
                              new Set(page.source.numbering.split(",").map((x) => x.split(":")[0])),
                            ).map((n) => (
                              <option value={n} key={n}>
                                Page {n}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                    {pdf > 0 ? (
                      <Original
                        url={"/api/v1/" + path + "/pdf"}
                        page={page}
                        marks={shown}
                        at={pdf}
                      />
                    ) : (
                      <>
                        <form
                          className="lineJump"
                          key={page.source.id}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const raw = String(new FormData(e.currentTarget).get("line")).trim();
                            const rows = page.text.split("\n").map((_, i) => lineAt(page, i));
                            const hits = rows.flatMap((r, i) =>
                              r === raw || r.split(":")[1] === raw ? [i] : [],
                            );
                            missing(hits.length !== 1);
                            locate(hits.length === 1 ? hits[0] : undefined);
                            if (hits.length === 1)
                              paper.current
                                ?.querySelectorAll(".line")
                                [hits[0]]?.scrollIntoView({ block: "center" });
                          }}
                        >
                          <label>
                            Go to line
                            <input
                              name="line"
                              required
                              placeholder="42 or 8:42"
                              autoComplete="off"
                            />
                          </label>
                          <button>Go</button>
                          {miss && (
                            <small role="alert">
                              Check the printed number. For repeated lines enter page:line.
                            </small>
                          )}
                        </form>
                        {entries
                          .filter((e) => e.kind === "WITNESS" && e.title === page.source.title)
                          .map((e) => (
                            <p className="conflict" key={e.id}>
                              {e.body}
                            </p>
                          ))}
                        <small className="readerHelp">
                          <Highlighter size={15} />
                          Select text to highlight or add a note.
                        </small>
                        <div
                          className="paper"
                          ref={paper}
                          tabIndex={0}
                          onMouseUp={select}
                          onKeyUp={select}
                          onTouchEnd={() => requestAnimationFrame(select)}
                        >
                          {page.text.split("\n").map((line, n) => {
                            const start = offset,
                              end = start + line.length;
                            offset = end + 1;
                            const points = [
                              ...new Set([
                                start,
                                end,
                                ...shown.flatMap((h) => [h.start, h.end]),
                                ...(active ? [active.start, active.end] : []),
                              ]),
                            ]
                              .filter((p) => p >= start && p <= end)
                              .sort((a, b) => a - b);
                            return (
                              <span
                                key={start}
                                className={n === target ? "line located" : "line"}
                                data-number={
                                  page.source.numbering
                                    ? lineAt(page, n)
                                    : page.source.firstLine + n
                                }
                              >
                                {points.slice(0, -1).map((p, i) => {
                                  const covering = shown.filter((m) => m.start <= p && p < m.end);
                                  const h = covering[0];
                                  const colors = Array.from(
                                    new Set(covering.flatMap((m) => m.categories)),
                                  ).map(
                                    (c) =>
                                      (
                                        {
                                          HELPFUL: "#c9edd6",
                                          DAMAGING: "#ffa9aa",
                                          BIAS: "#ffcb91",
                                          NEUTRAL: "#fff29f",
                                        } as Record<string, string>
                                      )[c] || "#c0e1fa",
                                  );
                                  const selected = active && active.start <= p && p < active.end;
                                  return (
                                    <span
                                      key={p}
                                      data-offset={p}
                                      className={selected ? "selected" : h?.categories[0]}
                                      style={
                                        !selected && colors.length > 1
                                          ? {
                                              backgroundImage:
                                                "linear-gradient(" +
                                                colors
                                                  .map(
                                                    (c, i) =>
                                                      c +
                                                      " " +
                                                      (100 * i) / colors.length +
                                                      "% " +
                                                      (100 * (i + 1)) / colors.length +
                                                      "%",
                                                  )
                                                  .join(",") +
                                                ")",
                                            }
                                          : undefined
                                      }
                                      role={h ? "button" : undefined}
                                      tabIndex={h ? 0 : undefined}
                                      title={
                                        h
                                          ? covering.length +
                                            " highlight(s) · " +
                                            covering.flatMap((m) => m.categories).join(", ")
                                          : undefined
                                      }
                                      onKeyDown={(e) => {
                                        if (h && (e.key === "Enter" || e.key === " ")) {
                                          e.preventDefault();
                                          e.currentTarget.click();
                                        }
                                      }}
                                      onClick={() => {
                                        if (!h || !window.getSelection()?.isCollapsed) return;
                                        setDraft(undefined);
                                        setQuery("");
                                        setFocus(h);
                                        showGroup(covering.map((m) => m.id));
                                        requestAnimationFrame(() =>
                                          document
                                            .getElementById("note-" + h.id)
                                            ?.scrollIntoView({ block: "nearest" }),
                                        );
                                      }}
                                    >
                                      {page.text.slice(p, points[i + 1])}
                                    </span>
                                  );
                                })}
                                {end < page.text.length ? "\n" : ""}
                              </span>
                            );
                          })}
                        </div>
                        <button className="selectText" onClick={select}>
                          <Highlighter size={16} /> Highlight selection
                        </button>
                      </>
                    )}
                  </article>
                  <aside>
                    {replacement ? (
                      <section>
                        <h2>Replace citation</h2>
                        <blockquote>{replacement.quote}</blockquote>
                        <p>
                          Select its replacement in this release. The earlier note stays intact.
                        </p>
                        {draft && (
                          <>
                            <blockquote>{page.text.slice(draft.start, draft.end)}</blockquote>
                            <button
                              disabled={busy}
                              onClick={() =>
                                void run(async () => {
                                  await api(path + "/replace", {
                                    ...draft,
                                    original: replacement.id,
                                    version: replacement.version,
                                  });
                                  await load(page.source.id);
                                })
                              }
                            >
                              Copy {replacement.visibility === "TEAM" ? "team" : "private"} note and
                              links here
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => {
                            replace(undefined);
                            setDraft(undefined);
                          }}
                        >
                          Cancel
                        </button>
                      </section>
                    ) : draft ? (
                      <form
                        ref={highlightForm}
                        onChange={() => {
                          if (highlightForm.current)
                            check(
                              new FormData(highlightForm.current).getAll("category").map(String),
                            );
                        }}
                        className="selectionBar"
                        aria-label="Highlight selection"
                        key={draft.start + "-" + draft.end}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const data = new FormData(e.currentTarget),
                            categories = data.getAll("category");
                          if (!categories.length) {
                            setError("Choose at least one category.");
                            return;
                          }
                          void run(async () => {
                            const previous = window.scrollY;
                            const newMark = await api<string>(path + "/highlights", {
                              ...draft,
                              categories,
                              perspective: data.get("side"),
                              note: data.get("note"),
                            });
                            let unlinked = false;
                            if (data.get("point")) {
                              try {
                                await save({
                                  kind: "LINK",
                                  title: String(data.get("relationship")),
                                  mark: newMark,
                                  point: String(data.get("point")),
                                });
                              } catch {
                                unlinked = true;
                              }
                            }
                            setMine(true);
                            setQuery("");
                            window.getSelection()?.removeAllRanges();
                            await load(page.source.id);
                            if (unlinked)
                              setError(
                                "Highlight saved. The link failed. Choose Link evidence on the saved highlight to retry.",
                              );
                            requestAnimationFrame(() => window.scrollTo(0, previous));
                          });
                        }}
                      >
                        <h2>Selected passage</h2>
                        <small>{lines(page, draft.start, draft.end)} · Private</small>
                        <blockquote>{page.text.slice(draft.start, draft.end)}</blockquote>
                        <fieldset>
                          <legend>Categories</legend>
                          {[
                            ...tags,
                            ...entries.filter((e) => e.kind === "TAG").map((e) => e.title),
                          ].map((t) => (
                            <label className="tag" key={t}>
                              <input
                                name="category"
                                type="checkbox"
                                value={tags.includes(t) ? t.toUpperCase() : t}
                              />
                              <i className={t.toUpperCase()} />
                              {t}
                            </label>
                          ))}
                        </fieldset>
                        <label>
                          Perspective
                          <select name="side">
                            <option value="PLAINTIFF">Plaintiff</option>
                            <option value="DEFENSE">Defense</option>
                          </select>
                        </label>
                        <label>
                          Note (optional)
                          <textarea name="note" maxLength={4000} />
                        </label>
                        {points(entries).length > 0 && (
                          <details className="selectionLink">
                            <summary>Link to a case point</summary>
                            <label>
                              Point
                              <select name="point">
                                <option value="">No link</option>
                                {points(entries).map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {pointLabel(t, entries)}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>
                              Relationship
                              <select name="relationship">
                                <option>Supports</option>
                                <option>Challenges</option>
                                <option>Context</option>
                              </select>
                            </label>
                          </details>
                        )}
                        <div className="bar">
                          <button className="primary" disabled={busy}>
                            Save privately
                          </button>
                          <button type="button" onClick={() => setDraft(undefined)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <h2>
                          <Bookmark size={18} />
                          Highlights <small>{matching.length}</small>
                        </h2>
                        <label className="noteSearch">
                          Find a quote, tag, note or point
                          <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                          />
                        </label>
                        {shown.length > 0 && !matching.length && (
                          <p role="status">
                            No matching highlights.{" "}
                            <button
                              onClick={() => {
                                setQuery("");
                                showGroup([]);
                              }}
                            >
                              Clear filters
                            </button>
                          </p>
                        )}
                        {!shown.length && (
                          <div className="noteEmpty">
                            <strong>No visible highlights</strong>
                            <p>
                              Select text in the reader to tag it, add a note or connect it to a
                              theory.
                            </p>
                          </div>
                        )}
                        {overlaps.length > 0 && (
                          <button
                            onClick={() => {
                              showGroup([]);
                              setFocus(undefined);
                            }}
                          >
                            Show all highlights
                          </button>
                        )}
                        {matching.map((h) => (
                          <section
                            id={"note-" + h.id}
                            className="note"
                            data-active={focus === h}
                            key={h.id}
                          >
                            <div className="noteTags">
                              {h.categories.map((t) => (
                                <span key={t} className={"chip " + t}>
                                  {title(t)}
                                </span>
                              ))}
                            </div>
                            <small>
                              {title(h.visibility)} · {title(h.perspective)}
                            </small>
                            <button className="jump" onClick={() => jump(h)}>
                              {lines(page, h.start, h.end)}
                            </button>
                            <blockquote>{h.quote}</blockquote>
                            <small>{h.byline}</small>
                            {h.note && <p>{h.note}</p>}
                            <Links
                              follow={follow}
                              {...{ h, entries, captain, save, pages, open }}
                            />
                            {(h.visibility === "PRIVATE" ||
                              (captain && h.visibility === "TEAM")) && (
                              <details key={h.version}>
                                <summary>Edit note</summary>
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    void action(h, "note", {
                                      version: h.version,
                                      note: new FormData(e.currentTarget).get("note"),
                                    });
                                  }}
                                >
                                  <label>
                                    Note
                                    <textarea name="note" maxLength={4000} defaultValue={h.note} />
                                  </label>
                                  <button disabled={busy}>Save changes</button>
                                </form>
                              </details>
                            )}
                            {h.visibility === "PRIVATE" && !h.submitted && (
                              <button disabled={busy} onClick={() => action(h, "submit")}>
                                Submit for team review
                              </button>
                            )}
                            {captain && h.visibility === "PENDING" && (
                              <div className="bar">
                                <button
                                  disabled={busy}
                                  className="primary"
                                  onClick={() => action(h, "review", { approve: true })}
                                >
                                  Approve
                                </button>
                                <button
                                  disabled={busy}
                                  onClick={() => action(h, "review", { approve: false })}
                                >
                                  Decline
                                </button>
                              </div>
                            )}
                          </section>
                        ))}
                      </>
                    )}
                  </aside>
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
