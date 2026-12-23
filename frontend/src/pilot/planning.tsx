import { Glyph } from "./navigation";
import {
  CircleCheck,
  CalendarPlus,
  ArrowUpRight,
  Bell,
  UserRound,
  History,
  MapPin,
  Users,
  CalendarClock,
  ListPlus,
  Video,
} from "lucide-react";
import { useState, useEffect, type FormEvent, type ReactNode } from "react";
import { api } from "./api";
import photo from "../../public/assets/cockymock-team.jpg";
import {
  ArrowRight,
  PenLine,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  RefreshCw,
} from "lucide-react";
import "./team.css";

type Person = {
  id: string;
  name: string;
  role: string;
  photo: boolean;
  major: string;
  pronouns: string;
  graduation_year: number;
  email: string;
  phone: string;
  bio: string;
  linkedin: string;
};
type EventItem = {
  id: string;
  title: string;
  category: string;
  starts: string;
  ends: string;
  venue: string;
  zoom: string;
  agenda: string;
  cancelled: boolean;
};
type ResponseRow = {
  event: string;
  person: string;
  rsvp: string;
  attendance: string;
  reason: string;
  remote: boolean;
};
type WindowRow = {
  id: string;
  person: string;
  day: number;
  specific: string;
  begins: string;
  ends: string;
  available: boolean;
};
type Task = {
  id: string;
  person: string;
  title: string;
  instructions: string;
  minutes: number;
  due: string;
  extension: string;
  requested: string;
  reason: string;
  stage: string;
  version: number;
  draft: string;
  submitted_text: string;
  submitted: string;
  approved_text: string;
  approved_at: string;
  late: boolean;
  feedback: string;
  dependency: string;
  event: string;
  reviewers: string[];
  removed: string;
};
export type Plan = {
  me: string;
  executive: boolean;
  roster: Person[];
  preferences: { reminders: boolean; quiet_from: number; quiet_to: number }[];
  events: EventItem[];
  responses: ResponseRow[];
  windows: WindowRow[];
  work: Task[];
  notices: { subject: string; due: string }[];
  term: { starts_at: string; ends_at: string }[];
};
export const date = (s: string) =>
  new Date(s).toLocaleString("en-US", {
    timeZone: "America/New_York",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const options = (plan: Plan) =>
  plan.roster.map((r) => (
    <option key={r.id} value={r.id}>
      {r.name.trim() || "Pending profile"}
    </option>
  ));
export function form(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
}
export type Post = (
  endpoint: string,
  body: object,
  after?: (result: unknown) => void,
) => Promise<void>;
export type WorkProps = {
  plan: Plan;
  base: string;
  post: Post;
  captain: boolean;
  tab: (v: string) => void;
  view: string;
};
export function useTeam(team: string) {
  const [plan, set] = useState<Plan>(),
    [error, fail] = useState(""),
    [pending, wait] = useState(false),
    [message, tell] = useState("");
  const base = "workspace/" + team + "/plan";
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => tell(""), 3500);
    return () => clearTimeout(timer);
  }, [message, plan]);
  async function run(task: () => Promise<void>) {
    if (pending) return;
    wait(true);
    fail("");
    tell("");
    try {
      await task();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const load = async () => set(await api<Plan>(base));
  useEffect(() => {
    void run(load);
  }, [team]);
  const post: Post = async (path, body, after) =>
    run(async () => {
      const result = await api(base + path, body);
      await load();
      after?.(result);
      tell("Saved");
    });
  return {
    base,
    plan,
    post,
    notice: (
      <>
        {error && <p role="alert">{error}</p>}
        {pending && (
          <span role="status" className="feedback">
            Updating…
          </span>
        )}
        {message && (
          <button className="feedback" onClick={() => tell("")}>
            {message} ×
          </button>
        )}
      </>
    ),
    reload: (
      <button aria-label="Refresh workspace" onClick={() => void run(load)}>
        <RefreshCw size={16} />
      </button>
    ),
  };
}
const active = (p: Plan) => p.events.filter((e) => !e.cancelled && Date.parse(e.ends) > Date.now());
const mine = (p: Plan) =>
  p.work.filter((w) => !w.removed && w.person === p.me && w.stage !== "Completed");
export function Today({ plan: p, tab }: WorkProps) {
  const upcoming = active(p).sort((a, b) => Date.parse(a.starts) - Date.parse(b.starts));
  const next = upcoming[0];
  const other =
    upcoming.slice(1).find((e) => ["Tournament", "Scrimmage"].includes(e.category)) || upcoming[1];
  const tasks = mine(p).sort(
    (a, b) => Date.parse(a.extension || a.due) - Date.parse(b.extension || b.due),
  );
  const jump = (view: string, id: string) => {
    tab(view);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" }));
  };
  const fmt = (s: string, opts: Intl.DateTimeFormatOptions) =>
    new Date(s).toLocaleString("en-US", { timeZone: "America/New_York", ...opts });
  return (
    <>
      <section className="feature">
        <img src={photo} alt="" />
        <div>
          <span className="eyebrow light">
            {next
              ? Date.parse(next.starts) <= Date.now()
                ? "In progress"
                : "Next " + next.category.toLowerCase()
              : "UofSC Mock Trial"}
          </span>
          <h1>{next?.title || "Trial preparation"}</h1>
          <p>
            {next ? (
              <>
                {date(next.starts)} ET{next.venue && " · " + next.venue}
                {!next.venue && next.zoom && " · Virtual"}
              </>
            ) : (
              "Read the case, compare testimony and prepare your examinations."
            )}
          </p>
          <button onClick={() => (next ? jump("Schedule", "event-" + next.id) : tab("Reader"))}>
            {next ? "View event" : "Open case room"} <ArrowRight size={18} />
          </button>
        </div>
      </section>
      <div className="launch">
        <section className="dueList library">
          <div className="sectionhead">
            <h2>
              <CircleCheck size={20} /> My assignments
            </h2>
            <button onClick={() => tab("Assignments")}>
              View all <ArrowRight size={16} />
            </button>
          </div>
          {tasks.slice(0, 3).map((t) => (
            <button
              className="rowlink"
              key={t.id}
              onClick={() => jump("Assignments", "task-" + t.id + t.person)}
            >
              <span className="tile">
                <ClipboardCheck size={19} />
              </span>
              <span>
                {t.title}
                <small>{t.stage}</small>
              </span>
              <small>{date(t.extension || t.due)} ET</small>
              <ChevronRight size={16} />
            </button>
          ))}
          {!tasks.length && (
            <div className="clearDay">
              <span className="tile">
                <ClipboardCheck />
              </span>
              <div>
                <strong>No open assignments</strong>
                <small>New work from your captains will appear here.</small>
              </div>
            </div>
          )}
        </section>
        <section className="spotlight">
          <span className="eyebrow">
            {other ? <CalendarDays size={19} /> : <PenLine size={19} />}
            {other ? "Coming up" : "Writing desk"}
          </span>
          <div>
            {other && (
              <span className="calendarLeaf">
                <small>{fmt(other.starts, { month: "short" })}</small>
                {fmt(other.starts, { day: "numeric" })}
              </span>
            )}
            <div>
              <h2>{other?.title || "Examinations"}</h2>
              <p>
                {other
                  ? [other.category, other.venue].filter(Boolean).join(" · ")
                  : "Draft a direct or cross with your evidence alongside."}
              </p>
            </div>
          </div>
          <button onClick={() => (other ? jump("Schedule", "event-" + other.id) : tab("Writing"))}>
            {other ? "View schedule" : "Start writing"} <ArrowRight size={17} />
          </button>
        </section>
      </div>
    </>
  );
}
function Schedule({ plan: p, captain, post, base }: WorkProps) {
  const [past, show] = useState(false),
    [url, link] = useState(""),
    [search, find] = useState("");
  const list = p.events.filter(
    (e) =>
      e.title.toLowerCase().includes(search.toLowerCase()) &&
      (past
        ? e.cancelled || Date.parse(e.ends) <= Date.now()
        : !e.cancelled && Date.parse(e.ends) > Date.now()),
  );
  if (past) list.reverse();
  return (
    <>
      <div className="bar">
        <button aria-pressed={!past} onClick={() => show(false)}>
          Upcoming
        </button>
        <button aria-pressed={past} onClick={() => show(true)}>
          Past & cancelled
        </button>
        <input
          aria-label="Find an event"
          placeholder="Find an event"
          type="search"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
      </div>
      <small>All times are Eastern. Weekly events follow daylight saving time.</small>
      {captain && (
        <details className="panel">
          <summary>
            <CalendarPlus size={17} />
            Schedule an event
          </summary>
          <form
            onSubmit={(e) => {
              const d = form(e),
                node = e.currentTarget;
              void post("/event", { ...d, weeks: +d.weeks }, () => {
                node.reset();
                node.closest("details")!.open = false;
              });
            }}
          >
            <div className="pair">
              <label>
                Title
                <input required name="title" maxLength={140} />
              </label>
              <label>
                Type
                <select name="category">
                  {["Practice", "Meeting", "Scrimmage", "Tournament", "Round"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                Starts
                <input required name="start" type="datetime-local" />
              </label>
              <label>
                Ends
                <input required name="end" type="datetime-local" />
              </label>
              <label>
                Building and room
                <input name="venue" />
              </label>
              <label>
                Private Zoom link for virtual practice
                <input type="url" name="zoom" placeholder="https://…zoom.us/j/…" />
              </label>
            </div>
            <label>
              Weekly occurrences
              <input required name="weeks" type="number" defaultValue="1" min="1" max="32" />
            </label>
            <label>
              Agenda
              <textarea name="agenda" />
            </label>
            <button className="primary">Save event</button>
          </form>
        </details>
      )}
      {!list.length && <p className="hint">No events in this view.</p>}
      {list.map((e) => {
        const response = p.responses.find((x) => x.event === e.id && x.person === p.me);
        return (
          <article className="eventCard" id={"event-" + e.id} key={e.id}>
            <div className="dateTile">
              <small>
                {new Date(e.starts).toLocaleString("en-US", {
                  timeZone: "America/New_York",
                  month: "short",
                })}
              </small>
              {new Date(e.starts).toLocaleString("en-US", {
                timeZone: "America/New_York",
                day: "numeric",
              })}
            </div>
            <small>
              {e.category} · {date(e.starts)} – {date(e.ends)} ET
            </small>
            <h2>
              {e.title}
              {e.cancelled ? " · Cancelled" : ""}
            </h2>
            {e.venue && (
              <p>
                <MapPin size={15} /> {e.venue}
              </p>
            )}
            {e.zoom && !e.cancelled && (
              <a className="join" target="_blank" rel="noreferrer" href={e.zoom}>
                <Video size={17} /> Join Zoom practice <ArrowUpRight size={16} />
              </a>
            )}
            <p className="prose">{e.agenda}</p>
            {!e.cancelled && (
              <>
                <small>
                  My response · {response?.rsvp || "No reply"} ·{" "}
                  {response?.attendance || "Attendance pending"}
                </small>
                {!past && (
                  <details>
                    <summary>
                      <CircleCheck size={17} />
                      RSVP or request an absence
                    </summary>
                    <form onSubmit={(ev) => void post("/attendance", { ...form(ev), event: e.id })}>
                      <label>
                        Response
                        <select name="status" defaultValue={response?.rsvp}>
                          {["Going", "Maybe", "Unable", "Excuse requested"].map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Private note for leadership
                        <textarea name="reason" defaultValue={response?.reason} />
                      </label>
                      <button>Update RSVP</button>
                    </form>
                  </details>
                )}
                {captain && (
                  <details>
                    <summary>
                      <Users size={17} />
                      Take attendance
                    </summary>
                    {p.roster.map((r) => {
                      const a = p.responses.find((x) => x.event === e.id && x.person === r.id);
                      return (
                        <form
                          key={r.id}
                          className="attendance"
                          onSubmit={(ev) => {
                            const d = form(ev);
                            void post("/attendance", {
                              event: e.id,
                              person: r.id,
                              status: d.status,
                              remote: !!d.remote,
                            });
                          }}
                        >
                          <div>
                            <strong>{r.name}</strong>
                            <small>
                              {a?.rsvp || "No reply"} · {a?.reason}
                            </small>
                          </div>
                          <select
                            aria-label={"Attendance for " + r.name}
                            name="status"
                            required
                            defaultValue={a?.attendance || ""}
                          >
                            <option value="">Choose</option>
                            {["Present", "Late", "Absent", "Excused"].map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                          <label>
                            <input
                              type="checkbox"
                              name="remote"
                              defaultChecked={a?.remote ?? !!e.zoom}
                            />{" "}
                            Virtual
                          </label>
                          <button>Record</button>
                        </form>
                      );
                    })}
                    {!past && (
                      <button
                        onClick={() => {
                          if (confirm("Cancel this occurrence for the team?"))
                            void post("/cancel/" + e.id, {});
                        }}
                      >
                        Cancel occurrence
                      </button>
                    )}
                  </details>
                )}
              </>
            )}
          </article>
        );
      })}
      <details className="panel">
        <summary>
          <CalendarClock size={17} />
          Subscribe in Google Calendar
        </summary>
        <p>
          Use Google Calendar’s “From URL” option. The private feed includes dates and event types
          only. Generating another URL revokes the previous one.
        </p>
        <div className="bar">
          <button
            onClick={() => void post("/calendar/true", {}, (r) => link((r as { url: string }).url))}
          >
            Generate private URL
          </button>
          <button onClick={() => void post("/calendar/false", {}, () => link(""))}>
            Revoke URL
          </button>
        </div>
        {url && (
          <label>
            Subscription URL
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
        )}
      </details>
    </>
  );
}
function Availability({ plan: p, post }: WorkProps) {
  const [dateFilter, filter] = useState("");
  const day = new Date(dateFilter + "T12:00:00").getDay() || 7;
  return (
    <>
      <article>
        <h2>My availability</h2>
        <form
          onSubmit={(e) => {
            const d = form(e);
            void post("/availability", {
              ...d,
              specific: d.specific || null,
              day: +d.day,
              available: d.available === "yes",
            });
          }}
        >
          <div className="pair">
            <label>
              Weekly day
              <select name="day">
                {days.map((d, i) => (
                  <option value={i + 1} key={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Override on this date only
              <input type="date" name="specific" />
            </label>
            <label>
              From
              <input name="begins" type="time" required />
            </label>
            <label>
              Until
              <input name="ends" type="time" required />
            </label>
          </div>
          <label>
            Status
            <select name="available">
              <option value="yes">Available</option>
              <option value="no">Unavailable</option>
            </select>
          </label>
          <button>Add time window</button>
        </form>
      </article>
      <article>
        <h2>Availability by date</h2>
        <label>
          Filter date
          <input type="date" value={dateFilter} onChange={(e) => filter(e.target.value)} />
        </label>
        {p.roster.map((r) => {
          const rows = p.windows.filter((w) => w.person === r.id),
            override = rows.some((w) => w.specific === dateFilter);
          const visible = rows.filter(
            (w) =>
              !dateFilter || (override ? w.specific === dateFilter : !w.specific && w.day === day),
          );
          return visible.length ? (
            <div key={r.id}>
              <strong>{r.name}</strong>
              {visible.map((w) => (
                <div className="bar" key={w.id}>
                  {w.specific || days[w.day - 1]} · {w.begins.slice(0, 5)}–{w.ends.slice(0, 5)} ET ·{" "}
                  {w.available ? "Available" : "Unavailable"}{" "}
                  {r.id === p.me && (
                    <button onClick={() => void post("/availability/" + w.id + "/remove", {})}>
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null;
        })}
      </article>
    </>
  );
}
export function Report({ plan: p }: WorkProps) {
  const [threshold, set] = useState(80);
  return (
    <article>
      <h2>Attendance report</h2>
      <label>
        Flag attendance below (%)
        <input
          type="number"
          min={0}
          max={100}
          value={threshold}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      {p.roster
        .filter((r) => r.id === p.me || p.responses.some((a) => a.person === r.id))
        .map((r) => {
          const rows = p.responses.filter(
            (a) =>
              a.person === r.id &&
              a.attendance &&
              p.events.find((e) => e.id === a.event && !e.cancelled),
          );
          const count = (s: string) => rows.filter((a) => a.attendance === s).length;
          const total = rows.length - count("Excused"),
            rate = total ? Math.round(((count("Present") + count("Late")) / total) * 100) : null;
          return (
            <section key={r.id}>
              <strong>
                {r.name} · {rate === null ? "No counted sessions" : rate + "%"}{" "}
                {rate !== null && rate < threshold ? " · Review" : ""}
              </strong>
              <p>
                {["Present", "Late", "Absent", "Excused"]
                  .map((s) => count(s) + " " + s.toLowerCase())
                  .join(" · ")}{" "}
                ·{" "}
                {rows.filter((a) => a.remote && ["Present", "Late"].includes(a.attendance)).length}{" "}
                virtual
              </p>
            </section>
          );
        })}
    </article>
  );
}
function Assignments({ plan: p, base, captain, post }: WorkProps) {
  const staff = captain || p.executive;
  const [filter, pick] = useState(staff ? "All" : "Mine"),
    [history, set] = useState<Record<string, { operation: string; at: string; snapshot: Task }[]>>(
      {},
    ),
    [template, copy] = useState<Task>();
  const unique = [...new Map(p.work.filter((w) => !w.removed).map((w) => [w.id, w])).values()];
  const rows = p.work.filter((w) =>
    filter === "Archived"
      ? w.removed
      : !w.removed &&
        (filter === "All" ||
          (filter === "Mine"
            ? w.person === p.me
            : ["Submitted", "Resubmitted", "In review"].includes(w.stage) || w.requested)),
  );
  return (
    <>
      <div className="bar">
        {["Mine", "All", "Review", ...(staff ? ["Archived"] : [])].map((t) => (
          <button key={t} aria-pressed={filter === t} onClick={() => pick(t)}>
            {t}
          </button>
        ))}
      </div>
      {staff && (
        <details className="panel">
          <summary>
            <ListPlus size={17} />
            Create assignment
          </summary>
          <label>
            Reuse a template
            <select
              value={template?.id || ""}
              onChange={(e) => copy(unique.find((x) => x.id === e.target.value))}
            >
              <option value="">Start fresh</option>
              {unique.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </label>
          <form
            key={template?.id}
            onSubmit={(e) => {
              const d = form(e),
                node = e.currentTarget,
                fd = new FormData(node);
              void post(
                "/tasks",
                {
                  ...d,
                  minutes: +d.minutes,
                  dependency: d.dependency || null,
                  event: d.event || null,
                  assignees: fd.getAll("assignees"),
                  reviewers: fd.getAll("reviewers"),
                },
                () => {
                  node.reset();
                  pick("All");
                  node.closest("details")!.open = false;
                },
              );
            }}
          >
            <label>
              Title
              <input name="title" required defaultValue={template?.title} />
            </label>
            <label>
              Instructions
              <textarea name="instructions" defaultValue={template?.instructions} />
            </label>
            <div className="pair">
              <label>
                Due (Eastern)
                <input type="datetime-local" name="due" required />
              </label>
              <label>
                Estimated minutes
                <input
                  type="number"
                  min="1"
                  max="6000"
                  name="minutes"
                  defaultValue={template?.minutes || 30}
                  required
                />
              </label>
              <label>
                Depends on
                <select name="dependency">
                  <option value="">None</option>
                  {unique.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Related event
                <select name="event">
                  <option value="">None</option>
                  {active(p).map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title} · {date(e.starts)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <fieldset>
              <legend>Assign to</legend>
              {p.roster.map((r) => (
                <label key={r.id} className="tag">
                  <input type="checkbox" name="assignees" value={r.id} />
                  {r.name}
                </label>
              ))}
            </fieldset>
            <fieldset>
              <legend>Additional reviewers</legend>
              {p.roster.map((r) => (
                <label key={r.id} className="tag">
                  <input type="checkbox" name="reviewers" value={r.id} />
                  {r.name}
                </label>
              ))}
            </fieldset>
            <button className="primary">Assign work</button>
          </form>
        </details>
      )}
      {!rows.length && <p className="hint">No assignments in this view.</p>}
      {rows.map((t) => {
        const key = t.id + t.person,
          self = p.me === t.person,
          reviewer = staff || t.reviewers.includes(p.me);
        const path = "/tasks/" + t.id;
        const act = (operation: string, text = "", requested?: string) =>
          post(path, { operation, text, requested, person: t.person, version: t.version });
        const due = t.extension || t.due;
        return (
          <article className="taskCard" id={"task-" + key} key={key}>
            <small>
              {p.roster.find((r) => r.id === t.person)?.name} · {t.stage}{" "}
              {t.late
                ? " · Submitted late"
                : !t.submitted && Date.parse(due) < Date.now()
                  ? " · Overdue"
                  : ""}
            </small>
            <h2>{t.title}</h2>
            <p>
              Due {date(due)} ET · {t.minutes} min
            </p>
            <p className="prose">{t.instructions}</p>
            {t.dependency && (
              <p>
                Requires completion of{" "}
                {unique.find((x) => x.id === t.dependency)?.title || "a related assignment"}
              </p>
            )}
            {t.event && <p>Event · {p.events.find((e) => e.id === t.event)?.title}</p>}
            {t.feedback && <blockquote>{t.feedback}</blockquote>}
            {t.approved_at && (
              <details>
                <summary>
                  Approved version · {date(t.approved_at)}{" "}
                  {t.draft !== t.approved_text ? "· Edited since approval" : ""}
                </summary>
                <p className="prose">{t.approved_text}</p>
              </details>
            )}
            {self && (
              <form
                onSubmit={(e) => {
                  const submit = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;
                  const d = form(e);
                  void act(submit?.value || "Save", d.text);
                }}
              >
                <label>
                  My work
                  <textarea name="text" defaultValue={t.draft} rows={5} />
                </label>
                <div className="bar">
                  <button value="Save">Save draft</button>
                  {["Assigned", "In progress", "Revision requested"].includes(t.stage) && (
                    <button className="primary" value="Submit">
                      {t.stage === "Revision requested" ? "Resubmit" : "Submit for review"}
                    </button>
                  )}
                </div>
              </form>
            )}
            {t.requested && (
              <div>
                <p>
                  Requested through {date(t.requested)} · {t.reason}
                </p>
                {captain && (
                  <div className="bar">
                    <button onClick={() => void act("Grant")}>Grant</button>
                    <button onClick={() => void act("Decline")}>Decline</button>
                  </div>
                )}
              </div>
            )}
            {self && t.stage !== "Completed" && (
              <details>
                <summary>Request extension</summary>
                <form
                  onSubmit={(e) => {
                    const d = form(e);
                    void act("Request extension", d.text, d.requested);
                  }}
                >
                  <label>
                    New due date
                    <input type="datetime-local" required name="requested" />
                  </label>
                  <label>
                    Reason
                    <textarea name="text" required />
                  </label>
                  <button>Request extension</button>
                </form>
              </details>
            )}
            {reviewer && t.submitted_text && (
              <section>
                <h3>Submitted version</h3>
                <p className="prose">{t.submitted_text}</p>
                {["Submitted", "Resubmitted"].includes(t.stage) && (
                  <button onClick={() => void act("Review")}>Start review</button>
                )}
                {(t.stage === "In review" || (captain && t.stage === "Completed")) && (
                  <form
                    onSubmit={(e) => {
                      const action = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement)
                        .value;
                      const d = form(e);
                      void act(action, d.text);
                    }}
                  >
                    <label>
                      Feedback
                      <textarea name="text" required />
                    </label>
                    <div className="bar">
                      {t.stage === "Completed" ? (
                        <button value="Reopen">Reopen</button>
                      ) : (
                        <>
                          <button value="Revise">Request revision</button>
                          {captain && (
                            <button className="primary" formNoValidate value="Approve">
                              Approve
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </form>
                )}
              </section>
            )}
            <div className="bar">
              <button
                onClick={async () =>
                  set({ ...history, [key]: await api(base + path + "/history/" + t.person) })
                }
              >
                Version history
              </button>
              {staff && (
                <button
                  onClick={() => {
                    if (
                      confirm(
                        t.removed
                          ? "Restore for all assignees?"
                          : "Archive for all assignees? Recovery is available for 30 days.",
                      )
                    )
                      void post(path + "/archive/" + !t.removed, {});
                  }}
                >
                  {t.removed ? "Restore" : "Archive"}
                </button>
              )}
            </div>
            {history[key]?.map((v, i) => (
              <details key={i}>
                <summary>
                  {date(v.at)} · {v.operation}
                </summary>
                <p>{v.snapshot.draft}</p>
                <p>{v.snapshot.feedback}</p>
              </details>
            ))}
          </article>
        );
      })}
    </>
  );
}
function Roster({ plan: p, captain, base, post }: WorkProps) {
  const [terms, list] = useState<{ id: string; name: string }[]>([]),
    [archive, load] = useState<
      { name: string; title: string; release: string; quote: string; note: string }[]
    >([]);
  const [stamp, refresh] = useState(0),
    [error, fail] = useState("");
  useEffect(() => {
    if (p.executive) void api<typeof terms>(base + "/terms").then(list);
  }, [stamp]);
  const [query, find] = useState("");
  const roster = p.roster.filter((r) =>
    [r.name, r.role, r.major, r.email].join(" ").toLowerCase().includes(query.toLowerCase().trim()),
  );
  const prefs = p.preferences[0],
    me = p.roster.find((x) => x.id === p.me)!;
  return (
    <>
      <article className="directory">
        <div className="bar">
          <h2>
            <Users size={22} /> Team directory
          </h2>
          <input
            type="search"
            placeholder="Find a teammate"
            aria-label="Find a teammate"
            value={query}
            onChange={(e) => find(e.target.value)}
          />
        </div>
        {!roster.length && <p>No teammates match this search.</p>}
        <div className="people">
          {roster.map((r) => (
            <section key={r.id} className="member">
              <div className="bar">
                {r.photo ? (
                  <img
                    width={54}
                    height={54}
                    alt=""
                    src={"/api/v1/" + base + "/photo/" + r.id + "?v=" + stamp}
                  />
                ) : (
                  <b>
                    {r.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join("")}
                  </b>
                )}
                <div>
                  <strong>{r.name}</strong>
                  <small>
                    {r.role === "CAPTAIN" ? "Captain" : "Member"} · {r.pronouns} · {r.major}{" "}
                    {r.graduation_year}
                  </small>
                </div>
              </div>
              <p>{r.bio}</p>
              {r.linkedin && (
                <a href={r.linkedin} target="_blank" rel="noreferrer">
                  LinkedIn
                </a>
              )}
              {r.email && (
                <p className="contact">
                  <a href={"mailto:" + r.email}>{r.email}</a>
                  {r.phone && <a href={"tel:" + r.phone}>{r.phone}</a>}
                </p>
              )}
              {p.executive && (
                <details>
                  <summary>Change membership</summary>
                  <form
                    onSubmit={(e) => {
                      const d = form(e);
                      if (confirm("Apply this membership change?"))
                        void post("/roster", { ...d, person: r.id, until: d.until || null });
                    }}
                  >
                    <label>
                      Action
                      <select name="type">
                        <option>Temporary</option>
                        <option>Additional</option>
                        <option>Transfer</option>
                      </select>
                    </label>
                    <label>
                      Destination
                      <select name="destination" required>
                        {terms
                          .filter((t) => !base.includes(t.id))
                          .map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Temporary through
                      <input type="date" name="until" />
                    </label>
                    <button>Apply change</button>
                  </form>
                </details>
              )}
              {(captain || p.executive) && r.role === "MEMBER" && r.id !== p.me && (
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "Revoke " + r.name + "’s access to this team, including past materials?",
                      )
                    )
                      void post("/roster", { type: "Revoke", person: r.id });
                  }}
                >
                  Revoke access
                </button>
              )}
            </section>
          ))}
        </div>
      </article>
      <details className="panel">
        <summary>
          <UserRound size={17} />
          Edit my profile
        </summary>
        <label>
          Profile photo
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                const img = await createImageBitmap(f),
                  c = document.createElement("canvas"),
                  size = Math.min(img.height, img.width);
                c.width = c.height = 320;
                c.getContext("2d")!.drawImage(
                  img,
                  (img.width - size) / 2,
                  (img.height - size) / 2,
                  size,
                  size,
                  0,
                  0,
                  320,
                  320,
                );
                img.close();
                c.toBlob(
                  (b) => {
                    if (b) {
                      const payload = new FormData();
                      payload.set("image", b, "avatar.jpg");
                      void post("/photo", payload, () => refresh(stamp + 1));
                    }
                  },
                  "image/jpeg",
                  0.85,
                );
              } catch {
                fail("Choose a readable JPEG, PNG or WebP photo.");
              }
            }}
          />
        </label>
        <form
          onSubmit={async (e) => {
            const d = form(e);
            try {
              await api("auth/profile", { ...d, graduationYear: +d.graduationYear });
              location.reload();
            } catch {
              fail("Check the phone, graduation year and LinkedIn address.");
            }
          }}
        >
          <div className="pair">
            {Object.entries({
              firstName: me.name.split(" ")[0],
              lastName: me.name.split(" ").slice(1).join(" "),
              pronouns: me.pronouns,
              major: me.major,
              graduationYear: me.graduation_year,
              phone: me.phone,
              linkedin: me.linkedin,
              bio: me.bio,
            }).map(([k, v]) => (
              <label key={k}>
                {k[0].toUpperCase() + k.slice(1).replace(/[A-Z]/g, (c) => " " + c.toLowerCase())}
                <input
                  required={!["linkedin", "bio"].includes(k)}
                  name={k}
                  defaultValue={v || ""}
                />
              </label>
            ))}
          </div>
          <button>Save profile</button>
        </form>
        {error && <p role="alert">{error}</p>}
      </details>
      <details className="panel">
        <summary>
          <Bell size={17} />
          Email preferences
        </summary>
        <form
          onSubmit={(e) => {
            const d = form(e);
            void post("/preferences", {
              reminders: !!d.reminders,
              quietFrom: +d.quietFrom,
              quietTo: +d.quietTo,
            });
          }}
        >
          <label>
            <input type="checkbox" name="reminders" defaultChecked={prefs?.reminders ?? true} />{" "}
            Send assignment and event emails
          </label>
          <p>
            Event reminders are scheduled 24 and 2 hours ahead. Quiet hours use Eastern time. Equal
            hours disable quiet time.
          </p>
          <div className="pair">
            {["quietFrom", "quietTo"].map((k, i) => (
              <label key={k}>
                {i ? "Resume at" : "Pause at"}
                <input
                  name={k}
                  type="number"
                  min="0"
                  max="23"
                  required
                  defaultValue={i ? (prefs?.quiet_to ?? 8) : (prefs?.quiet_from ?? 22)}
                />
              </label>
            ))}
          </div>
          <button>Save preferences</button>
        </form>
      </details>
      {p.executive && (
        <details className="panel">
          <summary>Create semester team</summary>
          <form onSubmit={(e) => void post("/terms", form(e), () => refresh(stamp + 1))}>
            <label>
              Team and semester
              <input name="name" required />
            </label>
            <label>
              Captain<select name="captain">{options(p)}</select>
            </label>
            <label>
              First day
              <input type="date" name="starts" required />
            </label>
            <label>
              Last day
              <input type="date" name="ends" required />
            </label>
            <button>Create team</button>
          </form>
        </details>
      )}
      <details
        className="panel"
        onToggle={(e) => {
          if (e.currentTarget.open) void api<typeof archive>(base + "/archive").then(load);
        }}
      >
        <summary>
          <History size={17} />
          My previous team notes
        </summary>
        {!archive.length && <p>No earlier notes available.</p>}
        {archive.map((a, i) => (
          <section key={i}>
            <small>
              {a.name} · {a.title} · {a.release}
            </small>
            <blockquote>{a.quote}</blockquote>
            <p>{a.note}</p>
          </section>
        ))}
      </details>
    </>
  );
}
export function Planning(props: WorkProps) {
  const { view, tab } = props;
  if (view === "Team")
    return (
      <div className="flow teamGrid">
        <Roster {...props} />
      </div>
    );
  return (
    <div className="flow">
      <div className="pageHeading">
        <small className="eyebrow">Team planner</small>
        <h1>{view}</h1>
      </div>
      <nav aria-label="Team planner" className="tabs bar">
        {["Schedule", "Availability", "Attendance", "Assignments"].map((t) => (
          <button key={t} aria-pressed={view === t} onClick={() => tab(t)}>
            <Glyph name={t} />
            {t}
          </button>
        ))}
      </nav>
      {view === "Schedule" ? (
        <Schedule {...props} />
      ) : view === "Availability" ? (
        <Availability {...props} />
      ) : view === "Attendance" ? (
        <Report {...props} />
      ) : (
        <Assignments {...props} />
      )}
    </div>
  );
}
