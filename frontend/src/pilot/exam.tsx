import {
  useState,
  useEffect,
  useRef,
  useMemo,
  type Dispatch,
  type SetStateAction,
  type DragEvent,
} from "react";
import {
  ArrowRight,
  ArrowLeft,
  ArrowUpRight,
  ArrowDown,
  ArrowUp,
  Play,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  GripVertical,
  Highlighter,
  Link2,
  ListFilter,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { api, type Page } from "./api";
import { cite, current, lineAt, label } from "./board";
import { packetIndex, startingPage } from "./navigation";
import {
  flatten,
  groupBlocks,
  refId,
  sourceLines,
  witnessName,
  type SelectionRef,
} from "./examModel";
import type { Block, Doc } from "./writing";
import { blank } from "./writing";
import type { Context, SourceLink } from "./tools";

export type ExamTarget = { shared: boolean; witness: string; side: string; kind: string };
type StartProps = Context & {
  documents: Doc[];
  target?: ExamTarget;
  cancel: () => void;
  select: (id: string) => Promise<void>;
};
export function ExamStart({
  pages,
  documents,
  target,
  cancel,
  select,
  run,
  root,
  tab,
}: StartProps) {
  const index = packetIndex(pages);
  const witnesses = index.filter((i) => i.section === "Witnesses").map((i) => i.page);
  const [choice, pick] = useState(target?.witness || "");
  const witness =
    witnesses.find((p) => p.source.document === choice) ??
    startingPage(index.filter((i) => i.section === "Witnesses"));
  const [side, setSide] = useState(target?.side || "PLAINTIFF");
  const [shared, share] = useState(target?.shared ?? false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (target) dialog.current?.showModal();
  }, [target]);
  const matches = (kind: string) =>
    documents.filter(
      (d) =>
        !d.template &&
        !d.removed &&
        d.witness === witness?.source.document &&
        d.kind === kind &&
        d.side === side &&
        d.shared === shared,
    );
  function start(kind: string) {
    if (!witness) return;
    const doc = matches(kind)[0];
    run(async () => {
      const id =
        doc?.id ??
        (await api<string>(root, {
          kind,
          side,
          shared,
          witness: witness.source.document,
          title: (witnessName(witness) + " · " + label(kind)).slice(0, 160),
          editors: [],
          blocks: [{ ...blank(), section: "Background" }],
        }));
      await select(id);
    });
  }
  const controls = witness ? (
    <div className="examLauncher">
      <label>
        Witness
        <select value={witness.source.document} onChange={(e) => pick(e.target.value)}>
          {witnesses.map((p) => (
            <option key={p.source.id} value={p.source.document}>
              {witnessName(p)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Side
        <select value={side} onChange={(e) => setSide(e.target.value)}>
          {["PLAINTIFF", "DEFENSE"].map((s) => (
            <option key={s} value={s}>
              {label(s)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Visibility
        <select value={String(shared)} onChange={(e) => share(e.target.value === "true")}>
          <option value="false">Private</option>
          <option value="true">Team</option>
        </select>
      </label>
      {["DIRECT", "CROSS"].map((kind) => (
        <button
          className={!target || kind === target.kind ? "primary" : ""}
          key={kind}
          onClick={() => start(kind)}
        >
          {matches(kind).length ? "Open" : "New"} {kind.toLowerCase()}
        </button>
      ))}
    </div>
  ) : (
    <button onClick={() => tab("Reader")}>Open Case room to add a witness</button>
  );
  return target ? (
    <dialog className="examSwitch" ref={dialog} onCancel={cancel}>
      <div>
        <h2>Choose examination</h2>
        <button aria-label="Close" onClick={cancel}>
          <X size={18} />
        </button>
      </div>
      {controls}
    </dialog>
  ) : (
    controls
  );
}

function roman(n: number) {
  let result = "";
  for (const [value, text] of [
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ] as const) {
    while (n >= value) {
      result += text;
      n -= value;
    }
  }
  return result;
}

type WorkspaceProps = {
  d: Doc;
  blocks: Block[];
  pages: Page[];
  links: SourceLink[];
  focus: number;
  point: (i: number) => void;
  update: Dispatch<SetStateAction<Block[]>>;
  locked: boolean;
  dirty: boolean;
  saving: boolean;
  failed: boolean;
  version: number;
  close: () => void;
  switchTo: (target: ExamTarget) => void;
  expand: () => void;
  cursor: (id: string, n: number) => void;
  rehearse: () => void;
  refreshSources: () => Promise<void>;
};
type Drag = { type: "group" | "row"; index: number };
export function ExamWorkspace({
  d,
  blocks,
  pages,
  links,
  focus,
  point,
  update,
  dirty,
  saving,
  locked,
  failed,
  version,
  close,
  switchTo,
  expand,
  cursor,
  rehearse,
  refreshSources,
}: WorkspaceProps) {
  const cross = d.kind === "CROSS",
    edit = d.editable;
  const groups = groupBlocks(blocks);
  const active = groups.findIndex((g) => g.index <= focus && focus < g.index + g.rows.length);
  const selected = groups[Math.max(0, active)];
  const [fold, setFold] = useState<Set<string>>(new Set());
  const [range, setRange] = useState<SelectionRef>();
  const [sourceId, changeSource] = useState("");
  const [search, find] = useState<string | null>(null);
  const [finder, setFinder] = useState(false);
  const [panel, setPanel] = useState<"Highlights" | "Affidavit">("Highlights");
  const [query, searchHighlights] = useState("");
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width:760px)").matches);
  const [mobileOpen, togglePanel] = useState(false);
  const analysis = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width:760px)");
    const resize = () => setMobile(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const [rename, nameGroup] = useState<number | null>(null);
  const [tools, menu] = useState("");
  const [width, resize] = useState(44);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const drag = useRef<Drag | null>(null);
  const split = useRef<HTMLDivElement>(null);
  const reading = useRef<HTMLDivElement>(null);
  const activeLink = links.find((l) => l.id === blocks[focus]?.evidence);
  const index = useMemo(() => packetIndex(pages), [pages]);
  const primary =
    pages.find((p) => current(p, pages) && p.source.document === d.witness) ??
    pages.find(
      (p) => current(p, pages) && d.title.toLowerCase().includes(witnessName(p).toLowerCase()),
    ) ??
    startingPage(index);
  const page = pages.find((p) => p.source.id === sourceId) ?? activeLink?.page ?? primary;
  const rows = useMemo(() => {
    if (!page) return [];
    const lines = sourceLines(page);
    const includePage = page.source.numbering
      ?.split(",")
      .some((row, i) => i > 0 && row.endsWith(":1"));
    return lines.map((row) => {
      const number = lineAt(page, row.index);
      return { ...row, line: includePage ? number : number.split(":").pop() };
    });
  }, [page]);
  const chosen =
    range?.source === page?.source.id && range
      ? range
      : activeLink?.page === page
        ? activeLink?.mark
        : undefined;
  const witness = d.witness
    ? pages.find((p) => p.source.document === d.witness && current(p, pages))
    : undefined;
  const title = witness ? witnessName(witness) : d.title;
  const cited = blocks.filter((b) => links.some((l) => l.id === b.evidence)).length;
  const stale = blocks.some(
    (b) => b.evidence && !b.retained && !links.find((l) => l.id === b.evidence)?.latest,
  );
  function switchExam(kind = d.kind, side = d.side) {
    if (!locked)
      switchTo({ kind, side, shared: d.shared, witness: primary?.source.document || "" });
  }
  function select(i: number) {
    if (i !== focus) {
      setRange(undefined);
      changeSource("");
      menu("");
      togglePanel(false);
    }
    point(i);
  }
  function patch(i: number, fields: Partial<Block>) {
    update((old) => old.map((b, j) => (j === i ? { ...b, ...fields } : b)));
  }
  function reveal(i: number) {
    setFold((old) => {
      const next = new Set(old);
      next.delete(selected.rows[0].id);
      return next;
    });
    select(i);
    requestAnimationFrame(() => document.getElementById("exam-question-" + i)?.focus());
  }
  function showCitation(i: number, link: SourceLink) {
    select(i);
    changeSource(link.page.source.id);
    setRange(undefined);
    find(null);
    setFinder(false);
    if (!cross) {
      setPanel("Affidavit");
      togglePanel(true);
      if (link.id !== blocks[i].evidence)
        setRange({ source: link.page.source.id, start: link.mark.start, end: link.mark.end });
    }
    requestAnimationFrame(() => {
      const r = reading.current?.querySelector<HTMLElement>("[data-excerpt=true]");
      r?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }
  // Preserve the highlight relationship when a user follows it to the source first.
  function selectionId(selection: SelectionRef) {
    if (!cross) {
      const highlight = links.find(
        (l) =>
          !l.id.startsWith("range:") &&
          l.page.source.id === selection.source &&
          l.mark.start === selection.start &&
          l.mark.end === selection.end,
      );
      if (highlight) return highlight.id;
    }
    return refId(selection);
  }
  function attach(id: string, i = focus) {
    if (!edit || !blocks[i]) return;
    if (
      blocks[i].evidence &&
      blocks[i].evidence !== id &&
      !confirm("Replace the citation on question " + (i + 1) + "?")
    )
      return;
    patch(i, { evidence: id, retained: false });
    if (!cross && mobile) togglePanel(false);

    setRange(undefined);
    window.getSelection()?.removeAllRanges();
    setFinder(false);
  }
  function add(newGroup = false, ref?: string) {
    if (!edit || blocks.length >= 500) return;
    const pos = newGroup ? blocks.length : selected.index + selected.rows.length;
    if (ref && !blocks[focus].prompt && !blocks[focus].evidence) {
      attach(ref);
      reveal(focus);
      return;
    }
    const next = blocks.slice();
    next.splice(pos, 0, {
      ...blank(),
      section: newGroup ? (cross ? "New pocket" : "New section") : "",
      evidence: ref ?? null,
    });
    update(next);
    setRange(undefined);
    if (newGroup) {
      select(pos);
      nameGroup(pos);
    } else reveal(pos);
  }
  function remove(i: number) {
    if (blocks.length === 1 || !confirm("Remove this question and its attached notes?")) return;
    const next = groups.map((g) => ({ ...g, rows: g.rows.filter((b) => b !== blocks[i]) }));
    update(flatten(next));
    reveal(Math.min(i, blocks.length - 2));
    menu("");
  }
  function move(from: Drag, to: number) {
    drag.current = null;
    if (!edit || from.index === to || to < 0) return;
    const list = groups.map((g) => ({ ...g, rows: g.rows.slice() }));
    let id = "";
    if (from.type === "group") {
      if (to >= groups.length) return;
      const [item] = list.splice(from.index, 1);
      list.splice(to, 0, item);
      id = item.rows[0].id;
    } else {
      if (to >= blocks.length) return;
      const src = list.find((g) => g.rows.includes(blocks[from.index]))!;
      const dest = list.find((g) => g.rows.includes(blocks[to]))!;
      const [item] = src.rows.splice(from.index - src.index, 1);
      dest.rows.splice(to - dest.index, 0, item);
      id = item.id;
    }
    const next = flatten(list);
    update(next);
    select(next.findIndex((b) => b.id === id));
    menu("");
    setFold(new Set());
  }
  function dragProps(type: Drag["type"], index: number) {
    return {
      onDragOver: (e: DragEvent) => {
        if (drag.current?.type === type) e.preventDefault();
      },
      onDrop: (e: DragEvent) => {
        if (drag.current?.type !== type) return;
        e.preventDefault();
        e.stopPropagation();
        move(drag.current, index);
      },
    };
  }
  function grip(type: Drag["type"], index: number) {
    return (
      edit && (
        <button
          type="button"
          className="grip"
          draggable
          aria-label={"Move " + type + " " + (index + 1)}
          title="Drag or use arrow keys to move"
          onDragStart={(e) => {
            e.dataTransfer.setData("text/plain", String(index));
            drag.current = { type, index };
          }}
          onDragEnd={() => (drag.current = null)}
          onKeyDown={(e) => {
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              move({ type, index }, index + (e.key === "ArrowUp" ? -1 : 1));
            }
          }}
          onClick={() => menu(tools === type + index ? "" : type + index)}
        >
          <GripVertical size={17} />
        </button>
      )
    );
  }
  function reorder(type: Drag["type"], i: number) {
    return (
      edit &&
      tools === type + i && (
        <div className="moveMenu">
          <button disabled={!i} onClick={() => move({ type, index: i }, i - 1)}>
            <ArrowUp size={14} />
            Up
          </button>
          <button
            disabled={i === (type === "row" ? blocks : groups).length - 1}
            onClick={() => move({ type, index: i }, i + 1)}
          >
            <ArrowDown size={14} />
            Down
          </button>
          {type === "row" ? (
            <button disabled={blocks.length === 1} onClick={() => remove(i)}>
              <Trash2 size={14} />
              Delete
            </button>
          ) : (
            <button
              onClick={() => {
                nameGroup(groups[i].index);
                menu("");
              }}
            >
              <Pencil size={14} />
              Rename
            </button>
          )}
        </div>
      )
    );
  }
  function selectText() {
    const el = reading.current,
      selection = window.getSelection();
    if (!edit || !page || !el || !selection?.rangeCount || selection.isCollapsed) return;
    const r = selection.getRangeAt(0);
    if (!el.contains(r.commonAncestorContainer)) return;
    function offset(node: Node, n: number) {
      const line = (
        node.nodeType === 1 ? (node as Element) : node.parentElement
      )?.closest<HTMLElement>("[data-start]");
      if (!line) return;
      const pre = document.createRange();
      pre.selectNodeContents(line);
      pre.setEnd(node, n);
      return Number(line.dataset.start) + pre.toString().length;
    }
    const start = offset(r.startContainer, r.startOffset),
      end = offset(r.endContainer, r.endOffset);
    if (start === undefined || end === undefined || !page.text.slice(start, end).trim()) return;

    setRange({ source: page.source.id, start, end });
  }
  async function highlight(category: string) {
    if (!range || !page || busy) return;
    wait(true);
    fail("");
    try {
      await api("workspace/" + d.team + "/sources/" + page.source.id + "/highlights", {
        start: range.start,
        end: range.end,
        perspective: d.side,
        categories: [category],
        note: "",
      });
      await refreshSources();
      setRange(undefined);
      window.getSelection()?.removeAllRanges();
    } catch (err) {
      fail((err as Error).message);
    } finally {
      wait(false);
    }
  }
  const status = (
    <span className="editStatus" title={"Revision " + version} aria-live="polite">
      {!locked && <Check size={19} />}{" "}
      {failed ? "Review changes" : saving ? "Saving…" : dirty ? "Unsaved" : "Saved"}
    </span>
  );
  const toggle = (
    <div className="examToggle">
      {["DIRECT", "CROSS"].map((k) => (
        <button
          key={k}
          disabled={locked}
          aria-pressed={k === d.kind}
          onClick={() => {
            if (k !== d.kind) switchExam(k);
          }}
        >
          {label(k)}
        </button>
      ))}
    </div>
  );
  const chooser = (
    <button className="examName" disabled={locked} onClick={() => switchExam()}>
      {title}
      <ChevronDown size={17} />
    </button>
  );
  const side = (
    <button
      className="examSide"
      disabled={locked}
      onClick={() => switchExam(d.kind, d.side === "DEFENSE" ? "PLAINTIFF" : "DEFENSE")}
    >
      {label(d.side)}
      <ChevronDown size={16} />
    </button>
  );
  const full = (
    <button onClick={expand} className="toFull">
      Open full exam <ArrowUpRight size={18} />
    </button>
  );
  const addQ = edit && (
    <button className="solidExam" disabled={blocks.length >= 500} onClick={() => add()}>
      <Plus size={20} />
      {cross ? "Question" : "Add question"}
    </button>
  );
  const addGroup = edit && (
    <button onClick={() => add(true)} disabled={blocks.length >= 500}>
      <Plus size={18} />
      Add {cross ? "pocket" : "section"}
    </button>
  );
  function groupLabel(g: typeof selected, j: number) {
    const first = g.rows[0].id;
    const collapsed = fold.has(first);
    return (
      <div className="pocketHeader" {...dragProps("group", j)}>
        {grip("group", j)}
        {rename === g.index && edit ? (
          <input
            autoFocus
            aria-label="Section name"
            maxLength={180}
            defaultValue={g.name}
            onFocus={(e) => e.target.select()}
            onBlur={(e) => {
              patch(g.index, { section: e.target.value.trim() || g.name });
              nameGroup(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") {
                e.currentTarget.value = g.name;
                e.currentTarget.blur();
              }
            }}
          />
        ) : (
          <button
            className="pocketName"
            aria-expanded={cross ? !collapsed : undefined}
            onClick={() => {
              if (!cross) {
                select(g.index);
                if (edit) nameGroup(g.index);
                return;
              }
              const next = new Set(fold);
              if (collapsed) {
                next.delete(first);
                select(g.index);
              } else {
                next.add(first);
              }
              setFold(next);
            }}
          >
            {cross ? (
              <>
                {collapsed ? <ChevronRight size={19} /> : <ChevronDown size={19} />}
                <span>{g.name}</span>
                <small>
                  {g.rows.length}
                  {g.rows.length === 1 ? " question" : " questions"}
                </small>
              </>
            ) : (
              <span>
                {roman(j + 1)}. {g.name}
              </span>
            )}
          </button>
        )}
        {edit && rename !== g.index && (
          <button
            className="rename"
            aria-label={"Rename " + g.name}
            onClick={() => nameGroup(g.index)}
          >
            <Pencil size={15} />
          </button>
        )}
      </div>
    );
  }

  function affidavit() {
    if (!page) return <p>No sources yet. Add a numbered affidavit in Case room.</p>;
    const match = search?.trim().toLowerCase();
    const hits = match ? rows.filter((row) => row.text.toLowerCase().includes(match)) : [];
    function go(n: number) {
      reading.current
        ?.querySelectorAll<HTMLElement>(".affLine")
        [n]?.scrollIntoView({ block: "center" });
    }
    const selectedMarks = page.highlights.filter(
      (h) => (h.visibility === "PRIVATE" && (cross || !d.shared)) || h.visibility === "TEAM",
    );
    const head = (
      <div className="sourceHead">
        <h2>{cross ? "Affidavit" : "Evidence for Q" + (focus + 1)}</h2>
        <button
          aria-label="Search affidavit"
          aria-pressed={search !== null}
          onClick={() => find(search === null ? "" : null)}
        >
          <Search size={21} />
        </button>
        <button
          aria-label="Choose source or highlight"
          aria-pressed={finder}
          onClick={() => setFinder(!finder)}
        >
          <ListFilter size={21} />
        </button>
      </div>
    );
    return (
      <>
        {head}
        {search !== null && (
          <form
            className="affSearch"
            onSubmit={(e) => {
              e.preventDefault();
              const next =
                hits.find(
                  (r) =>
                    (reading.current?.querySelectorAll(".affLine")[r.index]?.getBoundingClientRect()
                      .top || 0) >
                    (reading.current?.getBoundingClientRect().top || 0) +
                      (reading.current?.clientHeight || 0) / 2 +
                      12,
                ) ?? hits[0];
              if (next) go(next.index);
            }}
          >
            <input
              autoFocus
              aria-label="Find text"
              type="search"
              placeholder="Find text"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <button disabled={!hits.length}>Next · {hits.length}</button>
          </form>
        )}
        {finder && (
          <div className="affPicker">
            <label>
              Source
              <select
                value={page.source.id}
                onChange={(e) => {
                  changeSource(e.target.value);
                  setRange(undefined);
                  reading.current?.scrollTo(0, 0);
                }}
              >
                {index.map(({ page: p }) => (
                  <option key={p.source.id} value={p.source.id}>
                    {p.source.title} · {p.source.release}
                  </option>
                ))}
              </select>
            </label>
            {links
              .filter((l) => l.latest && l.page === page && !l.id.startsWith("range:"))
              .map((l) => (
                <button key={l.id} disabled={!edit} onClick={() => attach(l.id)}>
                  <Link2 size={15} />
                  {cite(page, l.mark.start, l.mark.end)} · {l.quote.slice(0, 80)}
                </button>
              ))}
          </div>
        )}
        {(!cross || page !== witness) && (
          <div className="sourceCaption">
            {page.source.title} · {page.source.release}
          </div>
        )}
        {!current(page, pages) && (
          <p role="alert">Earlier release. Check the citation in the full exam.</p>
        )}
        {error && <p role="alert">{error}</p>}
        <div
          className="affText"
          ref={reading}
          tabIndex={0}
          onMouseUp={selectText}
          onKeyUp={selectText}
          onTouchEnd={() => requestAnimationFrame(selectText)}
        >
          {rows.map(({ start, end, line, text }) => {
            const on = chosen && chosen.start < end && chosen.end > start;
            const last = on && chosen.end <= end + 1;
            const mark = selectedMarks.find((h) => h.start < end && h.end > start);
            const clip = on ? chosen : mark;
            const a = clip ? Math.max(0, clip.start - start) : 0,
              b = clip ? Math.min(text.length, clip.end - start) : 0;
            return (
              <div className="affRow" key={start}>
                <div
                  className="affLine"
                  data-start={start}
                  data-excerpt={!!on}
                  data-found={!!match && text.toLowerCase().includes(match)}
                >
                  <button
                    title="Select this line"
                    aria-label={"Select line " + line}
                    disabled={!edit || !text.trim()}
                    data-line={line}
                    onClick={(e) => {
                      setRange({
                        source: page.source.id,
                        start: e.shiftKey && range ? Math.min(start, range.start) : start,
                        end: e.shiftKey && range ? Math.max(end, range.end) : end,
                      });
                    }}
                  />
                  <span>
                    {clip ? (
                      <>
                        {text.slice(0, a)}
                        <mark className={on ? "exact" : mark?.categories[0]}>
                          {text.slice(a, b)}
                        </mark>
                        {text.slice(b)}
                      </>
                    ) : (
                      text
                    )}
                  </span>
                </div>
                {last && edit && (
                  <div
                    className="sourceTools"
                    onMouseDown={(e) => {
                      if ((e.target as Element).closest("button")) e.preventDefault();
                    }}
                  >
                    {range ? (
                      <>
                        <button onClick={() => attach(selectionId(range))}>
                          <Link2 size={16} />
                          Link to Q{focus + 1}
                        </button>
                        <label title="Save private highlight">
                          <Highlighter size={16} />
                          <select
                            aria-label="Highlight privately"
                            value=""
                            disabled={busy}
                            onChange={(e) => void highlight(e.target.value)}
                          >
                            <option value="" disabled>
                              Highlight
                            </option>
                            {["HELPFUL", "DAMAGING", "BIAS", "NEUTRAL", "BACKGROUND"].map((k) => (
                              <option key={k} value={k}>
                                {label(k)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </>
                    ) : (
                      <button onClick={() => reveal(focus)}>
                        <Link2 size={17} />
                        Linked to Q{focus + 1}
                      </button>
                    )}
                    <button onClick={() => add(false, range ? selectionId(range) : activeLink?.id)}>
                      <Plus size={16} />
                      Draft question
                      <ArrowRight size={18} />
                    </button>
                    {range && (
                      <button
                        aria-label="Clear selection"
                        onClick={() => {
                          setRange(undefined);
                          window.getSelection()?.removeAllRanges();
                        }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </>
    );
  }
  function casePanel() {
    const term = query.trim().toLowerCase();
    const items = links
      .filter(
        (l) =>
          l.latest &&
          !l.id.startsWith("range:") &&
          (term
            ? [
                l.page.source.title,
                l.quote,
                l.note,
                ...l.mark.categories,
                ...l.topics.map((t) => t.title),
                cite(l.page, l.mark.start, l.mark.end),
              ]
                .join(" ")
                .toLowerCase()
                .includes(term)
            : l.page === primary),
      )
      .sort((a, b) => a.mark.start - b.mark.start);
    return (
      <div className="directAnalysis" ref={analysis} role="region" aria-label="Case analysis">
        <div className="analysisTitle">
          <h2>Case analysis</h2>
          {mobile && (
            <button aria-label="Close case analysis" onClick={() => togglePanel(false)}>
              <X size={18} />
            </button>
          )}
        </div>
        <div className="analysisTabs">
          {(["Highlights", "Affidavit"] as const).map((t) => (
            <button key={t} aria-pressed={panel === t} onClick={() => setPanel(t)}>
              {t}
            </button>
          ))}
        </div>
        {panel === "Affidavit" ? (
          affidavit()
        ) : (
          <>
            <label className="highlightSearch">
              <Search size={22} />
              <input
                type="search"
                aria-label="Search highlights"
                placeholder="Search highlights"
                value={query}
                onChange={(e) => searchHighlights(e.target.value)}
              />
            </label>
            <div className="highlightResults">
              {!items.length && (
                <div className="emptyHighlights">
                  <p>{term ? "No matching highlights." : "No highlights for this witness yet."}</p>
                  <button onClick={() => setPanel("Affidavit")}>
                    Select lines in the affidavit <ArrowRight size={17} />
                  </button>
                </div>
              )}
              {items.map((l) => {
                const linked = blocks.flatMap((b, i) => (b.evidence === l.id ? [i] : []));
                const category = l.mark.categories[0];
                return (
                  <div className="highlightEntry" key={l.id}>
                    <div className="highlightMeta">
                      {category && <span className={category}>{label(category)}</span>}
                      <button onClick={() => showCitation(focus, l)} title={l.citation}>
                        {l.page !== primary ? witnessName(l.page) + " · " : ""}
                        {cite(l.page, l.mark.start, l.mark.end)} <ArrowUpRight size={18} />
                      </button>
                    </div>
                    <p>“{l.quote}”</p>
                    <div className="linkActions">
                      {linked.map((i) => (
                        <button key={i} onClick={() => reveal(i)}>
                          <Link2 size={18} />
                          Linked to Q{i + 1}
                        </button>
                      ))}
                      {edit && !linked.includes(focus) && (
                        <button className="linkThis" onClick={() => attach(l.id)}>
                          <Link2 size={18} />
                          Link to Q{focus + 1}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  }
  function question(b: Block, i: number) {
    const link = links.find((l) => l.id === b.evidence);
    const currentRow = focus === i;
    function field(k: "prompt" | "answer") {
      return (
        <textarea
          className={k}
          readOnly={!edit}
          id={k === "prompt" ? "exam-question-" + i : undefined}
          aria-label={(k === "prompt" ? "Question " : "Expected answer ") + (i + 1)}
          value={b[k]}
          rows={1}
          maxLength={k === "prompt" ? 30000 : 16000}
          placeholder={k === "prompt" ? "Write your question…" : "Add expected answer…"}
          onFocus={() => select(i)}
          onSelect={(e) => cursor(b.id, e.currentTarget.selectionStart)}
          onChange={(e) => patch(i, { [k]: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && edit) {
              e.preventDefault();
              if (k === "prompt")
                e.currentTarget
                  .closest(".examRow")
                  ?.querySelector<HTMLTextAreaElement>(".answer")
                  ?.focus();
              else if (i === selected.index + selected.rows.length - 1) add();
              else reveal(i + 1);
            }
          }}
        />
      );
    }
    const citation = link ? (
      <button
        className="examCitation"
        title={link.citation}
        data-highlight={cross && currentRow && !!chosen && !range}
        onClick={() => showCitation(i, link)}
      >
        {!cross && <Link2 size={14} />}
        {!link.latest ? "Earlier · " : ""}
        {link.page.source.document !== primary?.source.document
          ? witnessName(link.page) + " · "
          : !cross
            ? "Aff. "
            : ""}
        {cite(link.page, link.mark.start, link.mark.end)}
        <ArrowUpRight size={15} />
      </button>
    ) : edit ? (
      <button
        className="addCitation"
        onClick={() => {
          select(i);
          if (cross) {
            setFinder(true);
            reading.current?.closest(".affPane")?.scrollIntoView({ block: "nearest" });
          } else {
            setPanel("Highlights");
            togglePanel(true);
            requestAnimationFrame(() => {
              analysis.current?.scrollIntoView({ block: "nearest" });
              if (!mobile) analysis.current?.querySelector("input")?.focus();
            });
          }
        }}
      >
        <Link2 size={14} />
        {cross ? "Cite lines" : "Link evidence"}
      </button>
    ) : (
      <small>No citation</small>
    );
    return (
      <div key={b.id} className="questionWrap">
        <div className="examRow" data-active={currentRow} {...dragProps("row", i)}>
          <div className="qIndex">
            {grip("row", i)}
            {i + 1}.
          </div>
          {field("prompt")}
          <div className="answerLine">
            {field("answer")}
            {citation}
          </div>
          {edit && (
            <button
              className="editQuestion"
              aria-label={"Edit question " + (i + 1)}
              onClick={() => {
                select(i);
                menu(tools === "row" + i ? "" : "row" + i);
                document.getElementById("exam-question-" + i)?.focus();
              }}
            >
              {cross ? <Pencil size={17} /> : <MoreHorizontal size={17} />}
            </button>
          )}
        </div>
        {reorder("row", i)}
        {!cross && mobile && currentRow && mobileOpen && casePanel()}
      </div>
    );
  }
  const heading = (
    <div className="crossHeading">
      <h2>Cross examination</h2>
      <span data-complete={cited === blocks.length}>
        <CircleCheck size={21} />
        {cited} of {blocks.length} cited
      </span>
    </div>
  );
  const groupList = groups.map((g, j) => {
    const key = g.rows[0].id;
    return (
      <div className="pocket" key={key} data-current={selected === g}>
        {groupLabel(g, j)}
        {reorder("group", j)}
        {(!cross || !fold.has(key)) && g.rows.map((b, n) => question(b, g.index + n))}
      </div>
    );
  });
  const back = (
    <button className="allExams" disabled={locked} onClick={close} aria-label="All exams">
      <ArrowLeft size={20} />
      {!cross && "Exams"}
    </button>
  );
  return (
    <div className={"examWorkspace noPrint " + (cross ? "isCross" : "isDirect")}>
      {failed && (
        <button className="examWarning" onClick={expand}>
          Check unsaved changes in full exam
        </button>
      )}
      {stale && (
        <button className="examWarning" onClick={expand}>
          Review earlier citations in full exam
        </button>
      )}
      {cross ? (
        <>
          <div className="crossBar">
            {back}
            {chooser}
            {toggle}
            {side}
            {status}
            {full}
          </div>
          <div
            className="splitExam"
            ref={split}
            style={{ "--split": width + "%" } as React.CSSProperties}
          >
            <div className="affPane">{affidavit()}</div>
            <div
              className="divider"
              tabIndex={0}
              role="separator"
              aria-label="Resize affidavit"
              aria-valuemin={32}
              aria-valuemax={60}
              aria-valuenow={Math.round(width)}
              aria-orientation="vertical"
              onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId) && split.current) {
                  const r = split.current.getBoundingClientRect();
                  resize(Math.max(32, Math.min(60, ((e.clientX - r.x) * 100) / r.width)));
                }
              }}
              onKeyDown={(e) => {
                if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                  e.preventDefault();
                  resize((w) => Math.min(60, Math.max(32, w + (e.key === "ArrowLeft" ? -2 : 2))));
                }
              }}
            >
              <GripVertical size={18} />
            </div>
            <div className="crossDraft">
              {heading}
              {groupList}
              <div className="addActions">
                {addQ}
                {addGroup}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="crossBar directBar">
            {back}
            {chooser}
            {toggle}
            {side}
            {status}
            <button className="startRehearsal" onClick={rehearse}>
              <Play size={20} />
              Rehearse
            </button>
            <button aria-label="Print exam" onClick={() => window.print()}>
              <Printer size={24} />
            </button>
          </div>
          <div className="directBody">
            <div className="directDraft">
              {groupList}
              <div className="addActions">
                {addQ}
                {addGroup}
                {full}
              </div>
              {mobile && !mobileOpen && (
                <button
                  onClick={() => {
                    togglePanel(true);
                    requestAnimationFrame(() =>
                      analysis.current?.scrollIntoView({ block: "nearest" }),
                    );
                  }}
                >
                  Case analysis
                </button>
              )}
            </div>
            {!mobile && casePanel()}
          </div>
        </>
      )}
    </div>
  );
}
