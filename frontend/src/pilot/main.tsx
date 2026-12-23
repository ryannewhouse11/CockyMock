import { useState, useEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { api, type Account } from "./api";
import { Reader } from "./reader";
import "./pilot.css";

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
  return (
    <>
      <header>
        <a href="/">CockyMock</a>
        {user && (
          <>
            <span>{user.firstName || user.email}</span>
            <button
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("auth/logout", {});
                  location.replace("/");
                })
              }
            >
              Sign out
            </button>
          </>
        )}
      </header>
      <main>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {user === undefined ? (
          <p>{error ? "Reload to retry." : "Opening your workspace…"}</p>
        ) : !user ? (
          <section className="entry">
            <small>University of South Carolina · Mock Trial</small>
            <h1>{token ? "Finish signing in" : "Case analysis"}</h1>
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
            ) : (
              <form
                onSubmit={(e) => {
                  const email = String(fields(e).email).trim();
                  if (!/^[^@\s]+@(?:[a-z0-9-]+\.)*sc\.edu$/i.test(email)) {
                    setError("Enter your USC email ending in @sc.edu or a USC subdomain.");
                    return;
                  }
                  void run(async () => {
                    await api("auth/request", { email });
                    setMessage(
                      "If you have team access, check your inbox for a link. It expires in 15 minutes.",
                    );
                  });
                }}
              >
                <p>
                  Read witness statements, highlight testimony and share evidence with your team.
                </p>
                <label>
                  USC email
                  <input autoComplete="email" name="email" type="email" required />
                </label>
                <button disabled={busy} className="primary">
                  Email me a sign-in link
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
        ) : (
          current && (
            <>
              <div className="bar">
                <h1>Case analysis</h1>
                <select
                  aria-label="Current team"
                  value={team}
                  onChange={(e) => {
                    setTeam(Number(e.target.value));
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
              <Reader key={current.id} team={current.id} captain={current.role === "CAPTAIN"} />
            </>
          )
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Pilot />);
