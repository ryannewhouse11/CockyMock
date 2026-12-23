import {
  ListFilter,
  ArrowUpRight,
  FileText,
  Layers,
  ChevronRight,
  Link2,
  Check,
  X,
  Printer,
  Plus,
} from "lucide-react";
import { useState } from "react";
import type { Page, Mark } from "./api";
export type Entry = {
  id: string;
  kind: string;
  title: string;
  body: string;
  byline: string;
  mine: boolean;
  point: string | null;
  mark: string | null;
  version: number;
};
export type Save = (data: Partial<Entry>) => Promise<void>;
export const kinds = ["THEORY", "COMPLAINT", "EXHIBIT", "STIPULATION", "RULE", "CASE"];
export const label = (k: string) => k[0] + k.slice(1).toLowerCase();
export const points = (entries: Entry[]) => entries.filter((e) => kinds.includes(e.kind));
// The page is an immutable release. Parse its line map only once, even for long rulebooks.
const lineMaps = new WeakMap<Page, string[]>();
export function lineAt(p: Page, n: number) {
  if (!p.source.numbering) return p.source.page + ":" + (p.source.firstLine + n);
  let rows = lineMaps.get(p);
  if (!rows) {
    rows = p.source.numbering.split(",");
    lineMaps.set(p, rows);
  }
  return rows[n];
}
export function cite(p: Page, start: number, end: number, format = "Lines") {
  const at = (n: number) => lineAt(p, p.text.slice(0, n).split("\n").length - 1).split(":");
  const [a, l] = at(start),
    [b, r] = at(end - 1);
  const pages = "p. " + a + (a === b ? "" : "–" + b);
  const lines = l === r && a === b ? "Line " + l : "Lines " + l + "–" + r;
  const pageScoped =
    p.source.series === "MRE" ||
    p.source.series === "AMTA" ||
    a !== b ||
    (p.source.numbering.includes(",") &&
      p.source.numbering.split(",").some((row, i) => i > 0 && row.endsWith(":1")));
  return format === "Pages"
    ? pages
    : format === "Both" || pageScoped
      ? pages + " · " + lines
      : lines;
}
export function current(p: Page, pages: Page[]) {
  const s = p.source;
  return (
    pages.find((x) =>
      s.series === "MANUAL" ? s.document === x.source.document : s.series === x.source.series,
    )?.source.release === s.release
  );
}
export function path(e: Entry, entries: Entry[]): string {
  const parent = entries.find((x) => x.id === e.point);
  return (
    (parent ? path(parent, entries) + " / " : label(e.kind) + " · ") +
    e.title +
    (e.kind === "THEORY" && e.body && !parent ? " · " + e.body : "")
  );
}
export function Links({
  follow,
  pages,
  open,
  entries,
  h,
  save,
  captain,
}: {
  follow: (entry: Entry) => void;
  pages: Page[];
  open: (p: Page, h: Mark) => void;
  entries: Entry[];
  h: Mark;
  save: Save;
  captain: boolean;
}) {
  const other = entries.find((e) => e.kind === "OTHER_SIDE" && e.mark === h.id);
  const related = pages.flatMap((p) =>
    p.highlights
      .filter(
        (x) =>
          x.id !== h.id &&
          (x.visibility === "TEAM" || (x.visibility === "PRIVATE" && h.visibility === "PRIVATE")),
      )
      .map((x) => ({ p, x })),
  );
  const links = entries.filter((e) => e.mark === h.id);
  const available = points(entries).filter((t) => !links.some((l) => l.point === t.id));
  const edit = h.visibility === "PRIVATE" || (captain && h.visibility === "TEAM");
  return (
    <>
      {links.map((l) => {
        const target = entries.find((x) => x.id === l.point);
        if (l.kind === "PASSAGE") {
          const result = related.find((r) => r.x.id === l.body);
          return (
            result && (
              <button className="jump" key={l.id} onClick={() => open(result.p, result.x)}>
                {l.title} · {result.p.source.title} · {result.p.source.release} ·{" "}
                {cite(result.p, result.x.start, result.x.end)}
              </button>
            )
          );
        }
        if (l.kind === "COMMENT")
          return (
            <section className="thread" key={l.id}>
              {l.point && (
                <small>
                  Reply to {target?.byline} · {target?.body.slice(0, 90)}
                </small>
              )}
              <p>
                <strong>{l.byline}</strong> {l.body}
              </p>
              <details>
                <summary>Reply</summary>
                <Reply
                  title="Team reply"
                  submit={(body) =>
                    save({ kind: "COMMENT", title: "Reply", body, mark: h.id, point: l.id })
                  }
                />
              </details>
            </section>
          );
        if (l.kind !== "LINK" || !target) return null;
        return (
          <div className="relation" key={l.id}>
            <button data-direction={l.title} onClick={() => follow(target)}>
              <Link2 size={15} />
              {l.title} · {path(target, entries)}
              <ArrowUpRight size={14} />
            </button>
            {edit && (
              <details>
                <summary>Change</summary>
                <select
                  aria-label="Change relationship"
                  value={l.title}
                  onChange={(e) => void save({ ...l, title: e.target.value })}
                >
                  <option>Supports</option>
                  <option>Challenges</option>
                  <option>Context</option>
                </select>
              </details>
            )}
          </div>
        );
      })}
      {edit && (
        <details>
          <summary>Link evidence</summary>
          {available.length ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save({
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  kind: "LINK",
                  mark: h.id,
                });
              }}
            >
              <label>
                Point or authority
                <select name="point" required>
                  <option value="">Choose a captain-defined point</option>
                  {available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {path(p, entries)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Relationship
                <select name="title">
                  <option>Supports</option>
                  <option>Challenges</option>
                  <option>Context</option>
                </select>
              </label>
              <button>Save link</button>
            </form>
          ) : !points(entries).length ? (
            <p>
              {captain
                ? "Add a point in Complaint or Theories, then return here to link it."
                : "Your captain can add complaint elements and theory points for the team."}
            </p>
          ) : (
            <p>All case points are linked.</p>
          )}
          <label>
            Other side
            <select
              value={other?.title ?? "Automatic"}
              onChange={(e) =>
                void save({ ...other, kind: "OTHER_SIDE", mark: h.id, title: e.target.value })
              }
            >
              <option>Automatic</option>
              <option>Helpful</option>
              <option>Damaging</option>
              <option>Neutral</option>
            </select>
          </label>
          {related.length > 0 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save({
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  kind: "PASSAGE",
                  mark: h.id,
                });
              }}
            >
              <label>
                Another passage
                <select required name="body">
                  <option value="">Choose a passage</option>
                  {related.map(({ p, x }) => (
                    <option key={x.id} value={x.id}>
                      {p.source.title} · {p.source.release} · {x.quote.slice(0, 60)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Connection
                <select name="title">
                  <option>Supports</option>
                  <option>Contradicts</option>
                  <option>Context</option>
                </select>
              </label>
              <button>Connect passages</button>
              {h.visibility === "PRIVATE" && (
                <small>Passage connections stay private when you submit.</small>
              )}
            </form>
          )}
        </details>
      )}
      {h.visibility === "TEAM" && (
        <details>
          <summary>Discuss with team</summary>
          <Reply
            title="Team comment"
            submit={(body) => save({ kind: "COMMENT", title: "Discussion", body, mark: h.id })}
          />
        </details>
      )}
    </>
  );
}
function Reply({ title, submit }: { title: string; submit: (body: string) => Promise<void> }) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        await submit(String(new FormData(form).get("body")));
        form.reset();
      }}
    >
      <label>
        {title}
        <textarea name="body" required maxLength={4000} />
      </label>
      <button>Post</button>
    </form>
  );
}
type Evidence = { p: Page; h: Mark };
export function compare({ p, h }: Evidence, pages: Page[]) {
  if (current(p, pages)) return;
  const next = pages.find((x) => current(x, pages) && x.source.document === p.source.document);
  if (!next) return { status: "Section removed or renamed", next, start: -1 };
  const same = p.text === next.text;
  const start = same ? h.start : next.text.indexOf(h.quote);
  const repeated =
    !same &&
    (start !== next.text.lastIndexOf(h.quote) ||
      p.text.indexOf(h.quote) !== p.text.lastIndexOf(h.quote));
  const status =
    start < 0
      ? "Edited or removed"
      : repeated
        ? "Multiple matches"
        : start !== h.start
          ? "Moved"
          : next.text !== p.text ||
              next.source.numbering !== p.source.numbering ||
              next.source.firstLine !== p.source.firstLine ||
              next.source.page !== p.source.page
            ? "Check context"
            : "Unchanged";
  return { status, next, start: repeated ? -1 : start };
}
export function sideTags(h: Mark, side: string, entries: Entry[]) {
  if (h.perspective === side) return h.categories;
  const override = entries.find((e) => e.kind === "OTHER_SIDE" && e.mark === h.id)?.title;
  if (override && override !== "Automatic")
    return [
      ...h.categories.filter((c) => !["HELPFUL", "DAMAGING", "NEUTRAL"].includes(c)),
      override.toUpperCase(),
    ];
  return h.categories.map((c) => (c === "HELPFUL" ? "DAMAGING" : c === "DAMAGING" ? "HELPFUL" : c));
}

export function Board({
  follow,
  destination,
  view,
  carry,
  pages,
  page,
  entries,
  save,
  captain,
  open,
  mine,
  shared,
  format,
}: {
  follow: (entry: Entry) => void;
  destination: string;
  view: string;
  carry: (p: Page, h: Mark, start?: number, d?: Entry) => void;
  pages: Page[];
  page?: Page;
  entries: Entry[];
  save: Save;
  captain: boolean;
  open: (p: Page, h?: Mark, at?: number) => void;
  mine: boolean;
  shared: boolean;
  format: string;
}) {
  const [search, find] = useState(""),
    [point, choose] = useState(destination),
    [side, pick] = useState("PLAINTIFF"),
    [kind, change] = useState(view === "Complaint" ? "COMPLAINT" : "THEORY"),
    [scope, filter] = useState(
      view === "Overview" && page && current(page, pages) ? page.source.document : "",
    ),
    [exam, edit] = useState<Entry>(),
    [mode, setMode] = useState("DIRECT");
  const all = pages.flatMap((p) =>
    p.highlights
      .filter((h) => h.visibility === "PRIVATE" || h.visibility === "TEAM")
      .map((h) => ({ p, h })),
  );
  const visible = all.filter(({ h }) => (h.visibility === "TEAM" ? shared : mine));
  const tags = (h: Mark) => sideTags(h, side, entries);
  const [category, selectCategory] = useState("");
  const matches = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  const results = visible.filter(
    ({ p, h }) =>
      current(p, pages) &&
      (!scope || p.source.document === scope) &&
      matches([p.source.title, h.quote, h.note, ...tags(h)].join(" ")),
  );
  const filtered = results.filter(({ h }) => !category || tags(h).includes(category));
  const source = ({ p, h }: Evidence) =>
    p.source.title + " · " + cite(p, h.start, h.end, format) + " · " + p.source.release;
  const connections = (h: Mark) => entries.filter((e) => e.kind === "LINK" && e.mark === h.id);
  const passages = (h: Mark) =>
    entries.flatMap((e) => {
      if (e.kind !== "PASSAGE" || e.mark !== h.id) return [];
      const target = visible.find((v) => v.h.id === e.body);
      return target ? [{ link: e, target }] : [];
    });
  const relations = (h: Mark, except?: string) =>
    connections(h).map((l) => {
      const t = entries.find((e) => e.id === l.point);
      if (!t || t.id === except) return null;
      return (
        <button
          className="relatedPoint"
          key={l.id}
          data-direction={l.title}
          onClick={() => follow(t)}
        >
          <Link2 size={14} />
          {l.title} · {path(t, entries)}
          <ArrowUpRight size={14} />
        </button>
      );
    });
  const selectedPage = pages.find((p) => p.source.document === scope && current(p, pages));
  const linkedPoints = points(entries).filter((t) =>
    results.some((v) => connections(v.h).some((e) => e.point === t.id)),
  );
  const card = (v: Evidence) => (
    <section className="note">
      <button className="jump" onClick={() => open(v.p, v.h)}>
        {source(v)}
      </button>
      <small>
        {label(v.h.visibility)} · {v.h.byline}
      </small>
      <div>
        {tags(v.h).map((t) => (
          <span className={"chip " + t} key={t}>
            {label(t)}
          </span>
        ))}
      </div>
      <blockquote>{v.h.quote}</blockquote>
      {v.h.note && <p>{v.h.note}</p>}
      {relations(v.h)}
    </section>
  );
  const options = filtered.map((v) => (
    <option key={v.h.id} value={v.h.id}>
      {source(v)} · {v.h.quote.slice(0, 70)}
    </option>
  ));
  const newest = (p: Page) =>
    pages.find((x) =>
      p.source.series === "MANUAL"
        ? x.source.document === p.source.document
        : x.source.series === p.source.series,
    )!.source;
  const review = (v: Evidence, draft?: Entry) => {
    const diff = compare(v, pages);
    if (!diff) return null;
    const release = newest(v.p).release;
    const key = draft?.id ?? "highlight";
    const kept = entries.some(
      (e) => e.kind === "KEEP" && e.mark === v.h.id && e.body === release && e.title === key,
    );
    const { next, start } = diff;
    const moved = next?.highlights.find((h) => h.preceding === v.h.id);
    const allowed = v.h.visibility === "PRIVATE" || captain;
    const candidate =
      start >= 0 ? start : Math.max(0, Math.min(v.h.start, (next?.text.length ?? 1) - 1));
    return (
      <section key={v.h.id} className="conflict">
        <h3>
          {kept ? "Earlier release retained" : diff.status} · {release}
        </h3>
        <div className="pair">
          {card(v)}
          <div>
            {next ? (
              <>
                <button className="jump" onClick={() => open(next, undefined, candidate)}>
                  {next.source.title} · {next.source.release} ·{" "}
                  {cite(
                    next,
                    candidate,
                    Math.min(next.text.length, candidate + (start < 0 ? 1 : v.h.quote.length)),
                    format,
                  )}
                </button>
                <p>
                  {start < 0
                    ? "Nearby text only. Select the correct passage in the reader."
                    : "Suggested match"}
                </p>
                <blockquote>
                  {next.text.slice(Math.max(0, candidate - 75), candidate)}
                  <mark>{start >= 0 ? v.h.quote : ""}</mark>
                  {next.text.slice(
                    candidate + (start >= 0 ? v.h.quote.length : 0),
                    candidate + v.h.quote.length + 75,
                  )}
                </blockquote>
              </>
            ) : (
              <p>No matching section in this release.</p>
            )}
          </div>
        </div>
        {moved && next ? (
          <button
            onClick={() => (draft ? void save({ ...draft, mark: moved.id }) : open(next, moved))}
          >
            {draft ? "Use reconciled citation" : "View reconciled highlight"}
          </button>
        ) : (
          next &&
          allowed && (
            <>
              {start >= 0 && (
                <button onClick={() => carry(next, v.h, start, draft)}>
                  Accept match · copy {label(v.h.visibility)} highlight and links
                </button>
              )}
              <button onClick={() => carry(next, v.h)}>Select replacement manually</button>
            </>
          )
        )}
        {!kept && !moved && (
          <button
            onClick={() => void save({ kind: "KEEP", mark: v.h.id, title: key, body: release })}
          >
            Keep earlier citation
          </button>
        )}
        {draft && (
          <p>Edit this question to choose a replacement highlight. Its wording stays intact.</p>
        )}
      </section>
    );
  };
  const drafts = entries.filter((e) => e.kind === "DIRECT" || e.kind === "CROSS");
  const pts = points(entries);
  const relevant = pts.filter((t) =>
    view === "Complaint"
      ? t.kind === "COMPLAINT"
      : view === "Theories"
        ? t.kind === "THEORY"
        : true,
  );
  const selected = relevant.find((t) => t.id === point)?.id ?? relevant[0]?.id;
  const displayPoints =
    view === "Compare"
      ? relevant.filter((t) => t.id === selected)
      : [...relevant].sort((a, b) => Number(b.id === destination) - Number(a.id === destination));
  const compared = results.filter((v) => connections(v.h).some((e) => e.point === selected));
  const [showFilters, toggleFilters] = useState(false);
  const filterCount = [search, scope, side === "DEFENSE", view === "Compare" && category].filter(
    Boolean,
  ).length;
  const topic = entries.filter((e) => e.kind === "QUESTION");
  return (
    <article className="board" data-filters={showFilters}>
      <div className="boardTop">
        <div className="bar">
          <h2>
            {view === "Exams"
              ? "Private examination drafts"
              : view === "Questions"
                ? "Discussion"
                : view}
          </h2>
          {["Overview", "Compare", "Complaint", "Theories"].includes(view) && (
            <button
              className="mobileFilters noPrint"
              aria-expanded={showFilters}
              onClick={() => toggleFilters(!showFilters)}
            >
              <ListFilter size={16} />
              Filters{filterCount ? " · " + filterCount : ""}
            </button>
          )}
          <button className="print" aria-label="Print / Save PDF" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print / Save PDF</span>
          </button>
        </div>
        {["Overview", "Compare", "Complaint", "Theories", "Exams"].includes(view) && (
          <div className="bar filters">
            <label>
              Search
              <input type="search" value={search} onChange={(e) => find(e.target.value)} />
            </label>
            <label>
              Witness or section
              <select
                value={scope}
                onChange={(e) => {
                  filter(e.target.value);
                  selectCategory("");
                }}
              >
                <option value="">All current sections</option>
                {pages
                  .filter((p) => current(p, pages))
                  .map((p) => (
                    <option key={p.source.id} value={p.source.document}>
                      {p.source.title}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              View as
              <select value={side} onChange={(e) => pick(e.target.value)}>
                <option value="PLAINTIFF">Plaintiff</option>
                <option value="DEFENSE">Defense</option>
              </select>
            </label>
          </div>
        )}
      </div>
      {view === "Compare" && selected && (
        <div className="caseChips" aria-label="Filter evidence for the selected point">
          {[
            "",
            ...new Set([
              "HELPFUL",
              "DAMAGING",
              "BIAS",
              "NEUTRAL",
              "BACKGROUND",
              ...compared.flatMap(({ h }) => tags(h)),
            ]),
          ].map((k) => (
            <button
              key={k}
              aria-pressed={category === k}
              onClick={() => selectCategory(k === category ? "" : k)}
            >
              {k && <i className={k} />}
              {k ? label(k) : "All"} ·{" "}
              {k ? compared.filter(({ h }) => tags(h).includes(k)).length : compared.length}
            </button>
          ))}
        </div>
      )}
      {view === "Overview" && (
        <>
          {search && (
            <details open>
              <summary>Search the packet and rules</summary>
              {pages
                .filter((p) => current(p, pages) && (!scope || scope === p.source.document))
                .map((p) => {
                  let n = 0;
                  return p.text.split("\n").map((line, i) => {
                    const at = n;
                    n += line.length + 1;
                    return matches(line) ? (
                      <button
                        className="jump result"
                        key={i}
                        onClick={() => open(p, undefined, at)}
                      >
                        {p.source.title} · {lineAt(p, i)} · {line}
                      </button>
                    ) : null;
                  });
                })}
            </details>
          )}
          <div className="caseBrief">
            <section className="byTag">
              {selectedPage && (
                <button className="sourceName noPrint" onClick={() => open(selectedPage)}>
                  <FileText size={16} />
                  {selectedPage.source.title}
                  <ArrowUpRight size={14} />
                </button>
              )}
              <h2>Highlights by category</h2>
              {Array.from(
                new Set([
                  "BIAS",
                  "DAMAGING",
                  "NEUTRAL",
                  "HELPFUL",
                  "BACKGROUND",
                  ...results.flatMap((v) => tags(v.h)),
                ]),
              ).map((k) => {
                const rows = results
                  .filter((v) => tags(v.h).includes(k))
                  .sort((a, b) => a.p.source.page - b.p.source.page || a.h.start - b.h.start);
                const expanded =
                  category === k || (!category && rows.length > 0 && tags(results[0].h)[0] === k);
                return (
                  <section className="tagBucket" key={k}>
                    <button
                      className={"bucketTitle " + k}
                      aria-expanded={expanded}
                      aria-label={label(k) + " · " + rows.length}
                      onClick={() => selectCategory(expanded ? "closed" : k)}
                    >
                      <ChevronRight size={17} />
                      <i className={k} />
                      {label(k)} <small>{rows.length}</small>
                    </button>
                    {expanded && (
                      <div className="bucketContent">
                        {!rows.length && <p>No matching passages.</p>}
                        {rows.map(({ p, h }) => (
                          <div className="quoteRow" key={h.id}>
                            <button onClick={() => open(p, h)}>
                              <span>
                                {!scope && <small>{p.source.title}</small>}
                                {h.quote}
                              </span>
                              <em>
                                {cite(p, h.start, h.end, format)}
                                <ArrowUpRight size={14} />
                              </em>
                            </button>
                            {h.note && <p>{h.note}</p>}
                            <small>
                              {h.visibility === "PRIVATE" ? "Personal" : "Team"} · {h.byline}
                            </small>
                            {relations(h)}
                            {passages(h).map(({ link, target }) => (
                              <button
                                className="relatedPoint"
                                key={link.id}
                                onClick={() => open(target.p, target.h)}
                              >
                                <Link2 size={14} />
                                {link.title} · {source(target)}
                                <ArrowUpRight size={14} />
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
              {!results.length && (
                <p className="muted">Select a passage in the reader to add a highlight.</p>
              )}
            </section>
            <div className="briefRight">
              <section>
                <h2>Witness summary</h2>
                {scope && selectedPage ? (
                  <>
                    <button className="sourceName" onClick={() => open(selectedPage)}>
                      <FileText size={17} />
                      {selectedPage.source.title}
                      <ArrowUpRight size={15} />
                    </button>
                    {entries
                      .filter((e) => e.kind === "WITNESS" && e.title === selectedPage.source.title)
                      .map((e) => (
                        <p key={e.id}>{e.body}</p>
                      ))}
                  </>
                ) : (
                  <p>All current sections</p>
                )}
                <p className="muted">
                  {results.filter((v) => v.h.visibility === "PRIVATE").length} personal ·{" "}
                  {results.filter((v) => v.h.visibility === "TEAM").length} team ·{" "}
                  {results.filter((v) => !connections(v.h).length && !passages(v.h).length).length}{" "}
                  unlinked
                </p>
              </section>
              <section>
                <h2>Linked case points</h2>
                {linkedPoints.length ? (
                  linkedPoints.map((t) => (
                    <button key={t.id} className="pointJump" onClick={() => follow(t)}>
                      <Layers size={16} />
                      <span>
                        {path(t, entries)}
                        <small>
                          {["Supports", "Challenges", "Context"]
                            .flatMap((d) => {
                              const count = results.filter((v) =>
                                connections(v.h).some((e) => e.point === t.id && e.title === d),
                              ).length;
                              return count ? [d + " " + count] : [];
                            })
                            .join(" · ")}
                        </small>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ))
                ) : (
                  <p className="muted">
                    Use Link evidence on a highlight to connect it to a case point.
                  </p>
                )}
              </section>
              <section>
                <h2>Side analysis</h2>
                {["HELPFUL", "DAMAGING"].map((k) => (
                  <div key={k} className="sideGroup">
                    <span className={"chip " + k}>{label(k)}</span>
                    {!results.some((v) => tags(v.h).includes(k)) && <small>No passages</small>}
                    {results
                      .filter((v) => tags(v.h).includes(k))
                      .map(({ p, h }) => (
                        <button key={h.id} className="sideQuote" onClick={() => open(p, h)}>
                          {h.note || h.quote}
                          <small>
                            {!scope && p.source.title + " · "}
                            {cite(p, h.start, h.end, format)}
                          </small>
                        </button>
                      ))}
                  </div>
                ))}
              </section>
            </div>
          </div>
        </>
      )}
      {["Compare", "Complaint", "Theories"].includes(view) && (
        <>
          {captain && (
            <details>
              <summary>
                <Plus size={16} />
                {view === "Compare"
                  ? "Manage points, categories and witness restrictions"
                  : view === "Complaint"
                    ? "Add complaint element"
                    : "Add theory"}
              </summary>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    d = new FormData(f);
                  await save({
                    kind,
                    title: String(d.get("title")).trim(),
                    body: String(d.get("body") || ""),
                    point: String(d.get("point") || "") || null,
                  });
                  f.reset();
                  change(view === "Complaint" ? "COMPLAINT" : "THEORY");
                }}
              >
                <label>
                  Type
                  <select value={kind} onChange={(e) => change(e.target.value)}>
                    {[...kinds, "TAG", "WITNESS"].map((k) => (
                      <option value={k} key={k}>
                        {label(k)}
                      </option>
                    ))}
                  </select>
                </label>
                {["THEORY", "COMPLAINT"].includes(kind) && (
                  <label>
                    Parent
                    <select name="point">
                      <option value="">Top level</option>
                      {pts
                        .filter((p) => p.kind === kind)
                        .map((p) => (
                          <option value={p.id} key={p.id}>
                            {path(p, entries)}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  {kind === "WITNESS" ? "Witness or section" : "Name"}
                  {kind === "WITNESS" ? (
                    <select name="title" required defaultValue={page?.source.title}>
                      <option value="">Select a witness</option>
                      {pages
                        .filter(
                          (p) =>
                            current(p, pages) && ["PACKET", "MANUAL"].includes(p.source.series),
                        )
                        .map((p) => (
                          <option key={p.source.id}>{p.source.title}</option>
                        ))}
                    </select>
                  ) : (
                    <input
                      name="title"
                      required
                      maxLength={kind === "TAG" ? 50 : 160}
                      pattern="[^,]+"
                    />
                  )}
                </label>
                {kind === "THEORY" ? (
                  <label>
                    Side
                    <select name="body">
                      <option>Plaintiff</option>
                      <option>Defense</option>
                    </select>
                  </label>
                ) : (
                  kind !== "TAG" && (
                    <label>
                      {kind === "WITNESS" ? "Restrictions and sequestration" : "Description"}
                      <input name="body" />
                    </label>
                  )
                )}
                <button>Add to team</button>
              </form>
            </details>
          )}
          {displayPoints.length ? (
            <>
              {view === "Compare" && (
                <label className="choosePoint">
                  Compare evidence for
                  <select
                    value={selected}
                    onChange={(e) => {
                      choose(e.target.value);
                      selectCategory("");
                    }}
                  >
                    {pts.map((t) => (
                      <option value={t.id} key={t.id}>
                        {path(t, entries)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {displayPoints.map((t, i) => {
                const rows = filtered.flatMap((v) =>
                  connections(v.h)
                    .filter((l) => l.point === t.id)
                    .map((l) => ({ ...v, direction: l.title })),
                );
                const headings = [
                  "Supports",
                  "Challenges",
                  ...(rows.some((r) => r.direction === "Context") ? ["Context"] : []),
                ];
                return (
                  <details className="issue" open={selected === t.id} key={t.id}>
                    <summary>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <h3>{t.point ? path(t, entries) : t.title}</h3>
                      <small>
                        {rows.length} {rows.length === 1 ? "passage" : "passages"}
                      </small>
                    </summary>
                    {t.body && <p>{t.body}</p>}
                    <div className="sides">
                      {headings.map((d) => {
                        const matches = rows.filter((r) => r.direction === d);
                        return (
                          <section key={d} data-direction={d}>
                            <h4>
                              {d === "Supports" ? (
                                <Check size={19} />
                              ) : d === "Challenges" ? (
                                <X size={19} />
                              ) : (
                                <Link2 size={17} />
                              )}
                              {d} · {matches.length}
                            </h4>
                            {!matches.length && <p className="muted">No matching evidence.</p>}
                            {matches.map(({ p, h }) => (
                              <div className="argument" key={h.id}>
                                <blockquote>{h.quote}</blockquote>
                                <button className="sourceName" onClick={() => open(p, h)}>
                                  {p.source.title} · {cite(p, h.start, h.end, format)}
                                  <ArrowUpRight size={15} />
                                </button>
                                {h.note && <p>{h.note}</p>}
                                <small>
                                  {label(h.visibility)} · {h.byline}
                                </small>
                                {relations(h, t.id)}
                              </div>
                            ))}
                          </section>
                        );
                      })}
                    </div>
                  </details>
                );
              })}
            </>
          ) : (
            <p className="hint">
              No{" "}
              {view === "Theories"
                ? "theories"
                : view === "Complaint"
                  ? "complaint elements"
                  : "case points"}{" "}
              yet. Captains can add a point here, then link a passage from the reader.
            </p>
          )}
        </>
      )}
      {view === "Questions" && (
        <>
          <p>
            Only you and the captains see your questions. Include the citation and only what you
            want to share.
          </p>
          <Reply
            title="Flag a question for captains"
            submit={(body) => save({ kind: "QUESTION", title: "Question", body })}
          />
          {topic.map((t) => (
            <section key={t.id} className="note">
              <strong>{t.byline}</strong>
              <p>{t.body}</p>
              {entries
                .filter((e) => e.point === t.id)
                .map((e) => (
                  <p key={e.id}>
                    {e.byline} · {e.body}
                  </p>
                ))}
              {captain && (
                <Reply
                  title="Answer"
                  submit={(body) => save({ kind: "RESPONSE", point: t.id, title: "Answer", body })}
                />
              )}
            </section>
          ))}
        </>
      )}
      {view === "Exams" && (
        <>
          <form
            key={exam?.id ?? "new"}
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget,
                d = new FormData(f);
              await save({
                ...exam,
                kind: exam?.kind ?? mode,
                title: String(d.get("title")),
                body: String(d.get("body")),
                mark: String(d.get("mark") || "") || null,
              });
              f.reset();
              edit(undefined);
            }}
          >
            <label>
              Examination
              <select
                disabled={!!exam}
                value={exam?.kind ?? mode}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="DIRECT">Direct</option>
                <option value="CROSS">Cross</option>
              </select>
            </label>
            <label>
              Witness and section
              <input
                name="title"
                required
                maxLength={260}
                defaultValue={exam?.title ?? page?.source.title ?? ""}
              />
            </label>
            <label>
              Question and answer
              <textarea rows={5} required name="body" maxLength={30000} defaultValue={exam?.body} />
            </label>
            <label>
              Insert evidence
              <select name="mark" defaultValue={exam?.mark ?? ""}>
                <option value="">No citation</option>
                {exam?.mark && !filtered.some((v) => v.h.id === exam.mark) && (
                  <option value={exam.mark}>Keep pinned citation</option>
                )}
                {options}
              </select>
            </label>
            <button className="primary">Save question</button>
            {exam && (
              <button type="button" onClick={() => edit(undefined)}>
                Cancel
              </button>
            )}
          </form>
          {drafts.map((d) => {
            const v = all.find((x) => x.h.id === d.mark);
            return (
              <section className="note" key={d.id}>
                <h3>
                  {label(d.kind)} · {d.title}
                </h3>
                <p className="prose">{d.body}</p>
                {v && (review(v, d) ?? card(v))}
                <button onClick={() => edit(d)}>Edit question</button>
              </section>
            );
          })}
        </>
      )}
      {view === "Changes" && (
        <>
          <p>
            Older releases stay available in the reader. Check each flagged citation before using
            it.
          </p>
          {pages
            .filter((p) => current(p, pages))
            .map((p) => {
              const old = pages.find((x) => x.source.document === p.source.document && x !== p);
              return (
                <p key={p.source.id}>
                  {p.source.title} · {p.source.release} ·{" "}
                  {!old
                    ? "New"
                    : old.text === p.text && old.source.numbering === p.source.numbering
                      ? "Unchanged"
                      : "Revised"}
                </p>
              );
            })}
          {pages
            .filter(
              (p) =>
                !current(p, pages) &&
                !pages.some((x) => current(x, pages) && x.source.document === p.source.document),
            )
            .map((p) => (
              <p key={p.source.id}>
                Removed · {p.source.title} · {p.source.release}
              </p>
            ))}
          {visible.map((v) => review(v))}
        </>
      )}
    </article>
  );
}
