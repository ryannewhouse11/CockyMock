import { useEffect, useRef, useState } from "react";
import { api, type Page, type Source, type Mark } from "./api";

const tags = ["Helpful", "Damaging", "Bias", "Neutral", "Background"];
const title = (s: string) => s[0] + s.slice(1).toLowerCase();
function lines(page: Page, start: number, end: number) {
  const number = (at: number) =>
    page.source.firstLine + page.text.slice(0, at).split("\n").length - 1;
  const a = number(start),
    b = number(end - 1);
  return a === b ? "Line " + a : "Lines " + a + "–" + b;
}

export function Reader({ team, captain }: { team: string; captain: boolean }) {
  const base = "workspace/" + team + "/sources";
  const [sources, setSources] = useState<Source[]>([]);
  const [page, setPage] = useState<Page>();
  const [draft, setDraft] = useState<{ start: number; end: number }>();
  const [mine, setMine] = useState(true);
  const [shared, setShared] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [focus, setFocus] = useState<Mark>();
  const [query, setQuery] = useState("");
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
  async function load(id?: string) {
    setFocus(undefined);
    setDraft(undefined);
    if (id) setPage(await api<Page>(base + "/" + id));
  }
  async function list(id?: string) {
    const items = await api<Source[]>(base);
    setSources(items);
    await load(id ?? items[0]?.id);
  }
  useEffect(() => {
    void run(() => list());
  }, [base]);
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
    setDraft({ start, end });
    setFocus(undefined);
    setError("");
  }
  const path = base + "/" + page?.source.id;
  const shown =
    page?.highlights.filter((h) =>
      h.visibility === "TEAM" ? shared : h.visibility === "PRIVATE" ? mine : true,
    ) ?? [];
  const active = focus && shown.includes(focus) ? focus : draft;
  async function action(h: Mark, verb: string, body: object = {}) {
    if (
      verb === "submit" &&
      !window.confirm("Send a copy of the quote, tags and note to your captains for review?")
    )
      return;
    await run(async () => {
      await api(path + "/highlights/" + h.id + "/" + verb, body);
      await load(page?.source.id);
    });
  }
  function jump(h: Mark) {
    setFocus(h);
    setDraft(undefined);
    paper.current
      ?.querySelector('[data-offset="' + h.start + '"]')
      ?.scrollIntoView({ block: "center" });
  }
  let offset = 0;
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="bar tools">
        {sources.length > 0 && (
          <select
            aria-label="Witness and release"
            disabled={busy}
            value={page?.source.id ?? ""}
            onChange={(e) => {
              const id = e.target.value;
              setQuery("");
              void run(() => load(id));
            }}
          >
            {sources.map((s) => (
              <option value={s.id} key={s.id}>
                {s.title} · {s.release} · p. {s.page}
              </option>
            ))}
          </select>
        )}
        <label>
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />{" "}
          Personal
        </label>
        <label>
          <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} />{" "}
          Team
        </label>
      </div>
      {captain && (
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
                {Array.from(new Map(sources.map((s) => [s.document, s.title]))).map(([id, t]) => (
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
      )}
      {!page ? (
        <p>
          {busy
            ? "Opening sources…"
            : "No sources yet. A captain can add a numbered witness statement here."}
        </p>
      ) : (
        <div className="workspace" aria-busy={busy}>
          <article>
            <small>
              {page.source.release} · Packet page {page.source.page}
            </small>
            <h2>{page.source.title}</h2>
            <p>Select a passage to add a private highlight.</p>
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
                  <span key={start} className="line" data-number={page.source.firstLine + n}>
                    {points.slice(0, -1).map((p, i) => {
                      const h = shown.find((m) => m.start <= p && p < m.end);
                      const selected = active && active.start <= p && p < active.end;
                      return (
                        <span
                          key={p}
                          data-offset={p}
                          className={selected ? "selected" : h?.categories[0]}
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
            <button onClick={select}>Highlight selection</button>
          </article>
          <aside>
            {draft ? (
              <form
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
                    await api(path + "/highlights", {
                      ...draft,
                      categories,
                      perspective: data.get("side"),
                      note: data.get("note"),
                    });
                    setMine(true);
                    setQuery("");
                    await load(page.source.id);
                  });
                }}
              >
                <small>{lines(page, draft.start, draft.end)} · Private</small>
                <blockquote>{page.text.slice(draft.start, draft.end)}</blockquote>
                <fieldset>
                  <legend>Categories</legend>
                  {tags.map((t) => (
                    <label className="tag" key={t}>
                      <input name="category" type="checkbox" value={t.toUpperCase()} />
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
                  Highlights <small>{shown.length}</small>
                </h2>
                <label>
                  Find a quote, tag or note
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
                {shown
                  .filter((h) =>
                    [h.quote, h.note, h.perspective, ...h.categories]
                      .join(" ")
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  )
                  .map((h) => (
                    <section className="note" key={h.id}>
                      <small>
                        {title(h.visibility)} · {title(h.perspective)}
                      </small>
                      <button className="jump" onClick={() => jump(h)}>
                        {lines(page, h.start, h.end)} · {h.categories.map(title).join(", ")}
                      </button>
                      <blockquote>{h.quote}</blockquote>
                      {h.note && <p>{h.note}</p>}
                      {(h.visibility === "PRIVATE" || (captain && h.visibility === "TEAM")) && (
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
  );
}
