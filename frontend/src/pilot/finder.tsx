import { useRef, useState } from "react";
import { ArrowRight, Search, X, FileText } from "lucide-react";
import type { Page } from "./api";
import { current } from "./board";

const destinations = [
  "Reader",
  "Overview",
  "Compare",
  "Complaint",
  "Theories",
  "Changes",
  "Writing",
  "Exams",
  "Training",
  "Strategy",
  "Competition",
  "Schedule",
  "Availability",
  "Attendance",
  "Assignments",
  "Questions",
  "Team",
];
export function Finder({
  pages,
  open,
  tab,
}: {
  pages: Page[];
  open: (p: Page, h?: undefined, at?: number) => void;
  tab: (t: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, set] = useState("");
  const q = query.toLowerCase().trim();
  const actions = destinations.filter((t) =>
    q ? t.toLowerCase().includes(q) : ["Writing", "Compare", "Schedule", "Assignments"].includes(t),
  );
  const results = pages
    .filter((p) => current(p, pages))
    .map((p) => ({ p, at: q ? p.text.toLowerCase().indexOf(q) : -1 }))
    .filter(
      ({ p, at }) =>
        at >= 0 ||
        [p.source.title, p.source.series, p.source.release].join(" ").toLowerCase().includes(q),
    );
  return (
    <dialog
      ref={dialog}
      id="finder"
      aria-label="Search workspace"
      onClose={() => set("")}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close();
      }}
    >
      <div className="searchBar">
        <Search size={20} />
        <input
          type="search"
          autoFocus
          aria-label="Search pages and testimony"
          placeholder="Find a page, witness or phrase"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter")
              dialog.current?.querySelector<HTMLButtonElement>("nav button")?.click();
          }}
        />
        <button aria-label="Close search" onClick={() => dialog.current?.close()}>
          <X size={20} />
        </button>
      </div>
      <nav aria-label="Search results">
        {actions.length > 0 && <small>Go to</small>}
        {actions.map((t) => (
          <button
            key={t}
            onClick={() => {
              dialog.current?.close();
              tab(t);
            }}
          >
            {t}
            <ArrowRight size={16} />
          </button>
        ))}
        <small aria-live="polite">{results.length} current sections</small>
        {results.map(({ p, at }) => (
          <button
            key={p.source.id}
            onClick={() => {
              dialog.current?.close();
              open(p, undefined, at < 0 ? undefined : at);
            }}
          >
            <FileText size={18} />
            <span>
              {p.source.title}
              <small>
                {p.source.release} · p. {p.source.page}
              </small>
              {at >= 0 && (
                <span className="snippet">
                  {p.text.slice(Math.max(0, at - 35), at)}
                  <mark>{p.text.slice(at, at + q.length)}</mark>
                  {p.text.slice(at + q.length, at + q.length + 50)}
                </span>
              )}
            </span>
          </button>
        ))}
        {!actions.length && !results.length && (
          <p>No matches. Try a shorter phrase or a last name.</p>
        )}
      </nav>
    </dialog>
  );
}
