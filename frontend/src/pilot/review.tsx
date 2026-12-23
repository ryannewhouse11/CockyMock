import { useState } from "react";
import type { Page, Mark } from "./api";
import type { Entry } from "./board";
import { cite, current, path } from "./board";
import type { SourceLink } from "./tools";

export function WitnessBrief({ items, entries }: { items: Mark[]; entries: Entry[] }) {
  const linked = items.map((h) => ({
    h,
    points: entries.filter((e) => e.kind === "LINK" && e.mark === h.id),
  }));
  const ids = new Set(linked.flatMap((row) => row.points.map((l) => l.point)));
  const unlinked = linked.filter((row) => !row.points.length).length;
  return (
    <div className="brief">
      <small>
        {items.filter((h) => h.visibility === "PRIVATE").length} personal ·{" "}
        {items.filter((h) => h.visibility === "TEAM").length} team · {unlinked} unlinked
      </small>
      {entries
        .filter((e) => ids.has(e.id))
        .map((point) => (
          <section key={point.id}>
            <strong>{path(point, entries)}</strong>
            <div className="pair">
              {["Supports", "Challenges"].map((direction) => (
                <div key={direction}>
                  <b>{direction}</b>
                  {linked
                    .filter((row) =>
                      row.points.some((l) => l.point === point.id && l.title === direction),
                    )
                    .map(({ h }) => (
                      <button
                        className="jump"
                        key={h.id}
                        onClick={() =>
                          document
                            .getElementById("highlight-" + h.id)
                            ?.scrollIntoView({ block: "center" })
                        }
                      >
                        {(h.note.trim() || h.quote).slice(0, 110)}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          </section>
        ))}
    </div>
  );
}

export function CitationReview({
  source,
  pages,
  links,
  keep,
  change,
  retained,
}: {
  source: SourceLink;
  pages: Page[];
  links: SourceLink[];
  keep?: () => void;
  change?: (id: string) => void;
  retained?: boolean;
}) {
  const [query, find] = useState(""),
    [selected, pick] = useState("");
  const next = pages.find(
    (p) => current(p, pages) && p.source.document === source.page.source.document,
  );
  const matches: number[] = [];
  if (next && source.quote) {
    let i = next.text.indexOf(source.quote);
    while (i >= 0) {
      matches.push(i);
      i = next.text.indexOf(source.quote, i + 1);
    }
  }
  const eligible = links.filter((l) => l.latest && l.page === next);
  const choice = eligible.find((l) => l.id === selected);
  const excerpt = (at: number, end: number) =>
    next && (
      <>
        <small>
          {next.source.release} · {cite(next, at, end, "Both")}
        </small>
        <p>
          {next.text.slice(Math.max(0, at - 65), at)}
          <mark>{next.text.slice(at, end)}</mark>
          {next.text.slice(end, end + 65)}
        </p>
      </>
    );
  return (
    <section className="revisionBox">
      <strong>
        {retained
          ? "Earlier release retained"
          : "Check the current release before using this citation."}
      </strong>
      <details className="noPrint" open={!retained}>
        <summary>Compare citations</summary>
        <div className="pair">
          <div>
            <b>Original</b>
            <small>{source.citation}</small>
            <p>{source.quote}</p>
          </div>
          <div>
            <b>Current</b>
            {!next ? (
              <p>Section removed or renamed.</p>
            ) : choice ? (
              excerpt(choice.mark.start, choice.mark.end)
            ) : matches.length ? (
              <>
                {matches.length > 1 && <p>Multiple matches. Verify context.</p>}
                {matches.map((i) => (
                  <div key={i}>{excerpt(i, i + source.quote.length)}</div>
                ))}
              </>
            ) : (
              <>
                <p>Edited or removed. Nearby text only.</p>
                {(() => {
                  const i = Math.min(next.text.length - 1, source.mark.start);
                  return (
                    <>
                      <small>
                        {next.source.release} · {cite(next, i, i + 1, "Both")}
                      </small>
                      <p>{next.text.slice(Math.max(0, i - 90), i + 120)}</p>
                    </>
                  );
                })()}
              </>
            )}
          </div>
        </div>
        {change && next && (
          <>
            {eligible.length ? (
              <>
                <label>
                  Find a replacement highlight
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => {
                      find(e.target.value);
                      pick("");
                    }}
                  />
                </label>
                <label>
                  Current highlights
                  <select value={selected} onChange={(e) => pick(e.target.value)}>
                    <option value="">Select a passage</option>
                    {eligible
                      .filter((l) =>
                        (l.quote + " " + l.note).toLowerCase().includes(query.toLowerCase()),
                      )
                      .map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.citation} · {l.quote.slice(0, 90)}
                        </option>
                      ))}
                  </select>
                </label>
                <button disabled={!choice} onClick={() => choice && change(choice.id)}>
                  Use selected citation
                </button>
              </>
            ) : (
              <p>
                Reconcile the highlight in Case room → Changes, or highlight a replacement in the
                current release.
              </p>
            )}
          </>
        )}
        {keep && !retained && <button onClick={keep}>Keep earlier citation</button>}
      </details>
    </section>
  );
}
