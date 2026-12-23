import {
  FileStack,
  BookMarked,
  Gavel,
  FolderOpen,
  NotebookTabs,
  FileSignature,
  MessagesSquare,
} from "lucide-react";
import { ArrowRight, Scale, Plus, Search, ChevronRight, History } from "lucide-react";
import type { Page } from "./api";
import { current, type Entry } from "./board";

export function Dashboard({
  pages,
  entries,
  captain,
  open,
  tab,
  upload,
  busy,
}: {
  pages: Page[];
  entries: Entry[];
  captain: boolean;
  open: (p: Page) => void;
  tab: (v: string) => void;
  upload: (series?: string) => void;
  busy: boolean;
}) {
  const latest = pages.filter((p) => current(p, pages));
  const highlights = latest
    .flatMap((p) => p.highlights)
    .filter((h) => ["TEAM", "PRIVATE"].includes(h.visibility));
  const pending = pages.filter((p) => p.highlights.some((h) => h.visibility === "PENDING"));
  const drafts = entries.filter((e) => ["DIRECT", "CROSS"].includes(e.kind));
  const questions = entries.filter(
    (e) => e.kind === "QUESTION" && !entries.some((x) => x.point === e.id),
  );
  const links = [
    {
      icon: NotebookTabs,
      title: "Witness overview",
      detail: highlights.length
        ? highlights.length + (highlights.length === 1 ? " saved highlight" : " saved highlights")
        : "Find testimony by witness or tag",
      dest: "Overview",
    },
    {
      icon: Scale,
      title: "Compare evidence",
      detail: "See what supports or challenges each point",
      dest: "Compare",
    },
    {
      icon: FileSignature,
      title: "Examinations",
      detail: drafts.length
        ? drafts.length + (drafts.length === 1 ? " private question" : " private questions")
        : "Write a direct or cross with citations",
      dest: "Exams",
    },
    {
      icon: MessagesSquare,
      title: "Captain questions",
      detail: questions.length
        ? questions.length + " awaiting a response"
        : "Discuss a case issue privately",
      dest: "Questions",
    },
  ];
  return (
    <div className="home">
      <div className="homegrid">
        <section className="library">
          <div className="sectionhead">
            <h2>
              <FolderOpen size={20} /> Case materials
            </h2>
            {captain && (
              <button className="primary" onClick={() => upload("PACKET")}>
                <Plus size={17} />
                Import a PDF
              </button>
            )}
            <button onClick={() => tab("Changes")}>
              <History size={17} />
              Changes
            </button>
          </div>
          {busy ? (
            <p role="status">Opening your case materials…</p>
          ) : (
            <>
              {(["PACKET", "MRE", "AMTA", "MANUAL"] as const).map((series, i) => {
                const docs = latest.filter((p) => p.source.series === series);
                if (!docs.length && series === "MANUAL") return null;
                const Icon = [FileStack, BookMarked, Gavel, FolderOpen][i];
                const title = [
                  "Case packet",
                  "Midlands Rules of Evidence",
                  "AMTA rulebook",
                  "Numbered sources",
                ][i];
                return (
                  <button
                    key={series}
                    className="rowlink"
                    onClick={() =>
                      docs.length ? open(docs[0]) : captain ? upload(series) : tab("Reader")
                    }
                  >
                    <span className="tile">
                      <Icon size={22} />
                    </span>
                    <span>
                      {title}
                      <small>
                        {docs.length
                          ? docs[0].source.release +
                            " · " +
                            docs.length +
                            (docs.length === 1 ? " section" : " sections")
                          : captain
                            ? "Add a searchable PDF"
                            : "Awaiting captain upload"}
                      </small>
                    </span>
                    {docs.length || !captain ? <ChevronRight /> : <Plus />}
                  </button>
                );
              })}
              {!pages.length && (
                <p className="hint">
                  {captain
                    ? "Start with the case packet. Check each section and its line numbers before sharing it with the team."
                    : "Your captain can publish the case packet here. You can start writing questions now."}
                </p>
              )}
              {latest.length > 0 && (
                <button
                  className="browse"
                  onClick={() => document.querySelector<HTMLDialogElement>("#finder")?.showModal()}
                >
                  <Search size={17} />
                  Search {latest.length} {latest.length === 1 ? "section" : "sections"}
                </button>
              )}
            </>
          )}
        </section>
        <section className="shortcuts">
          <h2>
            <Scale size={20} /> Trial preparation
          </h2>
          {links.map(({ icon: Icon, title, detail, dest }) => (
            <button className="rowlink" key={title} onClick={() => tab(dest)}>
              <span className="tile">
                <Icon size={21} />
              </span>
              <span>
                {title}
                <small>{detail}</small>
              </span>
              <ArrowRight size={18} />
            </button>
          ))}
        </section>
      </div>
      {pending.length > 0 && (
        <section className="library">
          <h2>{captain ? "Ready for review" : "Awaiting review"}</h2>
          {pending.map((p) => (
            <button key={p.source.id} className="rowlink" onClick={() => open(p)}>
              {p.source.title} · {p.source.release}
              <ArrowRight />
            </button>
          ))}
        </section>
      )}
    </div>
  );
}
