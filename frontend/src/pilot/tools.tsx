import { Printer, Layers, Trophy, Users, ChartNoAxesColumn } from "lucide-react";
import { CitationReview } from "./review";
import { useState, useEffect } from "react";
import { api, type Page, type Mark } from "./api";
import { type Entry, cite, current, path, compare } from "./board";
import { type WorkProps, form, options } from "./planning";
import { Writing } from "./writing";
import { Training } from "./training";
type Props = WorkProps & {
  oldDrafts: React.ReactNode;
  refreshSources: () => Promise<void>;
  pages: Page[];
  entries: Entry[];
  open: (p: Page, h: Mark) => void;
  format: string;
};
export type SourceLink = {
  id: string;
  label: string;
  quote: string;
  note: string;
  team: boolean;
  jump: () => void;
  page: Page;
  mark: Mark;
  latest: boolean;
  topics: { id: string; title: string; direction: string }[];
  citation: string;
};
export type Context = Props & {
  links: SourceLink[];
  name: (id: string) => string;
  root: string;
  run: (task: () => Promise<void>) => void;
};
export function Tools(props: Props) {
  const [error, fail] = useState(""),
    [busy, set] = useState(false);
  const { view, pages, plan, base } = props;
  const links = pages.flatMap((p) =>
    p.highlights
      .filter((h) => h.visibility === "TEAM" || h.visibility === "PRIVATE")
      .map((h) => ({
        page: p,
        mark: h,
        latest: current(p, pages),
        citation:
          (current(p, pages) ? "" : "Prior release · ") +
          p.source.title +
          " · " +
          p.source.release +
          " · " +
          cite(
            p,
            h.start,
            h.end,
            view === "Writing" && props.format === "Pages" ? "Both" : props.format,
          ),
        topics: props.entries
          .filter((e) => e.kind === "LINK" && e.mark === h.id)
          .flatMap((e) => {
            const point = props.entries.find((x) => x.id === e.point);
            return point
              ? [{ id: point.id, title: path(point, props.entries), direction: e.title }]
              : [];
          }),
        id: h.id,
        team: h.visibility === "TEAM",
        label:
          (current(p, pages)
            ? ""
            : "Prior release · " + (compare({ p, h }, pages)?.status || "Review") + " · ") +
          p.source.title +
          " · " +
          p.source.release +
          " · " +
          cite(p, h.start, h.end, props.format) +
          " · " +
          h.categories.join(", "),
        quote: h.quote,
        note: h.note,
        jump: () => props.open(p, h),
      })),
  );
  const ctx = {
    ...props,
    links,
    name: (id: string) => plan.roster.find((x) => x.id === id)?.name || "Former member",
    root: base.replace(/plan$/, view === "Strategy" ? "competition" : view.toLowerCase()),
    run: async (task: () => Promise<void>) => {
      if (busy) return;
      set(true);
      fail("");
      try {
        await task();
      } catch (e) {
        fail((e as Error).message);
      } finally {
        set(false);
      }
    },
  };
  return (
    <section className="flow studio" aria-busy={busy}>
      <div className="bar studioPrint">
        <h2 className="onlyPrint">{view}</h2>
        <button className="noPrint" onClick={() => window.print()}>
          <Printer size={16} /> Print
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {view === "Writing" ? (
        <Writing {...ctx} />
      ) : view === "Training" ? (
        <Training {...ctx} />
      ) : (
        <Hub {...ctx} />
      )}
    </section>
  );
}
type Row = { id: string; version: number; title: string };
type Strategy = Row & {
  content: Record<string, string>;
  side: string;
  kind: string;
  point: string;
  mark: string;
  official: boolean;
};
type Tournament = Row & {
  starts: string;
  ends: string;
  venue: string;
  logistics: string;
  checklist: Record<string, boolean>;
};
type Slot = { role: string; person: string; restriction: string };
type Lineup = Row & {
  label: string;
  side: string;
  tournament: string;
  alternative: boolean;
  slots: Slot[];
};
type Data = {
  strategy: Strategy[];
  tournaments: Tournament[];
  lineups: Lineup[];
  reflections: { person: string; tournament: string; body: string }[];
  ballots: {
    id: string;
    lineup: string;
    judge: string;
    ours: number;
    theirs: number;
    opponent: string;
    individual: (Slot & { score: number; feedback: string })[] | null;
  }[];
};
const sides = ["Plaintiff", "Defense"],
  kinds = ["Theory", "Theme", "Argument", "Timeline", "Exhibit"];
function Hub({ view, pages, links, entries, captain, plan, name, root, run }: Context) {
  const [data, set] = useState<Data>(),
    [s, edit] = useState<Strategy>(),
    [kind, choose] = useState(kinds[0]),
    [filter, filterBy] = useState(""),
    [t, event] = useState<Tournament>(),
    [l, line] = useState<Lineup>(),
    [size, count] = useState(3);
  async function load() {
    set(await api(root));
  }
  useEffect(() => {
    run(load);
  }, [root]);
  if (!data) return <p>Loading team records…</p>;
  function save(path: string, value: object, el?: HTMLFormElement) {
    run(async () => {
      await api(root + "/" + path, value);
      el?.reset();
      edit(undefined);
      event(undefined);
      line(undefined);
      count(3);
      await load();
    });
  }
  const staff = captain || plan.executive;
  if (view === "Strategy")
    return (
      <>
        {captain && (
          <details className="panel noPrint" key={s?.id} open={!!s}>
            <summary>
              <Layers size={17} />
              {s ? "Edit strategy" : "Add strategy"}
            </summary>
            <form
              className="pairedForm"
              onSubmit={(e) => {
                const f = form(e);
                save(
                  "strategy",
                  {
                    id: s?.id,
                    version: s?.version || 0,
                    kind,
                    title: f.title,
                    side: f.side,
                    point: f.point || null,
                    mark: f.mark || null,
                    official: !!f.official,
                    content: Object.fromEntries(
                      Object.entries(f)
                        .filter(([k]) => k.startsWith("_"))
                        .map(([k, v]) => [k.slice(1), v]),
                    ),
                  },
                  e.currentTarget,
                );
              }}
            >
              <label>
                Type
                <select value={kind} onChange={(e) => choose(e.target.value)}>
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Side
                <select name="side" defaultValue={s?.side}>
                  {sides.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <label>
                Title
                <input name="title" required defaultValue={s?.title} />
              </label>
              {kind === "Theory" && (
                <label>
                  <input type="checkbox" name="official" defaultChecked={s?.official} /> Set as
                  official theory for this side
                </label>
              )}
              {kind === "Timeline" && (
                <>
                  <label>
                    When
                    <input name="_when" required defaultValue={s?.content.when} />
                  </label>
                  <label>
                    Certainty
                    <select name="_certainty" defaultValue={s?.content.certainty}>
                      <option>Confirmed</option>
                      <option>Disputed</option>
                      <option>Inferred</option>
                    </select>
                  </label>
                </>
              )}
              {(kind === "Exhibit"
                ? [
                    "foundation",
                    "purpose",
                    "admissibility",
                    "rules",
                    "authorities",
                    "attorney",
                    "witness",
                    "objections",
                    "response",
                  ]
                : ["summary", "supports", "challenges"]
              ).map((k) => (
                <label key={k}>
                  {k[0].toUpperCase() + k.slice(1)}
                  <textarea name={"_" + k} defaultValue={s?.content[k]} />
                </label>
              ))}
              <label>
                Complaint or theory point
                <select name="point" defaultValue={s?.point || ""}>
                  <option value="">None</option>
                  {entries
                    .filter((x) => ["THEORY", "COMPLAINT"].includes(x.kind))
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Team evidence
                <select name="mark" required={kind === "Timeline"} defaultValue={s?.mark || ""}>
                  <option value="">None</option>
                  {links
                    .filter((x) => x.team)
                    .map((x) => (
                      <option value={x.id} key={x.id}>
                        {x.label} · {x.quote.slice(0, 80)}
                      </option>
                    ))}
                </select>
              </label>
              <button className="primary">Save strategy</button>
              {s && (
                <button type="button" onClick={() => edit(undefined)}>
                  Cancel
                </button>
              )}
            </form>
          </details>
        )}
        <div className="tabs noPrint">
          {["", ...kinds].map((k) => (
            <button key={k} aria-pressed={filter === k} onClick={() => filterBy(k)}>
              {k || "All"}
            </button>
          ))}
        </div>
        {!data.strategy.length && <p>Team theories, exhibits and events will appear here.</p>}
        {data.strategy
          .filter((x) => !filter || x.kind === filter)
          .sort((a, b) =>
            filter === "Timeline"
              ? a.content.when.localeCompare(b.content.when, undefined, { numeric: true })
              : 0,
          )
          .map((x) => {
            const ref = links.find((a) => a.id === x.mark);
            const revise = (mark: string, keep: boolean) =>
              save("strategy", {
                id: x.id,
                version: x.version,
                side: x.side,
                kind: x.kind,
                title: x.title,
                point: x.point,
                official: x.official,
                mark,
                content: { ...x.content, retained: keep ? mark : "" },
              });
            return (
              <article className="strategyItem" key={x.id}>
                <small>
                  {x.side} · {x.official ? "Official " : ""}
                  {x.kind} · {entries.find((a) => a.id === x.point)?.title}
                </small>
                <h3>{x.title}</h3>
                {Object.entries(x.content)
                  .filter(([k, v]) => v && !["supports", "challenges", "retained"].includes(k))
                  .map(([k, v]) => (
                    <p key={k}>
                      <strong>{k}</strong> {v}
                    </p>
                  ))}
                {(x.content.supports || x.content.challenges) && (
                  <div className="pair">
                    <p>
                      <b>Supports</b>
                      <br />
                      {x.content.supports}
                    </p>
                    <p>
                      <b>Challenges</b>
                      <br />
                      {x.content.challenges}
                    </p>
                  </div>
                )}
                {ref && (
                  <blockquote>
                    {!ref.latest && (
                      <CitationReview
                        source={ref}
                        retained={x.content.retained === ref.id}
                        change={captain ? (id) => revise(id, false) : undefined}
                        keep={captain ? () => revise(ref.id, true) : undefined}
                        pages={pages}
                        links={links.filter((l) => l.team)}
                      />
                    )}
                    {ref.quote}
                    <br />
                    <button onClick={ref.jump}>{ref.label}</button>
                  </blockquote>
                )}
                {captain && (
                  <button
                    className="noPrint"
                    onClick={() => {
                      edit(x);
                      choose(x.kind);
                      window.scrollTo(0, 0);
                    }}
                  >
                    Edit
                  </button>
                )}
              </article>
            );
          })}
      </>
    );
  return (
    <>
      {staff && (
        <details className="panel noPrint" key={t?.id} open={!!t}>
          <summary>
            <Trophy size={17} />
            {t ? "Edit tournament" : "Add tournament"}
          </summary>
          <form
            className="pairedForm"
            onSubmit={(e) => {
              const f = form(e);
              save(
                "tournament",
                {
                  ...f,
                  id: t?.id,
                  version: t?.version || 0,
                  checklist: Object.fromEntries(
                    f.checklist
                      .split("\n")
                      .map((k) => k.trim())
                      .filter(Boolean)
                      .map((k) => [k, t?.checklist[k] || false]),
                  ),
                },
                e.currentTarget,
              );
            }}
          >
            <label>
              Tournament
              <input required name="title" defaultValue={t?.title} />
            </label>
            <label>
              Venue
              <input required name="venue" defaultValue={t?.venue} />
            </label>
            <label>
              Start
              <input required type="date" name="starts" defaultValue={t?.starts} />
            </label>
            <label>
              End
              <input required type="date" name="ends" defaultValue={t?.ends} />
            </label>
            <label>
              Travel and logistics
              <textarea name="logistics" defaultValue={t?.logistics} />
            </label>
            <label>
              Checklist, one item per line
              <textarea
                name="checklist"
                defaultValue={Object.keys(t?.checklist || {}).join("\n")}
              />
            </label>
            <button>Save tournament</button>
          </form>
        </details>
      )}
      {captain && (
        <details className="panel noPrint" key={l?.id || "newLine"} open={!!l}>
          <summary>
            <Users size={17} />
            {l ? "Edit lineup" : "Build lineup"}
          </summary>
          <form
            onSubmit={(e) => {
              const f = form(e);
              save(
                "lineup",
                {
                  id: l?.id,
                  version: l?.version || 0,
                  label: f.label,
                  tournament: f.tournament || null,
                  side: f.side,
                  alternative: !!f.alternative,
                  slots: Array.from({ length: size }, (_, i) => ({
                    role: f["role" + i],
                    person: f["person" + i] || null,
                    restriction: f["restriction" + i],
                  })).filter((x) => x.role),
                },
                e.currentTarget,
              );
            }}
          >
            <label>
              Round or scenario
              <input required name="label" defaultValue={l?.label} />
            </label>
            <label>
              Tournament
              <select name="tournament" defaultValue={l?.tournament || ""}>
                <option value="">Hypothetical</option>
                {data.tournaments.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Side
              <select name="side" defaultValue={l?.side}>
                {sides.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              <input type="checkbox" name="alternative" defaultChecked={l?.alternative} /> Backup
              lineup
            </label>
            {Array.from({ length: size }, (_, i) => (
              <div className="bar" key={i}>
                <label>
                  Role
                  <input required={!i} name={"role" + i} defaultValue={l?.slots[i]?.role} />
                </label>
                <label>
                  Member
                  <select name={"person" + i} defaultValue={l?.slots[i]?.person || ""}>
                    <option value="">Open</option>
                    {options(plan)}
                  </select>
                </label>
                <label>
                  Restrictions
                  <input name={"restriction" + i} defaultValue={l?.slots[i]?.restriction} />
                </label>
              </div>
            ))}
            <button type="button" onClick={() => count(size + 1)}>
              Add role
            </button>
            <button>Save lineup</button>
          </form>
        </details>
      )}
      {data.ballots.length > 0 && (
        <details className="panel">
          <summary>
            <ChartNoAxesColumn size={17} />
            Results by tournament
          </summary>
          {data.tournaments.map((t) => {
            const rows = data.ballots.filter((b) =>
              data.lineups.some((l) => l.tournament === t.id && l.id === b.lineup),
            );
            if (!rows.length) return null;
            const wins = rows.filter((b) => b.ours > b.theirs).length,
              draws = rows.filter((b) => b.ours === b.theirs).length;
            return (
              <article key={t.id}>
                <h3>{t.title}</h3>
                {wins} wins · {rows.length - wins - draws} losses · {draws} ties ·{" "}
                {rows.reduce((sum, b) => sum + b.ours - b.theirs, 0)} point differential
                {staff &&
                  plan.roster.map((m) => {
                    const scores = rows
                      .flatMap((b) => b.individual || [])
                      .filter((s) => s.person === m.id);
                    return scores.length ? (
                      <p key={m.id}>
                        {m.name} ·{" "}
                        {(scores.reduce((sum, s) => sum + s.score, 0) / scores.length).toFixed(1)}{" "}
                        average across {scores.length} scores
                      </p>
                    ) : null;
                  })}
              </article>
            );
          })}
        </details>
      )}
      {!data.tournaments.length && <p>No tournaments scheduled.</p>}
      {[...data.tournaments, null].map((x) => (
        <section className="flow" key={x?.id || "hyp"}>
          {x ? (
            <article>
              <h3>{x.title}</h3>
              {x.starts} – {x.ends} · {x.venue}
              <p>{x.logistics}</p>
              {Object.entries(x.checklist).map(([k, v]) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={v}
                    disabled={!staff}
                    onChange={() =>
                      save("tournament", { ...x, checklist: { ...x.checklist, [k]: !v } })
                    }
                  />
                  {k}
                </label>
              ))}
              {staff && (
                <button
                  className="noPrint"
                  onClick={() => {
                    event(x);
                    window.scrollTo(0, 0);
                  }}
                >
                  Edit tournament
                </button>
              )}
              {new Date().toLocaleDateString("sv-SE", { timeZone: "America/New_York" }) >
                x.ends && (
                <form className="noPrint" onSubmit={(e) => save("reflection/" + x.id, form(e))}>
                  <label>
                    Post-tournament reflection for captains
                    <textarea
                      name="body"
                      required
                      defaultValue={
                        data.reflections.find((r) => r.tournament === x.id && r.person === plan.me)
                          ?.body
                      }
                    />
                  </label>
                  <button>Save reflection</button>
                </form>
              )}
              {data.reflections
                .filter((r) => r.tournament === x.id)
                .map((r) => (
                  <p key={r.person}>
                    {name(r.person)} · {r.body}
                  </p>
                ))}
            </article>
          ) : null}
          {data.lineups
            .filter((a) => a.tournament === (x?.id || null))
            .map((a) => {
              const ballots = data.ballots.filter((b) => b.lineup === a.id);
              return (
                <article key={a.id}>
                  <h3>
                    {a.label} · {a.side} {a.alternative ? "· Backup" : ""}{" "}
                    {!x ? "· Hypothetical" : ""}
                  </h3>
                  {a.slots.map((z, i) => (
                    <p key={i}>
                      <b>{z.role}</b> · {z.person ? name(z.person) : "Unfilled"} {z.restriction}{" "}
                      {z.person &&
                        a.slots.some((other, j) => j !== i && other.person === z.person) &&
                        "· Check overlapping roles"}
                    </p>
                  ))}
                  {captain && !ballots.length && (
                    <button
                      className="noPrint"
                      onClick={() => {
                        line(a);
                        count(a.slots.length);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Edit lineup
                    </button>
                  )}
                  {ballots.map((b) => (
                    <div key={b.id}>
                      <h4>
                        vs. {b.opponent} · {b.ours} – {b.theirs}
                      </h4>
                      {b.judge}
                      {b.individual?.map((z, i) => (
                        <p key={i}>
                          {name(z.person)} · {z.role} · {z.score} {z.feedback}
                        </p>
                      ))}
                    </div>
                  ))}
                  {staff && x && (
                    <details className="noPrint">
                      <summary>Record ballot</summary>
                      <form
                        onSubmit={(e) => {
                          const f = form(e);
                          save(
                            "ballot",
                            {
                              lineup: a.id,
                              judge: f.judge,
                              opponent: f.opponent,
                              ours: +f.ours,
                              theirs: +f.theirs,
                              individual: a.slots.flatMap((z, i) =>
                                z.person && f["score" + i]
                                  ? [
                                      {
                                        role: z.role,
                                        person: z.person,
                                        score: +f["score" + i],
                                        feedback: f["feedback" + i],
                                      },
                                    ]
                                  : [],
                              ),
                            },
                            e.currentTarget,
                          );
                        }}
                      >
                        <label>
                          Judge
                          <input name="judge" required />
                        </label>
                        <label>
                          Opponent
                          <input name="opponent" required />
                        </label>
                        {["ours", "theirs"].map((k) => (
                          <label key={k}>
                            Points · {k}
                            <input name={k} type="number" min="0" required />
                          </label>
                        ))}
                        {a.slots.map(
                          (z, i) =>
                            z.person && (
                              <div className="pair" key={i}>
                                <label>
                                  {name(z.person)} · {z.role}
                                  <input type="number" min="0" name={"score" + i} />
                                </label>
                                <label>
                                  Feedback
                                  <textarea name={"feedback" + i} />
                                </label>
                              </div>
                            ),
                        )}
                        <button>Save ballot</button>
                      </form>
                    </details>
                  )}
                </article>
              );
            })}
        </section>
      ))}
    </>
  );
}
