import { useState } from "react";
import { lineAt, sideTags, label } from "./board";
import type { Context, SourceLink } from "./tools";

export function Passage({ link }: { link: SourceLink }) {
  const { page, mark } = link;
  const before = page.text.slice(0, mark.start).split("\n").length - 1;
  const after = before + mark.quote.split("\n").length - 1;
  const start = Math.max(0, before - 2);
  return (
    <details className="passage noPrint">
      <summary>Read surrounding lines</summary>
      {page.text
        .split("\n")
        .slice(start, after + 3)
        .map((text, i) => (
          <p key={i} className={i + start >= before && i + start <= after ? "excerpt" : ""}>
            <small>{lineAt(page, i + start)}</small> {text}
          </p>
        ))}
    </details>
  );
}
export function EvidencePanel({
  links,
  entries,
  shared,
  side,
  focus,
  attach,
}: {
  links: SourceLink[];
  entries: Context["entries"];
  shared: boolean;
  side: string;
  focus: number;
  attach?: (id: string) => void;
}) {
  const [query, find] = useState(""),
    [witness, pick] = useState(""),
    [point, choose] = useState(""),
    [tag, filter] = useState(""),
    [direction, show] = useState(""),
    [scope, set] = useState("");
  const pool = links.filter((l) => l.latest && (!shared || l.team));
  const witnesses = new Map(pool.map((l) => [l.page.source.document, l.page.source.title]));
  const topics = new Map(pool.flatMap((l) => l.topics.map((t) => [t.id, t.title] as const)));
  const results = pool.flatMap((l) => {
    const tags = sideTags(l.mark, side, entries);
    if (
      (witness && witness !== l.page.source.document) ||
      (tag && !tags.includes(tag)) ||
      (scope && l.team !== (scope === "Team"))
    )
      return [];
    if (
      (point || direction) &&
      !l.topics.some((t) => (!point || point === t.id) && (!direction || t.direction === direction))
    )
      return [];
    if (
      ![l.page.source.title, l.quote, l.note, ...tags, ...l.topics.map((t) => t.title)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase().trim())
    )
      return [];
    return [{ l, tags }];
  });
  return (
    <details className="panel evidencePanel" open={window.matchMedia("(min-width: 801px)").matches}>
      <summary>Evidence · section {focus + 1}</summary>
      <small>
        {label(side)} · Current releases · {shared ? "Team evidence only" : "Personal and team"}
      </small>
      <label>
        Search highlights
        <input type="search" value={query} onChange={(e) => find(e.target.value)} />
      </label>
      <label>
        Witness or section
        <select value={witness} onChange={(e) => pick(e.target.value)}>
          <option value="">All witnesses</option>
          {Array.from(witnesses, ([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <details className="extraFilters">
        <summary>
          More filters
          {[point, direction, tag, scope].filter(Boolean).length > 0
            ? " · " + [point, direction, tag, scope].filter(Boolean).length
            : ""}
        </summary>
        <label>
          Complaint or theory
          <select value={point} onChange={(e) => choose(e.target.value)}>
            <option value="">All points</option>
            {Array.from(topics, ([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <div className="caseChips">
          {["Supports", "Challenges", "Context"].map((k) => (
            <button
              key={k}
              aria-pressed={direction === k}
              onClick={() => show(direction === k ? "" : k)}
            >
              {k}
            </button>
          ))}
        </div>
        <label>
          Category
          <select value={tag} onChange={(e) => filter(e.target.value)}>
            <option value="">All categories</option>
            {Array.from(new Set(pool.flatMap((l) => sideTags(l.mark, side, entries))), (k) => (
              <option value={k} key={k}>
                {label(k)}
              </option>
            ))}
          </select>
        </label>
        {!shared && (
          <label>
            Visibility
            <select value={scope} onChange={(e) => set(e.target.value)}>
              <option value="">All</option>
              <option>Personal</option>
              <option>Team</option>
            </select>
          </label>
        )}
      </details>
      {entries
        .filter((e) => e.kind === "WITNESS" && e.title === witnesses.get(witness))
        .map((e) => (
          <p className="conflict" key={e.id}>
            {e.body}
          </p>
        ))}
      <div className="bar">
        <strong>
          {results.length} {results.length === 1 ? "match" : "matches"}
        </strong>
        <button
          onClick={() => {
            find("");
            pick("");
            choose("");
            filter("");
            show("");
            set("");
          }}
        >
          Clear filters
        </button>
      </div>
      {results.map(({ l, tags }) => (
        <section className="caseGroup" key={l.id}>
          <strong>{l.page.source.title}</strong>
          <small>
            {l.team ? "Team" : "Private"} · {l.citation.slice(l.page.source.title.length + 3)}
          </small>
          <div>
            {tags.map((k) => (
              <span className={"chip " + k} key={k}>
                {label(k)}
              </span>
            ))}
          </div>
          <blockquote>{l.quote}</blockquote>
          {l.topics.map((t) => (
            <small key={t.id + t.direction}>
              {t.direction} · {t.title}
            </small>
          ))}
          {l.note && <p>{l.note}</p>}
          <Passage link={l} />
          {attach && <button onClick={() => attach(l.id)}>Link to section {focus + 1}</button>}
        </section>
      ))}
    </details>
  );
}
