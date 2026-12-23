import { ChevronRight, BookOpen, Link2, Quote, Layers, Check, Highlighter } from "lucide-react";
import { useState } from "react";
import { lineAt, sideTags, label } from "./board";
import type { Context, SourceLink } from "./tools";

export function Passage({ link, expanded = false }: { link: SourceLink; expanded?: boolean }) {
  const { page, mark } = link;
  const before = page.text.slice(0, mark.start).split("\n").length - 1;
  const after = before + mark.quote.split("\n").length - 1;
  const start = Math.max(0, before - 2);
  return (
    <details className="passage noPrint" open={expanded}>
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
  part,
  links,
  entries,
  shared,
  side,
  focus,
  attach,
  linked,
  insert,
}: {
  part: "question" | "section";
  links: SourceLink[];
  entries: Context["entries"];
  shared: boolean;
  side: string;
  focus: number;
  linked: string | null;
  insert?: (l: SourceLink) => void;
  attach?: (id: string) => void;
}) {
  const [mode, switchMode] = useState("Evidence");
  const [query, find] = useState(""),
    [witness, pick] = useState(""),
    [point, choose] = useState(""),
    [tag, filter] = useState(""),
    [direction, show] = useState(""),
    [scope, set] = useState("");
  const pool = links.filter((l) => l.latest && (!shared || l.team));
  const witnesses = new Map(pool.map((l) => [l.page.source.document, l.page.source.title]));
  const topics = new Map(pool.flatMap((l) => l.topics.map((t) => [t.id, t.title] as const)));
  function browse(next: string, topic = "") {
    switchMode(next);
    find("");
    pick("");
    choose(topic);
    filter("");
    show("");
    set("");
  }
  const results = pool.flatMap((l) => {
    if (mode === "Linked")
      return l.id === linked ? [{ l, tags: sideTags(l.mark, side, entries) }] : [];

    if (mode === "Points" && !l.topics.length) return [];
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
      <summary>Case analysis</summary>
      <div className="evidenceTabs">
        {["Evidence", "Source", "Points", "Linked"].map((t, i) => {
          const Icon = [Highlighter, BookOpen, Layers, Link2][i];
          return (
            <button key={t} aria-pressed={mode === t} onClick={() => browse(t)}>
              <Icon size={15} />
              {t}
            </button>
          );
        })}
      </div>
      <div className="focusLabel">
        {part === "question" ? "Question" : "Section"} {focus + 1}{" "}
        {linked && (
          <span>
            <Check size={14} /> Linked
          </span>
        )}
      </div>
      <small>
        {label(side)} · Current releases · {shared ? "Team evidence only" : "Personal and team"}
      </small>
      {mode !== "Linked" && (
        <>
          <label>
            <input
              aria-label="Search highlights"
              placeholder="Search highlights"
              type="search"
              value={query}
              onChange={(e) => find(e.target.value)}
            />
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
          {mode === "Points" && point && (
            <button className="chosenPoint" onClick={() => browse("Points")}>
              {topics.get(point)} · Clear
            </button>
          )}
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
        </>
      )}
      {!results.length && (
        <p className="muted">
          {mode === "Linked"
            ? "No current citation for this " + part + "."
            : mode === "Points"
              ? "No highlights linked to points in this selection."
              : "No matching evidence. Check the filters or highlight a passage in the reader."}
        </p>
      )}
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
            <button
              className="topicJump"
              key={t.id + t.direction}
              data-direction={t.direction}
              title="See all witnesses linked to this point"
              onClick={(e) => {
                browse("Points", t.id);
                e.currentTarget
                  .closest(".evidencePanel")
                  ?.querySelector("summary")
                  ?.scrollIntoView({ block: "nearest" });
              }}
            >
              <Link2 size={14} />
              {t.direction} · {t.title}
              <ChevronRight size={15} />
            </button>
          ))}
          {l.note && <p>{l.note}</p>}
          <Passage key={mode} link={l} expanded={mode === "Source"} />
          <div className="linkActions">
            {insert && (
              <button title="Append quote and link this citation" onClick={() => insert(l)}>
                <Quote size={15} />
                Insert quote
              </button>
            )}
            {attach && (
              <button
                className="primary"
                aria-label={"Link to section " + (focus + 1)}
                disabled={linked === l.id}
                onClick={() => attach(l.id)}
              >
                <Link2 size={15} />
                {linked === l.id ? "Linked" : linked ? "Replace citation" : "Attach citation"}
              </button>
            )}
          </div>
        </section>
      ))}
    </details>
  );
}
