import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, type Account } from "./api";
import { Reader } from "./reader";
import "./pilot.css";
import "./workspace.css";
import crest from "../../public/assets/cockymock-block-c.png";
import photo from "../../public/assets/cockymock-team.jpg";
import { ArrowRight, LogOut } from "lucide-react";
const destinations = [
  "Home",
  "Schedule",
  "Assignments",
  "Availability",
  "Attendance",
  "Reader",
  "Overview",
  "Compare",
  "Changes",
  "Exams",
  "Writing",
  "Training",
  "Strategy",
  "Competition",
  "Questions",
  "Team",
];
function route() {
  const target = location.hash.slice(1);
  return destinations.includes(target) ? target : "Home";
}

const incoming = new URLSearchParams(location.hash.slice(1)).get("login");
if (incoming) history.replaceState(null, "", location.pathname);
const fields = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
};

function Pilot() {
  const [user, setUser] = useState<Account | null>();
  const [token, setToken] = useState(incoming);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  const [seconds, count] = useState(0);
  useEffect(() => {
    if (seconds) {
      const timer = setTimeout(() => count(seconds - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [seconds]);
  async function request(email: string) {
    await run(async () => {
      await api("auth/request", { email });
      setSent(email);
      count(60);
    });
  }
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [team, setTeam] = useState(0);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await task();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  async function refresh() {
    setUser(await api<Account | null>("auth/me"));
  }
  useEffect(() => {
    if (token) setUser(null);
    else void run(refresh);
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const current = user?.teams[team];
  const [view, setView] = useState(route);
  useEffect(() => {
    const navigate = () => setView(route());
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  function tab(v: string) {
    setView(v);
    if (location.hash !== "#" + v) location.hash = v;
    window.scrollTo(0, 0);
  }
  const active = !!(user?.onboarded && current);
  const brand = (
    <a className="brand-lockup" href="#Home">
      <img src={crest} alt="" />
      CockyMock
    </a>
  );
  return (
    <>
      {user && (
        <header>
          {brand}
          {active && (
            <nav aria-label="Workspace">
              {["Home", "Case room", "Schedule", "Exams", "Training", "Questions", "Team"].map(
                (t) => (
                  <button
                    key={t}
                    aria-pressed={
                      t === "Case room"
                        ? ["Reader", "Overview", "Compare", "Changes"].includes(view)
                        : t === "Schedule"
                          ? ["Schedule", "Assignments", "Attendance", "Availability"].includes(view)
                          : t === "Exams"
                            ? ["Exams", "Writing"].includes(view)
                            : t === "Training"
                              ? ["Training", "Strategy", "Competition"].includes(view)
                              : view === t
                    }
                    onClick={() => tab(t === "Case room" ? "Reader" : t)}
                  >
                    {t}
                  </button>
                ),
              )}
            </nav>
          )}
          {user && (
            <>
              <span className="avatar" title={user.email}>
                {user.firstName?.[0]}
                {user.lastName?.[0]}
              </span>
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await api("auth/logout", {});
                    location.replace("/");
                  })
                }
              >
                <LogOut size={16} /> Sign out
              </button>
            </>
          )}
        </header>
      )}
      <main className={user === null ? "sign-in-page" : ""}>
        {user === null && (
          <section className="sign-in-brand">
            <img
              className="sign-in-photo"
              src={photo}
              alt="University of South Carolina mock trial team"
            />
            <div className="sign-in-shade" />
            <div className="sign-in-brand-copy">
              {brand}
              <div>
                <span className="eyebrow light">UofSC Mock Trial</span>
                <h1>
                  Prepare for trial
                  <br />
                  with your team.
                </h1>
                <p>
                  Read the case packet, connect testimony to your theory, and draft your
                  examinations.
                </p>
              </div>
              <small>University of South Carolina · Undergraduate AMTA</small>
            </div>
          </section>
        )}
        <div className={user === null ? "sign-in-panel" : "content"}>
          {user !== null && error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          {user === undefined ? (
            <p>{error ? "Reload to retry." : "Opening your workspace…"}</p>
          ) : !user ? (
            <section className="entry">
              <small className="eyebrow">Team workspace</small>
              <h2>{token ? "Finish signing in" : sent ? "Check your inbox" : "Welcome back"}</h2>
              {error && <p role="alert">{error}</p>}
              {token ? (
                <>
                  <p>Continue only if you requested this link or received a team invitation.</p>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        try {
                          await api("auth/redeem", { token });
                          await refresh();
                        } finally {
                          setToken(null);
                        }
                      })
                    }
                  >
                    Continue to CockyMock
                  </button>
                  <button onClick={() => setToken(null)}>Use a different email</button>
                </>
              ) : sent ? (
                <>
                  <p role="status">
                    If <strong>{sent}</strong> has team access, a sign-in link is on its way. The
                    link expires in 15 minutes.
                  </p>
                  <button disabled={busy || seconds > 0} onClick={() => void request(sent)}>
                    {busy ? "Sending…" : seconds ? "Resend in " + seconds + "s" : "Resend link"}
                  </button>
                  <button
                    onClick={() => {
                      setSent("");
                      setError("");
                    }}
                    disabled={busy}
                  >
                    Use a different email
                  </button>
                </>
              ) : (
                <form
                  onSubmit={(e) => {
                    const email = String(fields(e).email).trim();
                    if (!/^[^@\s]+@(?:[a-z0-9-]+\.)*sc\.edu$/i.test(email)) {
                      setError("Enter your USC email ending in @sc.edu or a USC subdomain.");
                      return;
                    }
                    void request(email);
                  }}
                >
                  <p>
                    Use the USC email your team invited. We’ll send you a one-time sign-in link.
                  </p>
                  <label>
                    USC email
                    <input
                      placeholder="name@email.sc.edu"
                      autoComplete="email"
                      name="email"
                      type="email"
                      required
                    />
                  </label>
                  <button disabled={busy} className="primary">
                    {busy ? "Sending…" : "Email me a sign-in link"} <ArrowRight size={18} />
                  </button>
                </form>
              )}
            </section>
          ) : !user.onboarded ? (
            <section className="entry">
              <small>Welcome to CockyMock</small>
              <h1>Set up your profile</h1>
              <p>{user.email}</p>
              <form
                onSubmit={(e) => {
                  const data = fields(e);
                  void run(async () =>
                    setUser(
                      await api<Account>("auth/profile", {
                        ...data,
                        graduationYear: Number(data.graduationYear),
                      }),
                    ),
                  );
                }}
              >
                <div className="pair">
                  <label>
                    First name
                    <input required name="firstName" defaultValue={user.firstName} maxLength={80} />
                  </label>
                  <label>
                    Last name
                    <input required name="lastName" defaultValue={user.lastName} maxLength={80} />
                  </label>
                  <label>
                    Pronouns
                    <input required name="pronouns" maxLength={60} />
                  </label>
                  <label>
                    Graduation year
                    <input required name="graduationYear" type="number" min="2000" max="2100" />
                  </label>
                </div>
                <label>
                  Phone
                  <input required name="phone" type="tel" minLength={7} maxLength={25} />
                </label>
                <label>
                  Major
                  <input required name="major" maxLength={120} />
                </label>
                <details>
                  <summary>Optional details</summary>
                  <label>
                    LinkedIn profile URL
                    <input name="linkedin" type="url" maxLength={250} />
                  </label>
                  <label>
                    Bio
                    <textarea name="bio" maxLength={1000} />
                  </label>
                </details>
                <button disabled={busy} className="primary">
                  Enter workspace
                </button>
              </form>
            </section>
          ) : !current ? (
            <p role="status">No active team. Ask your captain to check your membership.</p>
          ) : (
            <>
              <div className="context">
                <span>{current.role === "CAPTAIN" ? "Captain" : "Member"}</span>
                <select
                  aria-label="Current team"
                  value={team}
                  onChange={(e) => {
                    setTeam(Number(e.target.value));
                    tab("Home");
                    setMessage("");
                    setError("");
                  }}
                >
                  {user.teams.map((t, i) => (
                    <option key={t.id} value={i}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              {view === "Team" && (
                <article>
                  <small className="eyebrow">My team</small>
                  <h1>{current.name}</h1>
                  <p>
                    {user.firstName} {user.lastName} · {user.email}
                  </p>
                  {current.role === "CAPTAIN" && (
                    <details className="invite">
                      <summary>Invite a teammate</summary>
                      <form
                        onSubmit={(e) => {
                          const data = fields(e);
                          void run(async () => {
                            await api("workspace/" + current.id + "/invitations", data);
                            setMessage("Invitation queued. It expires in seven days.");
                          });
                        }}
                      >
                        <label>
                          USC email
                          <input required type="email" name="email" />
                        </label>
                        <button className="primary" disabled={busy}>
                          Send invitation
                        </button>
                      </form>
                    </details>
                  )}
                  <button onClick={() => tab("Questions")}>Open captain questions</button>
                </article>
              )}
              <Reader
                view={view}
                tab={tab}
                name={user.firstName}
                key={current.id}
                team={current.id}
                captain={current.role === "CAPTAIN"}
              />
            </>
          )}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Pilot />);
