import {
  ArrowRight,
  ChevronRight,
  FileText,
  FilePenLine,
  Scale,
  Mic,
  CalendarDays,
  ClipboardList,
  Users,
  BookOpen,
  Clock,
  MessageSquare,
  Plus,
  Check,
  Upload,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  createContext,
  useContext,
  FormEvent,
  ReactNode,
  useEffect,
  useMemo,
  useState,
} from "react";

type Section = "Overview" | "Case room" | "Practice" | "Schedule" | "Team";
type Role = "Captain" | "Member";
type AssignmentStatus = "Open" | "Submitted" | "Completed" | "Overdue";

type Assignment = {
  id: number;
  title: string;
  assignee: string;
  due: string;
  status: AssignmentStatus;
  link: string;
  instructions: string;
  submission?: string;
  event?: string;
  deadline?: string;
};

type TeamEvent = {
  id: number;
  name: string;
  type: "Practice" | "Scrimmage" | "Tournament" | "Other";
  date: string;
  time: string;
  end: string;
  place: string;
  assignment?: string;
};

type TrialRole = {
  person: string;
  side: string;
  duty: string;
  document: string;
  crosses?: string[];
};

const NAV: Section[] = ["Overview", "Case room", "Practice", "Schedule", "Team"];
const CASE_TABS = [
  "Case packet",
  "Prongs",
  "Theory",
  "Theme",
  "Attorney documents",
  "Witness prep",
];
const PRACTICE_TABS = ["Agenda", "Assignments", "Case law", "Objections", "Quizzes"];

const initialAssignments: Assignment[] = [
  {
    id: 1,
    title: "Revise Morgan cross",
    assignee: "Maya Chen",
    due: "Today · 4:00 PM",
    status: "Open",
    link: "Morgan cross",
    instructions: "Tighten the impeachment sequence and add packet citations.",
  },
  {
    id: 2,
    title: "Hearsay drill",
    assignee: "Alex Reed",
    due: "Today · 5:00 PM",
    status: "Submitted",
    link: "Hearsay drill",
    instructions: "Complete the response-from-opposing-counsel exercise.",
    submission: "Responses submitted for review.",
  },
  {
    id: 3,
    title: "Polish defense opening",
    assignee: "Jules Rivera",
    due: "Today · 5:30 PM",
    status: "Completed",
    link: "Defense opening",
    instructions: "Cut to five minutes and strengthen the theme.",
  },
  {
    id: 4,
    title: "Apply Hayes v. Price",
    assignee: "Maya Chen",
    due: "Yesterday · 8:00 PM",
    status: "Overdue",
    link: "Case law exercise",
    instructions: "Identify the holding and apply it to Morgan's testimony.",
  },
];

const initialEvents: TeamEvent[] = [
  {
    id: 1,
    name: "Defense run-through",
    type: "Practice",
    date: "Tonight",
    time: "6:00 PM",
    end: "7:30 PM",
    place: "School of Law · Room 204",
  },
  {
    id: 2,
    name: "Team scrimmage",
    type: "Scrimmage",
    date: "Sat, Oct 12",
    time: "10:00 AM",
    end: "12:00 PM",
    place: "Opponent and room · To be confirmed",
  },
  {
    id: 3,
    name: "Soda City Trials",
    type: "Tournament",
    date: "Oct 25–27",
    time: "To be confirmed",
    end: "",
    place: "Columbia, SC · School of Law",
  },
];

const initialRoles: TrialRole[] = [
  {
    person: "Jules Rivera",
    side: "Defense",
    duty: "Opening · Morgan direct",
    document: "Defense opening",
    crosses: ["Priya Shah", "Riley Hart"],
  },
  {
    person: "Maya Chen",
    side: "Defense",
    duty: "Closing · Cross attorney",
    document: "Morgan cross",
    crosses: ["Morgan Bell", "Casey Monroe"],
  },
  {
    person: "Alex Reed",
    side: "Defense",
    duty: "Morgan Bell (witness)",
    document: "Morgan witness prep",
  },
  {
    person: "Taylor Chen",
    side: "Defense",
    duty: "Timekeeper · Cross support",
    document: "Round timing sheet",
    crosses: ["Devon Brooks"],
  },
];

function useStoredState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue] as const;
}

const icons: Record<string, LucideIcon> = {
  arrow: ArrowRight,
  chevron: ChevronRight,
  file: FileText,
  filepen: FilePenLine,
  scale: Scale,
  mic: Mic,
  calendar: CalendarDays,
  clipboard: ClipboardList,
  users: Users,
  book: BookOpen,
  clock: Clock,
  comment: MessageSquare,
  plus: Plus,
  check: Check,
  upload: Upload,
  menu: Menu,
  x: X,
};
function Icon({ name, size = 19 }: { name: string; size?: number }) {
  const Glyph = icons[name] ?? FileText;
  return <Glyph aria-hidden="true" size={size} strokeWidth={1.75} />;
}

function Button({
  children,
  variant = "primary",
  onClick,
  type = "button",
  disabled = false,
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "white" | "quiet";
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  return (
    <button className={`button ${variant}`} type={type} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

function Tabs({
  tabs,
  active,
  setActive,
}: {
  tabs: string[];
  active: string;
  setActive: (tab: string) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          role="tab"
          aria-selected={active === tab}
          className={active === tab ? "active" : ""}
          onClick={() => setActive(tab)}
          key={tab}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: string }) {
  return <span className={`badge ${tone.toLowerCase()}`}>{children}</span>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className={`modal ${wide ? "wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <span className="eyebrow">CockyMock workspace</span>
            <h2 id="modal-title">{title}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={`Close ${title}`} autoFocus>
            <Icon name="x" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function EmptyAction({ icon, title, body }: { icon: string; title: string; body: string }) {
  return (
    <div className="empty-action">
      <span className="icon-box">
        <Icon name={icon} />
      </span>
      <div>
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
    </div>
  );
}

type Values = Record<string, string>;
type Entry = Values & { id: string };
const seedMembers = ["Jules Rivera", "Maya Chen", "Alex Reed", "Taylor Chen"].map((name, i) => ({
  id: name,
  "Full name": name,
  "Account permission": i === 0 ? "Captain" : "Member",
}));
const Workspace = createContext({
  records: {} as Record<string, Entry[]>,
  save: (_kind: string, _value: Entry) => {},
  remove: (_kind: string, _id: string) => {},
});
function useRecords(kind: string, initial: Entry[] = []) {
  const store = useContext(Workspace);
  return store.records[kind] ?? initial;
}
function useMembers() {
  return useRecords("member", seedMembers);
}
function valuesOf(form: HTMLFormElement): Values {
  return Object.fromEntries(Array.from(new FormData(form), ([k, v]) => [k, String(v).trim()]));
}
export default function App() {
  const [section, setSection] = useState<Section>("Overview");
  const [caseTab, setCaseTab] = useState("Case packet");
  const [practiceTab, setPracticeTab] = useState("Agenda");
  const [teamTab, setTeamTab] = useState("Roster");
  const [role, setRole] = useStoredState<Role>("cockymock-role", "Captain");
  const [signedIn, setSignedIn] = useStoredState("cockymock-signed-in", true);
  const [assignments, setAssignments] = useStoredState<Assignment[]>(
    "cockymock-assignments",
    initialAssignments,
  );
  const [events, setEvents] = useStoredState<TeamEvent[]>("cockymock-events", initialEvents);
  const [roles, setRoles] = useStoredState<TrialRole[]>("cockymock-roles", initialRoles);
  const [morganDraft, setMorganDraft] = useStoredState(
    "cockymock-morgan-draft",
    "Q. You were standing nearly forty feet from the display, correct?\n\nQ. And the gallery lights were dimmed for the presentation?\n\nQ. You never saw who moved Exhibit 2 from the table, did you?\n\nQ. So your conclusion depends on what another guest told you afterward.",
  );
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modal, setModal] = useState<string | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const [side, setSide] = useState("Defense");
  const [scheduleView, setScheduleView] = useState("Agenda");

  const [records, setRecords] = useStoredState<Record<string, Entry[]>>("cockymock-workspace-v2", {
    member: seedMembers,
    prong: [
      [
        "Duty",
        "Caldwell owed invited guests a duty of reasonable care.",
        "Complaint ¶12 · Morgan Bell statement, p. 3",
      ],
      [
        "Breach",
        "The gallery failed to secure the temporary display.",
        "Exhibit 2 · Jordan Ellis statement, p. 5",
      ],
      [
        "Causation",
        "The unsecured display caused Morgan’s documented injury.",
        "Morgan Bell statement, pp. 5–6",
      ],
      [
        "Damages",
        "Morgan incurred treatment costs and missed work.",
        "Exhibit 8 · Medical summary",
      ],
    ].map(([name, wording, support]) => ({
      id: name,
      "Claim or charge": "Negligence",
      "Prong name": name,
      Wording: wording,
      "Linked packet support": support,
    })),
  });
  const save = (kind: string, item: Entry) =>
    setRecords((prev) => ({
      ...prev,
      [kind]: [...(prev[kind] ?? []).filter((x) => x.id !== item.id), item],
    }));
  const remove = (kind: string, id: string) =>
    setRecords((prev) => ({ ...prev, [kind]: (prev[kind] ?? []).filter((x) => x.id !== id) }));
  const [mode, target] = (modal ?? "").split("|");
  const person = role === "Captain" ? "Jules Rivera" : "Maya Chen";
  const initials = role === "Captain" ? "JR" : "MC";

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };
  const go = (next: Section, tab?: string) => {
    setSection(next);
    setMobileOpen(false);
    if (next === "Practice" && tab) setPracticeTab(tab);
    if (next === "Case room" && tab) setCaseTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  useEffect(() => {
    const open = () => setModal("assignment|Case law exercise");
    window.addEventListener("cockymock-assign", open);
    return () => window.removeEventListener("cockymock-assign", open);
  }, []);
  const openAssignment = (assignment: Assignment) => {
    if (
      [
        ...docs.map((d) => d.title),
        ...(records.document ?? []).map((r) => r["Document title"]),
      ].includes(assignment.link)
    ) {
      setSelectedDoc(assignment.link);
      go("Case room", "Attorney documents");
    } else {
      setPracticeTab(
        assignment.link.includes("Case law")
          ? "Case law"
          : assignment.link.toLowerCase().includes("quiz")
            ? "Quizzes"
            : assignment.link.includes("drill")
              ? "Objections"
              : "Assignments",
      );
      setSection("Practice");
    }
  };

  if (!signedIn)
    return (
      <SignIn
        onSignIn={(nextRole) => {
          setRole(nextRole);
          setSignedIn(true);
        }}
      />
    );

  return (
    <Workspace.Provider value={{ records, save, remove }}>
      <div className="app-shell">
        <header className="header">
          <div className="header-inner">
            <button className="brand" onClick={() => go("Overview")} aria-label="CockyMock home">
              <img
                src="/assets/cockymock-block-c.png"
                alt="University of South Carolina block C Gamecock"
              />
              <span>CockyMock</span>
            </button>
            <nav className={`main-nav ${mobileOpen ? "open" : ""}`} aria-label="Main navigation">
              {NAV.map((item) => (
                <button
                  key={item}
                  className={section === item ? "active" : ""}
                  onClick={() => go(item)}
                >
                  {item}
                </button>
              ))}
            </nav>
            <div className="profile-wrap">
              <button
                className="profile-button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
              >
                <span className="avatar">{initials}</span>
                <span className="profile-copy">
                  <strong>{person}</strong>
                  <small>{role}</small>
                </span>
                <Icon name="chevron" size={16} />
              </button>
              {profileOpen && (
                <div className="profile-menu">
                  <span className="eyebrow">Prototype role switch</span>
                  <p>Preview permissions for each team role.</p>
                  <button
                    className={role === "Captain" ? "selected" : ""}
                    onClick={() => {
                      setRole("Captain");
                      setProfileOpen(false);
                      notify("Captain view active");
                    }}
                  >
                    <span>
                      <strong>Jules Rivera</strong>
                      <small>Captain workspace</small>
                    </span>
                    {role === "Captain" && <Icon name="check" />}
                  </button>
                  <button
                    className={role === "Member" ? "selected" : ""}
                    onClick={() => {
                      setRole("Member");
                      setProfileOpen(false);
                      notify("Member view active");
                    }}
                  >
                    <span>
                      <strong>Maya Chen</strong>
                      <small>Team member workspace</small>
                    </span>
                    {role === "Member" && <Icon name="check" />}
                  </button>
                  <button
                    className="sign-out-button"
                    onClick={() => {
                      setProfileOpen(false);
                      setSignedIn(false);
                    }}
                  >
                    <span>
                      <strong>Sign out</strong>
                      <small>Return to the CockyMock sign-in screen</small>
                    </span>
                    <Icon name="arrow" />
                  </button>
                </div>
              )}
            </div>
            <button
              className="mobile-menu"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              <Icon name={mobileOpen ? "x" : "menu"} />
            </button>
          </div>
        </header>

        <main>
          {section === "Overview" && (
            <Overview assignments={assignments} openAssignment={openAssignment} go={go} />
          )}
          {section === "Case room" && (
            <CaseRoom
              role={role}
              person={person}
              tab={caseTab}
              setTab={setCaseTab}
              side={side}
              setSide={setSide}
              selectedDoc={selectedDoc}
              setSelectedDoc={setSelectedDoc}
              draft={morganDraft}
              setDraft={setMorganDraft}
              setModal={setModal}
              notify={notify}
              go={go}
            />
          )}
          {section === "Practice" && (
            <Practice
              role={role}
              person={person}
              tab={practiceTab}
              setTab={setPracticeTab}
              assignments={assignments}
              setAssignments={setAssignments}
              openAssignment={openAssignment}
              setModal={setModal}
              notify={notify}
            />
          )}
          {section === "Schedule" && (
            <Schedule
              role={role}
              events={events}
              view={scheduleView}
              setView={setScheduleView}
              setModal={setModal}
              notify={notify}
              go={go}
            />
          )}
          {section === "Team" && (
            <Team
              role={role}
              tab={teamTab}
              setTab={setTeamTab}
              roles={roles}
              setModal={setModal}
              notify={notify}
            />
          )}
        </main>

        {mode === "assignment" && role === "Captain" && (
          <AssignmentForm
            defaultWork={target}
            onClose={() => setModal(null)}
            onSave={(item) => {
              setAssignments((prev) => [item, ...prev]);
              setModal(null);
              notify("Assignment created and shared");
            }}
          />
        )}
        {mode === "editEvent" && role === "Captain" && (
          <SimpleForm
            title="Edit team event"
            button="Save event"
            fields={["Event name", "Event type", "Date", "Start time", "End time", "Location"]}
            initial={(() => {
              const e = events.find((x) => x.id === Number(target))!;
              return {
                "Event name": e.name,
                "Event type": e.type,
                Date: e.date,
                "Start time": e.time,
                "End time": e.end,
                Location: e.place,
              };
            })()}
            onClose={() => setModal(null)}
            onSave={(v) => {
              setEvents((prev) =>
                prev.map((e) =>
                  e.id === Number(target)
                    ? {
                        ...e,
                        name: v["Event name"],
                        type: v["Event type"] as TeamEvent["type"],
                        date: v.Date || e.date,
                        time: v["Start time"] || e.time,
                        end: v["End time"] || e.end,
                        place: v.Location,
                      }
                    : e,
                ),
              );
              setModal(null);
            }}
          />
        )}
        {modal === "event" && (
          <EventForm
            onClose={() => setModal(null)}
            onSave={(item) => {
              setEvents((prev) => [...prev, item]);
              setModal(null);
              notify("Event added to the team calendar");
            }}
          />
        )}
        {mode === "upload" && role === "Captain" && (
          <UploadMaterial onClose={() => setModal(null)} notify={notify} />
        )}
        {role === "Captain" && formSpecs[mode] && (
          <RecordForm
            key={modal}
            kind={mode}
            target={target}
            onClose={() => setModal(null)}
            notify={notify}
          />
        )}
        {modal === "role" && (
          <RoleForm
            onClose={() => setModal(null)}
            onSave={(item) => {
              setRoles((prev) => [
                ...prev.filter((r) => !(r.person === item.person && r.side === item.side)),
                item,
              ]);
              setModal(null);
              notify("Trial role assigned");
            }}
          />
        )}
        {mode === "quiz" && role === "Captain" && (
          <QuizBuilder target={target} onClose={() => setModal(null)} notify={notify} />
        )}
        {modal === "results" && <ReviewModal title="Quiz results" onClose={() => setModal(null)} />}
        {modal === "lineup" && (
          <ReviewModal title="Round lineup" onClose={() => setModal(null)} lineup />
        )}
        {modal === "crosses" && (
          <CrossAssignmentsModal onClose={() => setModal(null)} notify={notify} />
        )}
        {toast && (
          <div className="toast" role="status">
            <Icon name="check" />
            {toast}
          </div>
        )}
      </div>
    </Workspace.Provider>
  );
}

function SignIn({ onSignIn }: { onSignIn: (role: Role) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSignIn(email.toLowerCase().includes("maya") ? "Member" : "Captain");
  };
  return (
    <main className="sign-in-page">
      <section className="sign-in-brand">
        <img
          className="sign-in-photo"
          src="/assets/cockymock-team.jpg"
          alt="University of South Carolina mock trial team"
        />
        <div className="sign-in-shade" />
        <div className="sign-in-brand-copy">
          <div className="brand-lockup">
            <img src="/assets/cockymock-block-c.png" alt="" />
            <span>CockyMock</span>
          </div>
          <div>
            <span className="eyebrow light">UofSC Mock Trial</span>
            <h1>
              Prepare together.
              <br />
              Perform with purpose.
            </h1>
            <p>
              One calm workspace for case strategy, examinations, practices, and tournament
              weekends.
            </p>
          </div>
          <small>University of South Carolina · Undergraduate AMTA</small>
        </div>
      </section>
      <section className="sign-in-panel">
        <div className="sign-in-card">
          <span className="eyebrow">Team workspace</span>
          <h2>Welcome back</h2>
          <p>Sign in with your University of South Carolina team account.</p>
          <form className="sign-in-form" onSubmit={submit}>
            <Field label="University email">
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@sc.edu"
              />
            </Field>
            <Field label="Password">
              <div className="password-field">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                />
                <button type="button" onClick={() => setShowPassword((value) => !value)}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </Field>
            <button
              className="forgot-button"
              type="button"
              onClick={() =>
                setMessage("A password reset link would be sent to your university email.")
              }
            >
              Forgot password?
            </button>
            <Button type="submit">
              Sign in <Icon name="arrow" />
            </Button>
          </form>
          {message && (
            <div className="sign-in-message" role="status">
              <Icon name="check" />
              {message}
            </div>
          )}
          <div className="demo-divider">
            <span>Prototype accounts</span>
          </div>
          <div className="demo-accounts">
            <button onClick={() => onSignIn("Captain")}>
              <span className="avatar">JR</span>
              <span>
                <strong>Continue as Jules</strong>
                <small>Captain permissions</small>
              </span>
              <Icon name="arrow" />
            </button>
            <button onClick={() => onSignIn("Member")}>
              <span className="avatar">MC</span>
              <span>
                <strong>Continue as Maya</strong>
                <small>Member permissions</small>
              </span>
              <Icon name="arrow" />
            </button>
          </div>
        </div>
        <p className="sign-in-help">Need access? Contact your team captain.</p>
      </section>
    </main>
  );
}

function PageIntro({
  eyebrow,
  title,
  body,
  action,
}: {
  eyebrow: string;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-intro">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{body}</p>
      </div>
      {action}
    </div>
  );
}

function Overview({
  assignments,
  openAssignment,
  go,
}: {
  assignments: Assignment[];
  openAssignment: (a: Assignment) => void;
  go: (s: Section, tab?: string) => void;
}) {
  return (
    <div className="container overview">
      <section className="practice-hero">
        <div className="hero-photo" />
        <div className="hero-overlay" />
        <div className="hero-copy">
          <span className="eyebrow light">Tonight’s practice</span>
          <h1>Defense run-through</h1>
          <p>
            6:00–7:30 PM <span>·</span> School of Law, Room 204
          </p>
          <Button variant="white" onClick={() => go("Practice", "Agenda")}>
            Open agenda <Icon name="arrow" />
          </Button>
        </div>
      </section>
      <div className="overview-grid">
        <section className="panel assignments-panel">
          <div className="panel-head">
            <h2>Due before practice</h2>
            <Button variant="secondary" onClick={() => go("Practice", "Assignments")}>
              View all <Icon name="arrow" />
            </Button>
          </div>
          <div className="list">
            {assignments.slice(0, 3).map((a, i) => (
              <button className="list-row" key={a.id} onClick={() => openAssignment(a)}>
                <span className="icon-box">
                  <Icon name={i === 0 ? "filepen" : i === 1 ? "scale" : "mic"} />
                </span>
                <span className="row-main">
                  <strong>{a.title}</strong>
                  <small>{a.assignee}</small>
                </span>
                <time>{a.due.replace("Today · ", "")}</time>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        </section>
        <section className="upcoming-card">
          <div className="up-label">
            <Icon name="calendar" />
            <span>Upcoming</span>
          </div>
          <div className="upcoming-event">
            <div className="upcoming-date">
              <span>OCT</span>
              <strong>25 – 27</strong>
            </div>
            <div>
              <h2>Soda City Trials</h2>
              <p>Tournament · Columbia, SC</p>
            </div>
          </div>
          <Button variant="white" onClick={() => go("Schedule")}>
            View schedule <Icon name="arrow" />
          </Button>
        </section>
      </div>
    </div>
  );
}

function CaseRoom({
  role,
  person,
  tab,
  setTab,
  side,
  setSide,
  selectedDoc,
  setSelectedDoc,
  draft,
  setDraft,
  setModal,
  notify,
  go,
}: {
  role: Role;
  person: string;
  tab: string;
  setTab: (s: string) => void;
  side: string;
  setSide: (s: string) => void;
  selectedDoc: string | null;
  setSelectedDoc: (s: string | null) => void;
  draft: string;
  setDraft: (s: string) => void;
  setModal: (s: string) => void;
  notify: (s: string) => void;
  go: (s: Section, tab?: string) => void;
}) {
  return (
    <div className="container page">
      <PageIntro
        eyebrow={`${role} workspace`}
        title="Case room"
        body="Case materials, elements, and strategy for both sides."
        action={
          role === "Captain" ? (
            <Button onClick={() => setModal("upload")}>
              <Icon name="upload" /> Upload material
            </Button>
          ) : undefined
        }
      />
      <Tabs
        tabs={CASE_TABS}
        active={tab}
        setActive={(t) => {
          setTab(t);
          setSelectedDoc(null);
        }}
      />
      {tab === "Case packet" && <CasePacket role={role} setModal={setModal} notify={notify} />}
      {tab === "Prongs" && <Prongs role={role} setModal={setModal} />}
      {(tab === "Theory" || tab === "Theme") && (
        <Strategy type={tab} role={role} side={side} setSide={setSide} notify={notify} />
      )}
      {tab === "Attorney documents" && (
        <AttorneyDocuments
          role={role}
          person={person}
          selectedDoc={selectedDoc}
          setSelectedDoc={setSelectedDoc}
          draft={draft}
          setDraft={setDraft}
          notify={notify}
          go={go}
          setCaseTab={setTab}
          setModal={setModal}
        />
      )}
      {tab === "Witness prep" && <WitnessPrep setTab={setTab} setSelectedDoc={setSelectedDoc} />}
    </div>
  );
}

function CasePacket({
  role,
  setModal,
  notify,
}: {
  role: Role;
  setModal: (s: string) => void;
  notify: (s: string) => void;
}) {
  const materials = useRecords("material");
  const caseType = useRecords("caseType")[0]?.["Case type"] ?? "Civil";
  const [reader, setReader] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const groups = [
    ["Pleadings", "Complaint", "Answer and affirmative defenses"],
    ["Witness statements", "Morgan Bell statement", "Jordan Ellis statement"],
    ["Exhibits", "Exhibit 2 · Gallery floor plan", "Exhibit 5 · Text messages"],
    ["Rules and authorities", "Stipulations", "Special instructions", "Midlands authorities"],
  ];
  return (
    <section className="panel content-panel">
      <div className="panel-head">
        <div>
          <h2>Case packet</h2>
          <p>State of Midlands v. Caldwell · Demo case</p>
        </div>
        <div className="inline-controls">
          <Badge>{caseType}</Badge>
          {role === "Captain" && (
            <button className="text-button" onClick={() => setModal("caseType")}>
              Change case type
            </button>
          )}
        </div>
      </div>
      <div className="packet-grid">
        {materials.map((m) => (
          <a className="file-row" key={m.id} href={m.url} download={m.filename}>
            <Icon name="file" />
            <span>
              <strong>{m.Title}</strong>
              <small>
                {m.Category} · {m.filename}
              </small>
            </span>
          </a>
        ))}
        {groups.map((group) => (
          <div className="packet-group" key={group[0]}>
            <h3>{group[0]}</h3>
            {group.slice(1).map((file) => (
              <button
                className="file-row"
                key={file}
                onClick={() => {
                  setPage(1);
                  setReader(file);
                }}
              >
                <span className="icon-box">
                  <Icon name={file.includes("statement") ? "book" : "file"} />
                </span>
                <span>
                  <strong>{file}</strong>
                  <small>Current · Demo content</small>
                </span>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        ))}
      </div>
      {role === "Captain" && (
        <div className="panel-footer">
          <Button variant="secondary" onClick={() => setModal("upload")}>
            <Icon name="upload" /> Upload packet material
          </Button>
        </div>
      )}
      {reader && (
        <Modal title={reader} onClose={() => setReader(null)} wide>
          <div className="reader-toolbar">
            <span>Revision 3 · Demo content</span>
            <div>
              <button
                disabled={page === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                aria-label="Previous page"
              >
                ←
              </button>
              <strong>Page {page} of 6</strong>
              <button
                disabled={page === 6}
                onClick={() => setPage((value) => Math.min(6, value + 1))}
                aria-label="Next page"
              >
                →
              </button>
            </div>
          </div>
          <article className="reader-page">
            <span className="document-label">IN THE SUPERIOR COURT OF MIDLANDS</span>
            <h3>{reader}</h3>
            <p>
              The following material is a fictional practice document prepared for CockyMock. All
              names, facts, authorities, and exhibits are for demonstration purposes only.
            </p>
            <p>
              {page === 1
                ? "On the evening of September 18, Morgan Bell attended the Caldwell Gallery reception. The parties stipulate that Exhibit 2 accurately depicts the public floor plan as it appeared that evening."
                : `Page ${page} continues the fictional record with testimony, exhibits, and annotations used for team preparation.`}
            </p>
            <p>
              Questions concerning this document should be resolved by reference to the complete
              AMTA case packet.
            </p>
          </article>
        </Modal>
      )}
    </section>
  );
}

function Prongs({ role, setModal }: { role: Role; setModal: (s: string) => void }) {
  const items = useRecords("prong");
  return (
    <section className="panel content-panel">
      <div className="panel-head">
        <div>
          <h2>Claims and charges</h2>
          <p>Plaintiff claim · Linked packet support</p>
        </div>
        {role === "Captain" && (
          <Button onClick={() => setModal("prong")}>
            <Icon name="plus" /> Add prong
          </Button>
        )}
      </div>
      <div className="prong-list">
        {items.map((item, i) => (
          <div className="prong" key={item.id}>
            <span className="number">{i + 1}</span>
            <div>
              <small>{item["Claim or charge"]}</small>
              <h3>{item["Prong name"]}</h3>
              <p>{item.Wording}</p>
              <span>
                {item["Linked packet support"]} · {item["Relevant witness"]}
              </span>
            </div>
            {role === "Captain" && (
              <button className="text-button" onClick={() => setModal("prong|" + item.id)}>
                Edit
              </button>
            )}
          </div>
        ))}
      </div>
      {role !== "Captain" && (
        <div className="permission-note">
          <Icon name="users" /> Captains maintain prongs. All team members can read linked support.
        </div>
      )}
    </section>
  );
}

function Strategy({
  type,
  role,
  side,
  setSide,
  notify,
}: {
  type: string;
  role: Role;
  side: string;
  setSide: (s: string) => void;
  notify: (s: string) => void;
}) {
  const content =
    type === "Theory"
      ? side === "Defense"
        ? "The gallery used reasonable safeguards. Morgan’s injury followed an unexpected act by another guest—not any failure by Caldwell."
        : "Caldwell invited a crowd into a dim gallery but left a temporary display unsecured in a busy walkway."
      : side === "Defense"
        ? "An accident is not automatically negligence."
        : "A welcome means taking responsibility.";
  const [strategy, setStrategy] = useStoredState<Record<string, string>>("cockymock-strategy", {});
  const saved = strategy[side + type] ?? content;
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved, side, type, role]);
  return (
    <section className="panel strategy-panel">
      <div className="panel-head">
        <div>
          <h2>{type}</h2>
          <p>
            {type === "Theory"
              ? "The side’s explanation of what happened."
              : "The idea judges should remember."}
          </p>
        </div>
        <div className="side-switch">
          <button
            className={side === "Plaintiff" ? "active" : ""}
            onClick={() => setSide("Plaintiff")}
          >
            Plaintiff
          </button>
          <button className={side === "Defense" ? "active" : ""} onClick={() => setSide("Defense")}>
            Defense
          </button>
        </div>
      </div>
      <div className={`strategy-copy ${type.toLowerCase()}`}>
        {role === "Captain" ? (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={`${side} ${type}`}
          />
        ) : (
          <p>{text}</p>
        )}
      </div>
      <div className="panel-footer">
        <span>
          <Badge tone="demo">Demo content</Badge> Last edited by Jules Rivera
        </span>
        {role === "Captain" && (
          <Button
            onClick={() => {
              setStrategy({ ...strategy, [side + type]: text });
              notify("Strategy saved");
            }}
          >
            Save {type.toLowerCase()}
          </Button>
        )}
      </div>
    </section>
  );
}

const docs = [
  {
    title: "Morgan cross",
    side: "Defense",
    type: "Cross",
    witness: "Morgan Bell",
    owner: "Maya Chen",
    status: "In progress",
  },
  {
    title: "Defense opening",
    side: "Defense",
    type: "Opening",
    witness: "—",
    owner: "Jules Rivera",
    status: "Ready",
  },
  {
    title: "Jordan direct",
    side: "Plaintiff",
    type: "Direct",
    witness: "Jordan Ellis",
    owner: "Taylor Chen",
    status: "In review",
  },
  {
    title: "Defense closing",
    side: "Defense",
    type: "Closing",
    witness: "—",
    owner: "Maya Chen",
    status: "Outline",
  },
  {
    title: "Priya cross",
    side: "Defense",
    type: "Cross",
    witness: "Priya Shah",
    owner: "Jules Rivera",
    status: "Outline",
  },
  {
    title: "Devon cross",
    side: "Defense",
    type: "Cross",
    witness: "Devon Brooks",
    owner: "Taylor Chen",
    status: "Ready",
  },
  {
    title: "Casey cross",
    side: "Plaintiff",
    type: "Cross",
    witness: "Casey Monroe",
    owner: "Maya Chen",
    status: "In review",
  },
  {
    title: "Riley cross",
    side: "Plaintiff",
    type: "Cross",
    witness: "Riley Hart",
    owner: "Jules Rivera",
    status: "In progress",
  },
];

function AttorneyDocuments({
  role,
  person,
  selectedDoc,
  setSelectedDoc,
  draft,
  setDraft,
  notify,
  go,
  setCaseTab,
  setModal,
}: {
  role: Role;
  person: string;
  selectedDoc: string | null;
  setSelectedDoc: (s: string | null) => void;
  draft: string;
  setDraft: (s: string) => void;
  notify: (s: string) => void;
  go: (s: Section, tab?: string) => void;
  setCaseTab: (s: string) => void;
  setModal: (s: string) => void;
}) {
  const crossRecords = useRecords("crossAssignment");
  const extra = useRecords("document");
  const allDocs = [
    ...docs,
    ...extra.map((r) => ({
      title: r["Document title"],
      side: r.Side,
      type: r["Document type"],
      witness: r.Witness,
      owner: r.Assignee,
      status: "Draft",
    })),
  ];
  const [comments, setComments] = useStoredState<Record<string, string[]>>(
    "cockymock-captain-comments",
    {},
  );
  const [filter, setFilter] = useState("All types");
  const [view, setView] = useState<"documents" | "matrix">("documents");
  const [comment, setComment] = useState("");
  const [editorTool, setEditorTool] = useState<"citation" | "section" | "history" | null>(null);
  const [sectionName, setSectionName] = useState("");
  const [drafts, setDrafts] = useStoredState<Record<string, string>>("cockymock-document-drafts", {
    "Morgan cross": draft,
  });
  const [savedDrafts, setSavedDrafts] = useStoredState<Record<string, string>>(
    "cockymock-saved-document-drafts",
    {},
  );
  const [revisions, setRevisions] = useStoredState<
    Record<
      string,
      Array<{
        id: number;
        author: string;
        time: string;
        summary?: string;
        detail?: string;
        changes?: Array<{ kind: "added" | "removed"; text: string }>;
      }>
    >
  >("cockymock-document-revisions", {
    "Morgan cross": [
      {
        id: 3,
        author: "Maya Chen",
        time: "Today · 3:42 PM",
        summary: "Reworked the impeachment sequence",
        detail: "Moved distance before lighting and tightened the final lock-in question.",
      },
      {
        id: 2,
        author: "Jules Rivera",
        time: "Today · 2:14 PM",
        summary: "Added packet support",
        detail: "Linked Morgan’s statement, Exhibit 2, and Stipulation 7.",
      },
      {
        id: 1,
        author: "Maya Chen",
        time: "Yesterday · 8:10 PM",
        summary: "Created the first cross outline",
        detail: "Added perception, distance, and later-conversation sections.",
      },
    ],
    "Jordan direct": [
      {
        id: 2,
        author: "Jules Rivera",
        time: "Today · 1:26 PM",
        summary: "Revised the transition into Exhibit 2",
        detail: "Added foundation before the gallery-layout questions.",
      },
      {
        id: 1,
        author: "Taylor Chen",
        time: "Yesterday · 6:45 PM",
        summary: "Created the direct outline",
        detail: "Added introduction, scene, key events, and closing-purpose sections.",
      },
    ],
  });
  const current = allDocs.find((d) => d.title === selectedDoc);
  if (current) {
    const canEdit = role === "Captain" || current.owner === person;
    const stages =
      current.type === "Cross"
        ? ["Lock in testimony", "Test perception", "Impeach", "Finish clean"]
        : current.type === "Direct"
          ? ["Introduce witness", "Set the scene", "Key events", "End with purpose"]
          : ["Theme", "Case story", "Proof", "Ask"];
    const fallbackDraft =
      current.type === "Cross"
        ? "Q. You reviewed the gallery records after the incident, correct?\n\nQ. You were not present when the display was moved?\n\nQ. Your opinion depends on information supplied by other people?\n\nQ. And the records do not identify who moved Exhibit 2?"
        : current.type === "Direct"
          ? "Q. Please introduce yourself to the jury.\n\nQ. Where were you on the evening of September 18?\n\nQ. What first drew your attention to the display?\n\nQ. What did you observe next?"
          : "May it please the court.\n\nThis case is about the difference between an accident and negligence. The evidence will show that Caldwell Gallery acted reasonably at every turn.";
    const draftValue =
      drafts[current.title] ?? (current.title === "Morgan cross" ? draft : fallbackDraft);
    const updateDraft = (value: string) => {
      setDrafts((previous) => ({ ...previous, [current.title]: value }));
      if (current.title === "Morgan cross") setDraft(value);
    };
    const insertDraftText = (value: string) => {
      updateDraft(`${draftValue.replace(/\s+$/, "")}${value}`);
      notify("Added to the draft");
    };
    const saveRevision = () => {
      const previous = savedDrafts[current.title] ?? fallbackDraft;
      if (previous === draftValue) {
        notify("No new changes to save");
        return;
      }
      const previousLines = previous.split("\n").filter((line) => line.trim());
      const nextLines = draftValue.split("\n").filter((line) => line.trim());
      const changes = [
        ...previousLines
          .filter((line) => !nextLines.includes(line))
          .map((text) => ({ kind: "removed" as const, text })),
        ...nextLines
          .filter((line) => !previousLines.includes(line))
          .map((text) => ({ kind: "added" as const, text })),
      ];
      const entry = {
        id: Date.now(),
        author: person,
        time: `Today · ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`,
        changes,
      };
      setSavedDrafts((previousDrafts) => ({ ...previousDrafts, [current.title]: draftValue }));
      setRevisions((previousRevisions) => ({
        ...previousRevisions,
        [current.title]: [entry, ...(previousRevisions[current.title] ?? [])],
      }));
      notify("Draft saved and revision recorded");
    };
    return (
      <>
        <section className="document-workspace">
          <div className="workspace-top">
            <button className="back-link" onClick={() => setSelectedDoc(null)}>
              ← All attorney documents
            </button>
            <div>
              <Badge tone="demo">Demo content</Badge>
              <Badge tone={current.status}>{current.status}</Badge>
            </div>
          </div>
          <div className="connected-strip" aria-label="Linked workspace items">
            <button onClick={() => go("Practice", "Assignments")}>
              <span className="connected-icon">
                <Icon name="clipboard" />
              </span>
              <span>
                <small>Assignment</small>
                <strong>
                  {current.title === "Morgan cross"
                    ? "Revise cross · Due 4:00 PM"
                    : "Polish draft · Due 5:30 PM"}
                </strong>
              </span>
              <Icon name="chevron" />
            </button>
            <button onClick={() => go("Practice", "Agenda")}>
              <span className="connected-icon">
                <Icon name="clock" />
              </span>
              <span>
                <small>Tonight’s practice</small>
                <strong>Defense run-through · 6:00 PM</strong>
              </span>
              <Icon name="chevron" />
            </button>
            {current.witness !== "—" && (
              <button onClick={() => setCaseTab("Witness prep")}>
                <span className="connected-icon">
                  <Icon name="users" />
                </span>
                <span>
                  <small>Witness prep</small>
                  <strong>{current.witness} · Partner notes</strong>
                </span>
                <Icon name="chevron" />
              </button>
            )}
            <button onClick={() => setCaseTab("Case packet")}>
              <span className="connected-icon">
                <Icon name="book" />
              </span>
              <span>
                <small>Packet support</small>
                <strong>3 linked references</strong>
              </span>
              <Icon name="chevron" />
            </button>
          </div>
          <div className="document-grid">
            <aside className="doc-sidebar">
              <span className={`document-type ${current.type.toLowerCase()}`}>
                <Icon name={current.type === "Cross" ? "scale" : "mic"} />
                {current.type}
              </span>
              <h2>{current.title}</h2>
              <dl>
                <dt>Side</dt>
                <dd>{current.side}</dd>
                <dt>Assigned to</dt>
                <dd>{current.owner}</dd>
                <dt>Witness</dt>
                <dd>{current.witness}</dd>
              </dl>
              <h3>
                {current.type === "Cross" || current.type === "Direct"
                  ? "Examination map"
                  : "Argument map"}
              </h3>
              <ol className="exam-map">
                {stages.map((stage, index) => (
                  <li className={index === 0 ? "active" : ""} key={stage}>
                    <span>{index + 1}</span>
                    {stage}
                  </li>
                ))}
              </ol>
              <h3>Packet references</h3>
              {["Morgan statement · p. 4", "Exhibit 2 · Floor plan", "Stipulations · ¶7"].map(
                (x) => (
                  <button
                    className="reference"
                    onClick={() =>
                      canEdit ? insertDraftText(` [${x}]`) : setCaseTab("Case packet")
                    }
                    key={x}
                  >
                    <Icon name="book" />
                    {x}
                  </button>
                ),
              )}
            </aside>
            <div className="draft-area">
              <div className="draft-head">
                <div>
                  <span className="eyebrow">
                    {current.type === "Cross" || current.type === "Direct"
                      ? "Examination draft"
                      : "Working draft"}
                  </span>
                  <h2>{current.title}</h2>
                  <p>
                    {current.type === "Cross"
                      ? "Use short, leading questions—one fact at a time."
                      : current.type === "Direct"
                        ? "Build the story with open questions and clear transitions."
                        : "Keep the theme visible in every section."}
                  </p>
                </div>
                <div className="draft-head-actions">
                  {role === "Captain" && (
                    <Button variant="secondary" onClick={() => setEditorTool("history")}>
                      <Icon name="clock" /> Revision history
                    </Button>
                  )}
                  {canEdit ? (
                    <Button onClick={saveRevision}>Save draft</Button>
                  ) : (
                    <Badge>Read only</Badge>
                  )}
                </div>
              </div>
              {canEdit && (
                <div className="draft-toolbar" aria-label="Draft tools">
                  <button
                    onClick={() =>
                      insertDraftText(
                        current.type === "Direct"
                          ? "\n\nQ. "
                          : current.type === "Cross"
                            ? "\n\nQ. "
                            : "\n\n",
                      )
                    }
                  >
                    <Icon name="plus" />{" "}
                    {current.type === "Direct"
                      ? "Add direct question"
                      : current.type === "Cross"
                        ? "Add leading question"
                        : "Add paragraph"}
                  </button>
                  {current.type === "Direct" && (
                    <button onClick={() => insertDraftText("\n\nA. ")}>
                      <Icon name="comment" /> Add answer
                    </button>
                  )}
                  <button onClick={() => setEditorTool("citation")}>
                    <Icon name="book" /> Cite packet
                  </button>
                  <button onClick={() => setEditorTool("section")}>
                    <Icon name="filepen" /> New section
                  </button>
                  <span>Saved locally</span>
                </div>
              )}
              <textarea
                value={draftValue}
                onChange={(e) => updateDraft(e.target.value)}
                readOnly={!canEdit}
                aria-label={`${current.title} draft`}
              />
              {!canEdit && (
                <div className="permission-note">
                  <Icon name="book" /> You can read this teammate’s draft, but only {current.owner}{" "}
                  and captains can edit it.
                </div>
              )}
            </div>
            <aside className="comments-panel">
              <h3>Captain comments</h3>
              <div className="comment">
                <span className="avatar small">JR</span>
                <div>
                  <strong>Jules Rivera</strong>
                  <p>
                    Move the distance question before the lighting sequence. It gives the
                    impeachment a cleaner foundation.
                  </p>
                  <small>Today · 2:14 PM</small>
                </div>
              </div>
              {(comments[current.title] ?? []).map((c, i) => (
                <p key={i}>
                  <strong>Captain</strong> · {c}
                </p>
              ))}
              {role === "Captain" ? (
                <>
                  <Field label="Leave a comment">
                    <textarea
                      rows={4}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Specific, actionable feedback"
                    />
                  </Field>
                  <Button
                    disabled={!comment.trim()}
                    onClick={() => {
                      setComments({
                        ...comments,
                        [current.title]: [...(comments[current.title] ?? []), comment.trim()],
                      });
                      notify("Comment added");
                      setComment("");
                    }}
                  >
                    <Icon name="comment" /> Add comment
                  </Button>
                </>
              ) : (
                <p className="muted">Captain feedback appears here.</p>
              )}
            </aside>
          </div>
        </section>
        {editorTool === "citation" && (
          <Modal title="Cite packet material" onClose={() => setEditorTool(null)}>
            <div className="citation-picker">
              <p>Select a packet reference to insert at the end of the current draft.</p>
              {[
                "Morgan statement · p. 4",
                "Exhibit 2 · Floor plan",
                "Stipulations · ¶7",
                "Hayes v. Price · p. 42",
              ].map((reference) => (
                <button
                  key={reference}
                  onClick={() => {
                    insertDraftText(` [${reference}]`);
                    setEditorTool(null);
                  }}
                >
                  <span className="icon-box">
                    <Icon name="book" />
                  </span>
                  <span>
                    <strong>{reference}</strong>
                    <small>Current packet revision · Demo content</small>
                  </span>
                  <Icon name="plus" />
                </button>
              ))}
            </div>
          </Modal>
        )}
        {editorTool === "section" && (
          <Modal title="Add draft section" onClose={() => setEditorTool(null)}>
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault();
                insertDraftText(
                  `\n\n${sectionName.toUpperCase()}\n${"—".repeat(Math.min(sectionName.length, 24))}\n`,
                );
                setSectionName("");
                setEditorTool(null);
              }}
            >
              <Field label="Section title">
                <input
                  required
                  autoFocus
                  value={sectionName}
                  onChange={(event) => setSectionName(event.target.value)}
                  placeholder={current.type === "Cross" ? "Perception and distance" : "Key events"}
                />
              </Field>
              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setEditorTool(null)}>
                  Cancel
                </Button>
                <Button type="submit">Insert section</Button>
              </div>
            </form>
          </Modal>
        )}
        {editorTool === "history" && (
          <Modal
            title={`${current.title} revision history`}
            onClose={() => setEditorTool(null)}
            wide
          >
            <div className="revision-summary">
              <div>
                <small>Current version</small>
                <strong>v{(revisions[current.title]?.length ?? 0) + 1}</strong>
              </div>
              <div>
                <small>Document owner</small>
                <strong>{current.owner}</strong>
              </div>
              <div>
                <small>Last activity</small>
                <strong>{revisions[current.title]?.[0]?.time ?? "No revisions yet"}</strong>
              </div>
            </div>
            <div className="diff-legend">
              <span className="added">+ Added</span>
              <span className="removed">− Removed</span>
            </div>
            <div className="revision-timeline">
              {(revisions[current.title] ?? []).length ? (
                (revisions[current.title] ?? []).map((revision, index) => {
                  const fallbackChanges =
                    current.type === "Direct"
                      ? [
                          { kind: "removed" as const, text: "Q. What happened at the gallery?" },
                          {
                            kind: "added" as const,
                            text: "Q. What first drew your attention to the display?",
                          },
                          {
                            kind: "added" as const,
                            text: "A. I heard a sound near the temporary exhibit.",
                          },
                        ]
                      : [
                          { kind: "removed" as const, text: "Q. The lighting was poor, correct?" },
                          {
                            kind: "added" as const,
                            text: "Q. You were standing nearly forty feet from the display, correct?",
                          },
                          {
                            kind: "added" as const,
                            text: "Q. And the gallery lights were dimmed for the presentation?",
                          },
                        ];
                  const changes = revision.changes?.length ? revision.changes : fallbackChanges;
                  return (
                    <article className="revision-entry" key={revision.id}>
                      <span className="revision-line">
                        <i />
                      </span>
                      <span className="avatar">
                        {revision.author
                          .split(" ")
                          .map((part) => part[0])
                          .join("")}
                      </span>
                      <div>
                        <div className="revision-entry-head">
                          <strong>v{(revisions[current.title]?.length ?? 0) - index}</strong>
                          <Badge>{revision.author === current.owner ? "Owner" : "Captain"}</Badge>
                        </div>
                        <div className="revision-diff">
                          {changes.map((change, changeIndex) => (
                            <div
                              className={`diff-line ${change.kind}`}
                              key={`${change.kind}-${changeIndex}`}
                            >
                              <span>{change.kind === "added" ? "+" : "−"}</span>
                              <code>{change.text}</code>
                            </div>
                          ))}
                        </div>
                        <small>
                          {revision.author} · {revision.time}
                        </small>
                      </div>
                    </article>
                  );
                })
              ) : (
                <EmptyAction
                  icon="clock"
                  title="No revisions yet"
                  body="The first saved change will appear here."
                />
              )}
            </div>
            <div className="modal-actions">
              <Button onClick={() => setEditorTool(null)}>Done</Button>
            </div>
          </Modal>
        )}
      </>
    );
  }
  const matrix = [
    {
      witness: "Morgan Bell",
      calledBy: "Plaintiff",
      primary: "Maya Chen",
      support: "Jules Rivera",
      topics: "Perception · distance · later statements",
      status: "In progress",
      draft: "Morgan cross",
    },
    {
      witness: "Priya Shah",
      calledBy: "Plaintiff",
      primary: "Jules Rivera",
      support: "Maya Chen",
      topics: "Record keeping · missing entries · bias",
      status: "Outline",
      draft: "Priya cross",
    },
    {
      witness: "Devon Brooks",
      calledBy: "Plaintiff",
      primary: "Taylor Chen",
      support: "Jules Rivera",
      topics: "Timeline · lighting · limited view",
      status: "Ready",
      draft: "Devon cross",
    },
    {
      witness: "Casey Monroe",
      calledBy: "Defense",
      primary: "Maya Chen",
      support: "Taylor Chen",
      topics: "Training · safety checks · notice",
      status: "In review",
      draft: "Casey cross",
    },
    {
      witness: "Riley Hart",
      calledBy: "Defense",
      primary: "Jules Rivera",
      support: "Alex Reed",
      topics: "Expert basis · assumptions · methodology",
      status: "In progress",
      draft: "Riley cross",
    },
  ];
  return (
    <section className="panel content-panel">
      <div className="panel-head">
        <div>
          <span className="eyebrow">Build the case</span>
          <h2>Attorney documents</h2>
          <p>Draft examinations and coordinate cross coverage with packet support close by.</p>
        </div>
        {role === "Captain" && (
          <Button onClick={() => setModal(view === "matrix" ? "crossAssignment" : "document")}>
            <Icon name="plus" /> {view === "matrix" ? "Assign cross" : "New document"}
          </Button>
        )}
      </div>
      <div className="attorney-view-switch" role="tablist" aria-label="Attorney document views">
        <button
          role="tab"
          aria-selected={view === "documents"}
          className={view === "documents" ? "active" : ""}
          onClick={() => setView("documents")}
        >
          <Icon name="filepen" /> Documents
        </button>
        <button
          role="tab"
          aria-selected={view === "matrix"}
          className={view === "matrix" ? "active" : ""}
          onClick={() => setView("matrix")}
        >
          <Icon name="scale" /> Cross matrix <span>{matrix.length}</span>
        </button>
      </div>
      {view === "documents" ? (
        <>
          <div className="document-type-nav" role="group" aria-label="Filter documents by type">
            {["All types", "Direct", "Cross", "Opening", "Closing"].map((type) => (
              <button
                className={filter === type ? "active" : ""}
                onClick={() => setFilter(type)}
                key={type}
              >
                {type === "Direct" && <Icon name="mic" />}
                {type === "Cross" && <Icon name="scale" />}
                {type}
              </button>
            ))}
          </div>
          <div className="filters modern-filters">
            <select aria-label="Filter by side">
              <option>All sides</option>
              <option>Defense</option>
              <option>Plaintiff</option>
            </select>
            <select aria-label="Filter by assignee">
              <option>Everyone</option>
              <option>My documents</option>
              <option>Maya Chen</option>
              <option>Jules Rivera</option>
            </select>
            <span>
              {allDocs.filter((d) => filter === "All types" || d.type === filter).length} documents
            </span>
          </div>
          <div className="document-list modern">
            {allDocs
              .filter((d) => filter === "All types" || d.type === filter)
              .map((doc) => (
                <button
                  className="document-card"
                  key={doc.title}
                  onClick={() => setSelectedDoc(doc.title)}
                >
                  <span className={`doc-type-icon ${doc.type.toLowerCase()}`}>
                    <Icon
                      name={
                        doc.type === "Cross" ? "scale" : doc.type === "Direct" ? "mic" : "filepen"
                      }
                    />
                  </span>
                  <span className="document-card-copy">
                    <span className="document-card-top">
                      <span className={`document-type ${doc.type.toLowerCase()}`}>{doc.type}</span>
                      <Badge tone={doc.status}>{doc.status}</Badge>
                    </span>
                    <strong>{doc.title}</strong>
                    <small>
                      {doc.witness !== "—" ? `${doc.witness} · ` : ""}
                      {doc.side} side
                    </small>
                    <span className="linked-context">
                      <Icon name="calendar" /> Tonight · Defense run-through
                    </span>
                    <span className="document-owner">
                      <span className="avatar small">
                        {doc.owner
                          .split(" ")
                          .map((x) => x[0])
                          .join("")}
                      </span>
                      <span>
                        <small>Assigned attorney</small>
                        {doc.owner}
                      </span>
                    </span>
                  </span>
                  <span className="open-label">
                    Open draft <Icon name="arrow" />
                  </span>
                </button>
              ))}
          </div>
        </>
      ) : (
        <div className="cross-matrix-wrap">
          <div className="matrix-summary">
            <div>
              <strong>5</strong>
              <span>Opposing witnesses covered</span>
            </div>
            <div>
              <strong>4</strong>
              <span>Attorneys coordinating</span>
            </div>
            <div>
              <strong>1</strong>
              <span>Ready for trial</span>
            </div>
            <p>
              <Icon name="users" /> Primary attorneys own the draft. Supporting attorneys can
              prepare topics and packet references.
            </p>
          </div>
          <div
            className="cross-matrix"
            role="table"
            aria-label="Cross examination assignment matrix"
          >
            <div className="matrix-head" role="row">
              <span>Witness</span>
              <span>Called by</span>
              <span>Cross team</span>
              <span>Coverage</span>
              <span>Status</span>
              <span>Draft</span>
            </div>
            {[
              ...matrix,
              ...crossRecords.map((r) => ({
                witness: r.Witness,
                calledBy: r["Called by"],
                primary: r["Primary attorney"],
                support: r["Supporting attorney"],
                topics: r["Cross topics"],
                status: "Draft",
                draft: r["Linked draft"],
              })),
            ].map((row) => (
              <div className="matrix-row" role="row" key={row.witness}>
                <span className="matrix-witness">
                  <span className="avatar">
                    {row.witness
                      .split(" ")
                      .map((x) => x[0])
                      .join("")}
                  </span>
                  <span>
                    <strong>{row.witness}</strong>
                    <small>Demo witness</small>
                  </span>
                </span>
                <span>
                  <small className="mobile-label">Called by</small>
                  <Badge>{row.calledBy}</Badge>
                </span>
                <span className="matrix-team">
                  <small className="mobile-label">Cross team</small>
                  <strong>{row.primary}</strong>
                  <small>Support: {row.support}</small>
                </span>
                <span className="matrix-topics">
                  <small className="mobile-label">Coverage</small>
                  {row.topics}
                </span>
                <span>
                  <small className="mobile-label">Status</small>
                  <Badge tone={row.status}>{row.status}</Badge>
                </span>
                <span>
                  <button className="matrix-open" onClick={() => setSelectedDoc(row.draft)}>
                    {row.draft}
                    <Icon name="arrow" />
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function WitnessPrep({
  setTab,
  setSelectedDoc,
}: {
  setTab: (s: string) => void;
  setSelectedDoc: (s: string | null) => void;
}) {
  return (
    <section className="panel content-panel">
      <div className="panel-head">
        <div>
          <h2>Witness prep</h2>
          <p>Performance notes, references, and paired examinations.</p>
        </div>
      </div>
      <div className="witness-grid">
        {[
          ["Morgan Bell", "Defense", "Alex Reed", "Maya Chen"],
          ["Jordan Ellis", "Plaintiff", "Taylor Chen", "Jules Rivera"],
        ].map((w) => (
          <article className="witness-card" key={w[0]}>
            <div className="witness-head">
              <span className="avatar">
                {w[0]
                  .split(" ")
                  .map((x) => x[0])
                  .join("")}
              </span>
              <div>
                <h3>{w[0]}</h3>
                <p>{w[1]} witness</p>
              </div>
              <Badge tone="demo">Demo</Badge>
            </div>
            <dl>
              <dt>Performer</dt>
              <dd>{w[2]}</dd>
              <dt>Attorney partner</dt>
              <dd>{w[3]}</dd>
              <dt>Statement</dt>
              <dd>
                <button className="text-button">Pages 2–7</button>
              </dd>
              <dt>Exhibits</dt>
              <dd>Exhibits 2 and 5</dd>
            </dl>
            <div className="topic">
              <strong>Direct topics</strong>
              <p>Gallery layout, lighting, sequence of events</p>
            </div>
            <div className="topic">
              <strong>Likely cross</strong>
              <p>Distance, limited view, later conversations</p>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setSelectedDoc(w[0] === "Morgan Bell" ? "Morgan cross" : "Jordan direct");
                setTab("Attorney documents");
              }}
            >
              Open linked examination <Icon name="arrow" />
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Practice({
  role,
  person,
  tab,
  setTab,
  assignments,
  setAssignments,
  openAssignment,
  setModal,
  notify,
}: {
  role: Role;
  person: string;
  tab: string;
  setTab: (s: string) => void;
  assignments: Assignment[];
  setAssignments: (v: Assignment[] | ((p: Assignment[]) => Assignment[])) => void;
  openAssignment: (a: Assignment) => void;
  setModal: (s: string) => void;
  notify: (s: string) => void;
}) {
  return (
    <div className="container page">
      <PageIntro
        eyebrow={`${role} workspace`}
        title="Practice"
        body="Rehearsals, assignments, and captain-led drills."
        action={
          role === "Captain" && tab === "Assignments" ? (
            <Button onClick={() => setModal("assignment")}>
              <Icon name="plus" /> Create assignment
            </Button>
          ) : undefined
        }
      />
      <Tabs tabs={PRACTICE_TABS} active={tab} setActive={setTab} />
      {tab === "Agenda" && <Agenda role={role} notify={notify} setModal={setModal} />}
      {tab === "Assignments" && (
        <Assignments
          role={role}
          person={person}
          assignments={assignments}
          setAssignments={setAssignments}
          openAssignment={openAssignment}
          notify={notify}
        />
      )}
      {tab === "Case law" && <CaseLaw role={role} notify={notify} />}
      {tab === "Objections" && <Objections role={role} notify={notify} />}
      {tab === "Quizzes" && <Quizzes role={role} setModal={setModal} notify={notify} />}
    </div>
  );
}

function Agenda({
  role,
  notify,
  setModal,
}: {
  role: Role;
  notify: (s: string) => void;
  setModal: (s: string) => void;
}) {
  const agenda = useRecords("agenda")[0];
  const segments = [
    ["Warm-up and theory", "6:00 PM", "Entire team", "10 min", "Defense theory"],
    [
      "Morgan examination",
      "6:10 PM",
      "Maya Chen · Alex Reed",
      "30 min",
      "Morgan cross and witness prep",
    ],
    ["Objection drills", "6:40 PM", "Both sides", "25 min", "Hearsay drill"],
    ["Captain feedback", "7:05 PM", "Captains and performers", "25 min", "Round notes"],
  ];
  return (
    <section className="panel content-panel">
      <div className="agenda-summary">
        <div>
          <span className="eyebrow">{agenda?.Date ?? "Tonight · October 8"}</span>
          <h2>Defense run-through</h2>
          <p>
            <Icon name="clock" />{" "}
            {agenda ? [agenda["Start time"], agenda["End time"]].join("–") : "6:00–7:30 PM"}{" "}
            <span>·</span>{" "}
            {agenda
              ? [agenda.Building, agenda.Room].filter(Boolean).join(", ")
              : "School of Law, Room 204"}
          </p>
        </div>
        <div className="goal">
          <strong>Practice goal</strong>
          <p>
            {agenda?.["Practice goal"] ??
              "Run a clean defense case in 70 minutes, then leave time for specific feedback."}
          </p>
        </div>
        {role === "Captain" && (
          <Button variant="secondary" onClick={() => setModal("agenda")}>
            Edit agenda
          </Button>
        )}
      </div>
      <div className="timeline">
        {segments.map((s, i) => (
          <div className="timeline-row" key={s[0]}>
            <div className="time">{s[1]}</div>
            <span className="timeline-dot" />
            <div className="segment">
              <span className="icon-box">
                <Icon
                  name={i === 0 ? "clock" : i === 1 ? "mic" : i === 2 ? "scale" : "clipboard"}
                />
              </span>
              <div>
                <h3>{s[0]}</h3>
                <p>
                  {s[2]} · <button className="text-button">{s[4]}</button>
                </p>
              </div>
              <strong>{s[3]}</strong>
              {role === "Captain" && i === 3 && (
                <button className="text-button" onClick={() => setModal("assignment")}>
                  Turn note into assignment
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Assignments({
  role,
  person,
  assignments,
  setAssignments,
  openAssignment,
  notify,
}: {
  role: Role;
  person: string;
  assignments: Assignment[];
  setAssignments: (v: Assignment[] | ((p: Assignment[]) => Assignment[])) => void;
  openAssignment: (a: Assignment) => void;
  notify: (s: string) => void;
}) {
  const visible =
    role === "Member" ? assignments.filter((a) => a.assignee === person) : assignments;
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [submission, setSubmission] = useState("");
  const [submitting, setSubmitting] = useState<number | null>(null);
  const submit = (a: Assignment) => {
    setAssignments((prev) =>
      prev.map((x) =>
        x.id === a.id
          ? {
              ...x,
              status: "Submitted",
              submission: submission || "Revised draft saved in the Case room.",
            }
          : x,
      ),
    );
    setSubmitting(null);
    setSubmission("");
    notify("Work submitted to captains");
  };
  return (
    <section className="panel content-panel">
      <div className="panel-head">
        <div>
          <h2>{role === "Member" ? "My assignments" : "Team assignments"}</h2>
          <p>
            {role === "Member"
              ? "Your linked work and individual completion status."
              : "Track each member separately, even on shared assignments."}
          </p>
        </div>
        <div className="status-summary">
          <Badge tone="Open">{visible.filter((a) => a.status === "Open").length} open</Badge>
          <Badge tone="Submitted">
            {visible.filter((a) => a.status === "Submitted").length} submitted
          </Badge>
        </div>
      </div>
      <div className="assignment-table">
        {visible.map((a) => (
          <div className="assignment-item" key={a.id}>
            <button className="assignment-primary" onClick={() => openAssignment(a)}>
              <span className="icon-box">
                <Icon name="clipboard" />
              </span>
              <span className="row-main">
                <strong>{a.title}</strong>
                <small>{a.instructions}</small>
                <span className="linked">
                  <Icon name="filepen" size={15} /> {a.link}
                </span>
              </span>
            </button>
            <div className="assignment-meta">
              <span>
                <small>Assignee</small>
                <strong>{a.assignee}</strong>
              </span>
              <span>
                <small>Deadline</small>
                <strong>{a.due}</strong>
              </span>
              <Badge tone={a.status}>{a.status}</Badge>
            </div>
            {role === "Member" && (a.status === "Open" || a.status === "Overdue") && (
              <Button variant="secondary" onClick={() => setSubmitting(a.id)}>
                Submit work
              </Button>
            )}
            {role === "Captain" && a.status === "Submitted" && reviewing !== a.id && (
              <Button variant="secondary" onClick={() => setReviewing(a.id)}>
                Review
              </Button>
            )}
            {role === "Captain" && a.status === "Submitted" && reviewing === a.id && (
              <div>
                <p>{a.submission}</p>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setAssignments((prev) =>
                      prev.map((x) => (x.id === a.id ? { ...x, status: "Completed" } : x)),
                    );
                    notify(`${a.assignee}’s submission marked complete`);
                  }}
                >
                  Mark complete
                </Button>
              </div>
            )}
            {submitting === a.id && (
              <div className="inline-submit">
                <Field label="Submission note">
                  <textarea
                    rows={3}
                    value={submission}
                    onChange={(e) => setSubmission(e.target.value)}
                    placeholder="What did you change?"
                  />
                </Field>
                <div>
                  <Button variant="quiet" onClick={() => setSubmitting(null)}>
                    Cancel
                  </Button>
                  <Button onClick={() => submit(a)}>Submit revision</Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function CaseLaw({ role, notify }: { role: Role; notify: (s: string) => void }) {
  const store = useContext(Workspace);
  const attempt = useRecords("drill").find((r) => r.id === "case-law-Maya");
  const [holding, setHolding] = useState("");
  const [application, setApplication] = useState("");
  const [submitted, setSubmitted] = useState(false);
  return (
    <section className="exercise-layout">
      <article className="panel authority">
        <div className="panel-head">
          <div>
            <Badge tone="demo">Fictional authority</Badge>
            <h2>Hayes v. Price</h2>
            <p>Midlands Court of Appeals · 2018</p>
          </div>
          <Icon name="book" size={26} />
        </div>
        <p>
          Where a condition is open and obvious, a premises owner may still owe a duty when the
          owner should anticipate that an invitee’s attention will be distracted by the purpose of
          the visit.
        </p>
        <blockquote>
          “Foreseeable distraction is evaluated in light of the invitation and the setting as a
          whole.”
        </blockquote>
        <p className="muted">Packet authority · Page 42</p>
      </article>
      <section className="panel exercise">
        <span className="eyebrow">Case law exercise</span>
        <h2>Read, identify, apply</h2>
        <Field label="1. State the court’s holding">
          <textarea
            rows={4}
            value={holding}
            onChange={(e) => setHolding(e.target.value)}
            readOnly={submitted || role === "Captain"}
            placeholder={
              role === "Captain"
                ? "Member answers appear in results."
                : "Write the rule in your own words"
            }
          />
        </Field>
        <Field label="2. Apply the holding to the gallery scenario">
          <textarea
            rows={6}
            value={application}
            onChange={(e) => setApplication(e.target.value)}
            readOnly={submitted || role === "Captain"}
            placeholder="Connect specific facts to the holding"
          />
        </Field>
        {role === "Member" ? (
          <Button
            disabled={!holding.trim() || !application.trim() || submitted}
            onClick={() => {
              store.save("drill", { id: "case-law-Maya", holding, application });
              setSubmitted(true);
              notify("Case law response submitted");
            }}
          >
            {submitted ? "Submitted" : "Submit answer"}
          </Button>
        ) : (
          <>
            <div className="result-row">
              <span>
                <strong>Maya Chen</strong>
                <small>
                  {attempt ? attempt.holding + " · " + attempt.application : "No response yet"}
                </small>
              </span>
              <Badge tone="Completed">{attempt ? "Submitted" : "Open"}</Badge>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent("cockymock-assign", { detail: "Case law exercise" }),
                );
              }}
            >
              Assign exercise
            </Button>
          </>
        )}
      </section>
    </section>
  );
}

function Objections({ role, notify }: { role: Role; notify: (s: string) => void }) {
  const store = useContext(Workspace);
  const attempt = useRecords("drill").find((r) => r.id === "objection-Maya");
  const [response, setResponse] = useState("");
  const [feedback, setFeedback] = useState(attempt?.feedback ?? "");
  const [choice, setChoice] = useState("");
  const [ground, setGround] = useState("");
  return (
    <section className="exercise-layout">
      <article className="panel transcript">
        <span className="eyebrow">Practice exchange · Demo content</span>
        <h2>Should you object?</h2>
        <div className="speech">
          <strong>Attorney</strong>
          <p>“Morgan, what did Jordan tell you about who moved the display?”</p>
        </div>
        <div className="speech answer">
          <strong>Witness</strong>
          <p>“Jordan said that the gallery manager had moved it earlier.”</p>
        </div>
        <div className="callout">
          <Icon name="scale" />
          <p>Pause before the answer. Decide whether to object and prepare a concise ground.</p>
        </div>
      </article>
      <section className="panel exercise">
        <h2>Your response</h2>
        {role === "Member" && attempt?.feedback && <p>Captain feedback · {attempt.feedback}</p>}
        {role === "Member" ? (
          <>
            <fieldset>
              <legend>Would you object?</legend>
              <div className="choice-row">
                {["Object", "No objection"].map((x) => (
                  <button
                    className={choice === x ? "selected" : ""}
                    onClick={() => setChoice(x)}
                    key={x}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </fieldset>
            <Field label="Ground and explanation">
              <textarea
                rows={4}
                value={ground}
                onChange={(e) => setGround(e.target.value)}
                placeholder="Name the rule and explain why it applies"
              />
            </Field>
            <Field label="Response from opposing counsel">
              <textarea
                rows={3}
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder="How might opposing counsel respond?"
              />
            </Field>
            <Button
              disabled={!choice || !ground}
              onClick={() => {
                store.save("drill", { id: "objection-Maya", choice, ground, response });
                notify("Attempt submitted");
              }}
            >
              Submit attempt
            </Button>
          </>
        ) : (
          <>
            <div className="result-row">
              <span>
                <strong>Maya Chen</strong>
                <small>
                  {attempt
                    ? [attempt.choice, attempt.ground, attempt.response].join(" · ")
                    : "No submission yet"}
                </small>
              </span>
              <Badge tone="Submitted">Awaiting feedback</Badge>
            </div>
            <Field label="Captain feedback">
              <textarea
                rows={4}
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
                placeholder="Leave feedback on this attempt"
              />
            </Field>
            <Button
              disabled={!attempt || !feedback.trim()}
              onClick={() => {
                if (attempt) store.save("drill", { ...attempt, feedback });
                notify("Feedback saved");
              }}
            >
              Share feedback
            </Button>
          </>
        )}
      </section>
    </section>
  );
}

function Quizzes({
  role,
  setModal,
  notify,
}: {
  role: Role;
  setModal: (s: string) => void;
  notify: (s: string) => void;
}) {
  const authored = useRecords("quiz");
  const quizzes: Entry[] = [
    {
      id: "foundation",
      Title: "Foundations and hearsay",
      Topic: "Objections",
      Question: "Which foundation supports offering a photograph?",
      Choices: "The witness knows the photographer\nThe photo accurately depicts the scene",
      Correct: "2",
      Explanation: "Explain how the witness knows.",
      Assignee: "Entire team",
      Deadline: "Friday, 5 PM",
    },
    ...authored,
  ];
  const attempts = useRecords("quizAttempt");
  const store = useContext(Workspace);
  const [open, setOpen] = useState("");
  const person = role === "Captain" ? "Jules Rivera" : "Maya Chen";
  return (
    <section className="panel content-panel">
      <div className="panel-head">
        <h2>Quizzes</h2>
        {role === "Captain" && <Button onClick={() => setModal("quiz")}>Create quiz</Button>}
      </div>
      {quizzes
        .filter((q) => role === "Captain" || q.Assignee === "Entire team" || q.Assignee === person)
        .map((q) => {
          const results = attempts.filter((a) => a.quiz === q.id);
          const own = results.find((a) => a.person === person);
          return (
            <article key={q.id} className="content-panel">
              <Badge>{q.Topic}</Badge>
              <h3>{q.Title}</h3>
              <p>
                {q.Assignee} · Due {q.Deadline}
              </p>
              {role === "Captain" && q.id !== "foundation" && (
                <Button variant="quiet" onClick={() => setModal("quiz|" + q.id)}>
                  Edit quiz
                </Button>
              )}
              <Button variant="secondary" onClick={() => setOpen(open === q.id ? "" : q.id)}>
                {role === "Captain" ? "Review submissions" : own ? "View submission" : "Take quiz"}
              </Button>
              {open === q.id &&
                (role === "Captain" || own ? (
                  <div>
                    {(role === "Captain" ? results : [own!]).map((a) => (
                      <div key={a.id} className="callout">
                        <strong>{a.person}</strong>
                        <p>
                          {a.answer} · {a.score}/1 multiple choice
                        </p>
                        <p>{a.reason}</p>
                      </div>
                    ))}
                    {!results.length && <p>No submissions yet.</p>}
                  </div>
                ) : (
                  <form
                    className="form-grid"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = valuesOf(e.currentTarget);
                      store.save("quizAttempt", {
                        id: q.id + person,
                        quiz: q.id,
                        person,
                        answer: v.answer,
                        reason: v.reason,
                        score: String(
                          Number(q.Choices.split("\n")[Number(q.Correct) - 1] === v.answer),
                        ),
                      });
                      notify("Quiz submitted");
                    }}
                  >
                    <Field label={q.Question}>
                      <select required name="answer" defaultValue="">
                        <option disabled value="">
                          Choose an answer
                        </option>
                        {q.Choices.split("\n").map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label={q.Explanation}>
                      <textarea required name="reason" />
                    </Field>
                    <Button type="submit">Submit quiz</Button>
                  </form>
                ))}
            </article>
          );
        })}
    </section>
  );
}
function Schedule({
  role,
  events,
  view,
  setView,
  setModal,
  notify,
  go,
}: {
  role: Role;
  events: TeamEvent[];
  view: string;
  setView: (s: string) => void;
  setModal: (s: string) => void;
  notify: (s: string) => void;
  go: (s: Section, tab?: string) => void;
}) {
  const [detail, setDetail] = useState<TeamEvent | null>(null);
  const [monthIndex, setMonthIndex] = useState(9);
  const month = new Date(2025, monthIndex, 1);
  return (
    <div className="container page">
      <PageIntro
        eyebrow={`${role} workspace`}
        title="Schedule"
        body="Practices, scrimmages, and tournaments in one team calendar."
        action={
          role === "Captain" ? (
            <Button onClick={() => setModal("event")}>
              <Icon name="plus" /> Add event
            </Button>
          ) : undefined
        }
      />
      <div className="view-bar">
        <Tabs tabs={["Month", "Agenda"]} active={view} setActive={setView} />
        <div className="month-nav">
          <button onClick={() => setMonthIndex((index) => index - 1)} aria-label="Previous month">
            ←
          </button>
          <strong>{month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong>
          <button onClick={() => setMonthIndex((index) => index + 1)} aria-label="Next month">
            →
          </button>
        </div>
      </div>
      {view === "Month" ? (
        <MonthView month={month} events={events} setDetail={setDetail} />
      ) : (
        <section className="panel content-panel">
          <div className="panel-head">
            <div>
              <h2>Team agenda</h2>
              <p>Upcoming events and linked work.</p>
            </div>
          </div>
          <div className="schedule-list">
            {events.map((e, i) => (
              <button className="schedule-row" key={e.id} onClick={() => setDetail(e)}>
                <div className="date-block">
                  <strong>{eventDay(e).getDate()}</strong>
                  <small>{eventDay(e).toLocaleDateString(undefined, { month: "short" })}</small>
                </div>
                <span className="icon-box">
                  <Icon
                    name={
                      e.type === "Tournament"
                        ? "calendar"
                        : e.type === "Scrimmage"
                          ? "users"
                          : "clock"
                    }
                  />
                </span>
                <span className="row-main">
                  <Badge tone={e.type}>{e.type}</Badge>
                  <strong>{e.name}</strong>
                  <small>
                    {e.date} · {e.place}
                  </small>
                </span>
                <time>{e.time}</time>
                <Icon name="chevron" />
              </button>
            ))}
          </div>
        </section>
      )}
      {detail && (
        <EventDetail
          event={detail}
          role={role}
          onClose={() => setDetail(null)}
          setModal={setModal}
        />
      )}
    </div>
  );
}

function eventDay(e: TeamEvent) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return new Date(e.date + "T12:00:00");
  return new Date(2025, 9, e.id === 1 ? 8 : e.id === 2 ? 12 : 25);
}
function MonthView({
  month,
  events,
  setDetail,
}: {
  month: Date;
  events: TeamEvent[];
  setDetail: (e: TeamEvent) => void;
}) {
  const first = month.getDay(),
    count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <section className="panel calendar-panel">
      <div className="weekdays">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {Array.from({ length: 7 * Math.ceil((first + count) / 7) }, (_, i) => {
          const date = new Date(month.getFullYear(), month.getMonth(), i - first + 1);
          return (
            <div
              key={i}
              className={"calendar-day " + (date.getMonth() === month.getMonth() ? "" : "outside")}
            >
              <span>{date.getDate()}</span>
              {events
                .filter((e) => eventDay(e).toDateString() === date.toDateString())
                .map((e) => (
                  <button
                    key={e.id}
                    className={"cal-event " + e.type.toLowerCase()}
                    onClick={() => setDetail(e)}
                  >
                    {e.time} · {e.name}
                  </button>
                ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function EventDetail({
  event,
  role,
  onClose,
  setModal,
}: {
  event: TeamEvent;
  role: Role;
  onClose: () => void;
  setModal: (s: string) => void;
}) {
  return (
    <Modal title={event.name} onClose={onClose} wide>
      <div className="event-detail">
        <div className="event-summary">
          <Badge tone={event.type}>{event.type}</Badge>
          <p>
            <Icon name="calendar" />
            {event.date} · {event.time}
            {event.end && `–${event.end}`}
          </p>
          <p>
            <Icon name="users" />
            {event.place}
          </p>
        </div>
        {event.type === "Tournament" ? (
          <>
            <div className="tournament-meta">
              <div>
                <small>Captains’ meeting</small>
                <strong>Friday · 7:00 PM</strong>
              </div>
              <div>
                <small>Witness selections</small>
                <strong>Due 30 min before round</strong>
              </div>
              <div>
                <small>Call order</small>
                <strong>Defense first</strong>
              </div>
            </div>
            <h3>Weekend rounds</h3>
            {[
              ["Round 1", "Plaintiff", "Midlands A", "Courtroom 204"],
              ["Round 2", "Defense", "To be confirmed", "To be confirmed"],
              ["Round 3", "Defense", "Carolina Tech", "Courtroom 311"],
            ].map((r, i) => (
              <div className="round" key={r[0]}>
                <span className="round-num">{i + 1}</span>
                <div>
                  <strong>
                    {r[0]} · {r[1]}
                  </strong>
                  <p>
                    Opponent: {r[2]} · {r[3]}
                  </p>
                  <small>Attorneys: Jules Rivera, Maya Chen · Timekeeper: Taylor Chen</small>
                </div>
                <Button
                  variant="quiet"
                  onClick={() => {
                    onClose();
                    setModal("lineup");
                  }}
                >
                  View lineup
                </Button>
              </div>
            ))}
          </>
        ) : (
          <>
            <h3>{event.type === "Scrimmage" ? "Scrimmage plan" : "Event details"}</h3>
            <div className="detail-grid">
              <div>
                <small>Opponent</small>
                <strong>To be confirmed</strong>
              </div>
              <div>
                <small>Side</small>
                <strong>Defense</strong>
              </div>
              <div>
                <small>Lineup</small>
                <strong>Jules · Maya · Alex</strong>
              </div>
              <div>
                <small>Debrief</small>
                <strong>Immediately after</strong>
              </div>
            </div>
          </>
        )}
        {role === "Captain" && (
          <div className="modal-actions">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button
              onClick={() => {
                onClose();
                setModal("editEvent|" + event.id);
              }}
            >
              Edit event
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Team({
  role,
  tab,
  setTab,
  roles,
  setModal,
  notify,
}: {
  role: Role;
  tab: string;
  setTab: (s: string) => void;
  roles: TrialRole[];
  setModal: (s: string) => void;
  notify: (s: string) => void;
}) {
  const [lineSide, setLineSide] = useState("Defense");
  const members = useMembers().map((m) => [
    m["Full name"],
    m["Account permission"],
    roles
      .filter((r) => r.person === m["Full name"])
      .map((r) => r.duty)
      .join(" · "),
    m.id,
  ]);
  return (
    <div className="container page">
      <PageIntro
        eyebrow={`${role} workspace`}
        title="Team"
        body="Membership, permissions, and side-specific trial responsibilities."
        action={
          role === "Captain" && tab === "Roster" ? (
            <Button onClick={() => setModal("member")}>
              <Icon name="plus" /> Add member
            </Button>
          ) : undefined
        }
      />
      <Tabs tabs={["Roster", "Trial roles"]} active={tab} setActive={setTab} />
      {tab === "Roster" ? (
        <section className="panel content-panel">
          <div className="panel-head">
            <div>
              <h2>Roster</h2>
              <p>Account permission is separate from competition responsibility.</p>
            </div>
          </div>
          <div className="roster-list">
            {members.map((m, i) => (
              <div className="roster-row" key={m[0]}>
                <span className="avatar">
                  {m[0]
                    .split(" ")
                    .map((x) => x[0])
                    .join("")}
                </span>
                <span className="row-main">
                  <strong>{m[0]}</strong>
                  <small>{m[2]}</small>
                </span>
                <Badge tone={m[1]}>{m[1]}</Badge>
                <span className="active-label">
                  <i /> Active
                </span>
                {role === "Captain" && (
                  <button
                    className="icon-button"
                    onClick={() => setModal("manageMember|" + m[3])}
                    aria-label={`Manage ${m[0]}`}
                  >
                    <Icon name="chevron" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {role !== "Captain" && (
            <div className="permission-note">
              <Icon name="users" /> Only captains can add or remove members.
            </div>
          )}
        </section>
      ) : (
        <section className="panel content-panel">
          <div className="panel-head">
            <div>
              <h2>{lineSide} lineup</h2>
              <p>
                Attorney, witness, timekeeper, and cross-writing assignments for the current round.
              </p>
            </div>
            {role === "Captain" && (
              <Button onClick={() => setModal("role")}>
                <Icon name="plus" /> Assign role
              </Button>
            )}
          </div>
          <div className="side-switch standalone">
            {["Plaintiff", "Defense"].map((s) => (
              <button
                key={s}
                className={lineSide === s ? "active" : ""}
                onClick={() => setLineSide(s)}
              >
                {s}
              </button>
            ))}
          </div>
          <div className="role-list">
            {roles
              .filter((r) => r.side === lineSide)
              .map((r) => (
                <div className="role-row" key={`${r.person}-${r.duty}`}>
                  <span className="avatar">
                    {r.person
                      .split(" ")
                      .map((x) => x[0])
                      .join("")}
                  </span>
                  <span className="row-main">
                    <strong>{r.person}</strong>
                    <small>{r.duty}</small>
                  </span>
                  {r.crosses?.length ? (
                    <button className="cross-count-button" onClick={() => setModal("crosses")}>
                      <Icon name="scale" />
                      <span>
                        <small>Crosses to write</small>
                        <strong>{r.crosses.length} assigned</strong>
                      </span>
                      <span className="cross-count">{r.crosses.length}</span>
                    </button>
                  ) : (
                    <button className="reference">
                      <Icon name="filepen" />
                      {r.document}
                    </button>
                  )}
                  {role === "Captain" && (
                    <button className="text-button" onClick={() => setModal("role")}>
                      Change
                    </button>
                  )}
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}

function AssignmentForm({
  onClose,
  onSave,
  defaultWork,
}: {
  defaultWork?: string;
  onClose: () => void;
  onSave: (a: Assignment) => void;
}) {
  const members = useMembers();
  const work = useRecords("document");
  const [title, setTitle] = useState("");
  const [member, setMember] = useState("Maya Chen");
  const [deadline, setDeadline] = useState("");
  const [instructions, setInstructions] = useState(
    "Tighten the impeachment sequence and add packet citations.",
  );
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title || !deadline) return;
    const v = valuesOf(e.currentTarget as HTMLFormElement);
    onSave({
      id: Date.now(),
      title,
      assignee: member,
      due: new Date(deadline).toLocaleString(),
      status: new Date(deadline).getTime() < Date.now() ? "Overdue" : "Open",
      link: v.work,
      instructions,
      event: v.event,
      deadline,
    });
  };
  return (
    <Modal title="Create assignment" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Title">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Instructions">
          <textarea
            required
            rows={4}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
        </Field>
        <div className="two-col">
          <Field label="Team member">
            <select value={member} onChange={(e) => setMember(e.target.value)}>
              {members.map((m) => (
                <option key={m.id}>{m["Full name"]}</option>
              ))}
            </select>
          </Field>
          <Field label="Due date and time">
            <input
              required
              type="datetime-local"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </Field>
        </div>
        <div className="two-col">
          <Field label="Optional event">
            <select name="event">
              <option>Defense run-through</option>
              <option>No linked event</option>
            </select>
          </Field>
          <Field label="Linked work">
            <select name="work" defaultValue={defaultWork ?? "Morgan cross"}>
              <option>Case law exercise</option>
              {[...docs.map((d) => d.title), ...work.map((r) => r["Document title"])].map(
                (name) => (
                  <option key={name}>{name}</option>
                ),
              )}
              <option>Hearsay drill</option>
              <option>Foundations quiz</option>
            </select>
          </Field>
        </div>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Create assignment</Button>
        </div>
      </form>
    </Modal>
  );
}

function EventForm({ onClose, onSave }: { onClose: () => void; onSave: (e: TeamEvent) => void }) {
  const [name, setName] = useState("");
  const [type, setType] = useState<TeamEvent["type"]>("Practice");
  const [date, setDate] = useState("2025-10-15");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = valuesOf(e.currentTarget as HTMLFormElement);
    onSave({
      id: Date.now(),
      name,
      type,
      date,
      time: v.start,
      end: v.end,
      place: [v.building, v.room].filter(Boolean).join(" · "),
      assignment: v.assignment,
    });
  };
  return (
    <Modal title="Add team event" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Event name">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Event name"
          />
        </Field>
        <div className="two-col">
          <Field label="Type">
            <select value={type} onChange={(e) => setType(e.target.value as TeamEvent["type"])}>
              <option>Practice</option>
              <option>Scrimmage</option>
              <option>Tournament</option>
              <option>Other</option>
            </select>
          </Field>
          <Field label="Date">
            <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <div className="two-col">
          <Field label="Start time">
            <input required type="time" name="start" defaultValue="18:00" />
          </Field>
          <Field label="End time">
            <input required type="time" name="end" defaultValue="19:30" />
          </Field>
        </div>
        <div className="two-col">
          <Field label="Venue / building">
            <input name="building" defaultValue="School of Law" />
          </Field>
          <Field label="Room">
            <input name="room" defaultValue="204" />
          </Field>
        </div>
        <Field label="Linked assignment (deadline remains separate)">
          <select name="assignment">
            <option>No linked assignment</option>
            <option>Revise Morgan cross</option>
          </select>
        </Field>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add event</Button>
        </div>
      </form>
    </Modal>
  );
}

function ReviewModal({
  title,
  onClose,
  lineup = false,
}: {
  title: string;
  onClose: () => void;
  lineup?: boolean;
}) {
  return (
    <Modal title={title} onClose={onClose} wide>
      {lineup ? (
        <div className="review-modal-list">
          <div>
            <span className="icon-box">
              <Icon name="mic" />
            </span>
            <span>
              <small>Opening and Morgan direct</small>
              <strong>Jules Rivera</strong>
            </span>
            <Badge>Attorney</Badge>
          </div>
          <div>
            <span className="icon-box">
              <Icon name="scale" />
            </span>
            <span>
              <small>Morgan cross and closing</small>
              <strong>Maya Chen</strong>
            </span>
            <Badge>Attorney</Badge>
          </div>
          <div>
            <span className="icon-box">
              <Icon name="users" />
            </span>
            <span>
              <small>Morgan Bell</small>
              <strong>Alex Reed</strong>
            </span>
            <Badge>Witness</Badge>
          </div>
          <div>
            <span className="icon-box">
              <Icon name="clock" />
            </span>
            <span>
              <small>Round timing</small>
              <strong>Taylor Chen</strong>
            </span>
            <Badge>Timekeeper</Badge>
          </div>
        </div>
      ) : (
        <div className="review-modal-list">
          <div>
            <span className="avatar">MC</span>
            <span>
              <strong>Maya Chen</strong>
              <small>2 of 2 correct · Submitted today at 3:42 PM</small>
            </span>
            <Badge tone="Completed">100%</Badge>
          </div>
          <div>
            <span className="avatar">AR</span>
            <span>
              <strong>Alex Reed</strong>
              <small>1 of 2 correct · Submitted today at 4:08 PM</small>
            </span>
            <Badge tone="Submitted">50%</Badge>
          </div>
          <div>
            <span className="avatar">TC</span>
            <span>
              <strong>Taylor Chen</strong>
              <small>Not started · Due Friday at 5:00 PM</small>
            </span>
            <Badge tone="Open">Pending</Badge>
          </div>
        </div>
      )}
      <div className="modal-actions">
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}

function CrossAssignmentsModal({
  onClose,
  notify,
}: {
  onClose: () => void;
  notify: (s: string) => void;
}) {
  const witnesses = ["Morgan Bell", "Priya Shah", "Devon Brooks", "Casey Monroe", "Riley Hart"];
  const [attorney, setAttorney] = useState("Maya Chen");
  const [selected, setSelected] = useState(["Morgan Bell", "Casey Monroe"]);
  const toggle = (witness: string) =>
    setSelected((current) =>
      current.includes(witness)
        ? current.filter((item) => item !== witness)
        : [...current, witness],
    );
  return (
    <Modal title="Crosses assigned to write" onClose={onClose} wide>
      <form
        className="form-grid"
        onSubmit={(event) => {
          event.preventDefault();
          onClose();
          notify(`${selected.length} cross drafts assigned to ${attorney}`);
        }}
      >
        <div className="cross-assignment-intro">
          <span className="icon-box">
            <Icon name="scale" />
          </span>
          <div>
            <strong>Assign every cross this attorney will prepare</strong>
            <p>
              These writing assignments are separate from who performs the cross in a particular
              tournament round.
            </p>
          </div>
        </div>
        <Field label="Attorney">
          <select value={attorney} onChange={(event) => setAttorney(event.target.value)}>
            <option>Maya Chen</option>
            <option>Jules Rivera</option>
            <option>Taylor Chen</option>
          </select>
        </Field>
        <fieldset className="cross-picker">
          <legend>Witness crosses to write</legend>
          {witnesses.map((witness) => (
            <label className={selected.includes(witness) ? "selected" : ""} key={witness}>
              <input
                type="checkbox"
                checked={selected.includes(witness)}
                onChange={() => toggle(witness)}
              />
              <span className="avatar small">
                {witness
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </span>
              <span>
                <strong>{witness}</strong>
                <small>
                  {witness === "Morgan Bell" ||
                  witness === "Priya Shah" ||
                  witness === "Devon Brooks"
                    ? "Plaintiff witness"
                    : "Defense witness"}
                </small>
              </span>
              <Badge tone={selected.includes(witness) ? "In progress" : "neutral"}>
                {selected.includes(witness) ? "Assigned" : "Available"}
              </Badge>
            </label>
          ))}
        </fieldset>
        <div className="modal-actions">
          <span className="selection-count">{selected.length} crosses selected</span>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!selected.length}>
            Save assignments
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const formSpecs: Record<string, [string, string, string[]]> = {
  member: ["member", "Add team member", ["Full name", "University email", "Account permission"]],
  manageMember: ["member", "Manage team member", ["Full name", "Account permission"]],
  caseType: ["caseType", "Case type", ["Case type"]],
  prong: [
    "prong",
    "Case prong",
    ["Claim or charge", "Prong name", "Wording", "Linked packet support", "Relevant witness"],
  ],
  agenda: [
    "agenda",
    "Practice agenda",
    ["Practice goal", "Date", "Start time", "End time", "Building", "Room"],
  ],
  document: [
    "document",
    "Create attorney document",
    ["Document title", "Document type", "Side", "Assignee", "Witness"],
  ],
  crossAssignment: [
    "crossAssignment",
    "Assign cross examination",
    [
      "Witness",
      "Called by",
      "Primary attorney",
      "Supporting attorney",
      "Cross topics",
      "Linked draft",
    ],
  ],
};
function RecordForm({
  kind,
  target,
  onClose,
  notify,
}: {
  kind: string;
  target?: string;
  onClose: () => void;
  notify: (s: string) => void;
}) {
  const store = useContext(Workspace);
  const [collection, title, fields] = formSpecs[kind];
  const initial = store.records[collection]?.find((r) => r.id === (target ?? "current"));
  return (
    <SimpleForm
      title={title}
      fields={fields}
      initial={initial}
      button="Save"
      onClose={onClose}
      onSave={(v) => {
        if (
          collection === "document" &&
          [
            ...docs.map((d) => d.title),
            ...(store.records.document ?? []).map((r) => r["Document title"]),
          ].includes(v["Document title"])
        ) {
          notify("Choose a unique document title");
          return;
        }
        if (
          collection === "member" &&
          (store.records.member ?? []).some(
            (r) => r.id !== target && r["Full name"] === v["Full name"],
          )
        ) {
          notify("This member is already on the roster");
          return;
        }
        store.save(collection, {
          ...initial,
          ...v,
          id: target ?? (["caseType", "agenda"].includes(kind) ? "current" : crypto.randomUUID()),
        });
        onClose();
        notify("Changes saved");
      }}
      onRemove={
        target &&
        (collection === "prong" ||
          (collection === "member" && initial?.["Full name"] !== "Jules Rivera"))
          ? () => {
              if (window.confirm("Remove this entry?")) {
                store.remove(collection, target);
                onClose();
              }
            }
          : undefined
      }
    />
  );
}
function SimpleForm({
  title,
  button,
  fields,
  initial,
  onRemove,
  onClose,
  onSave,
}: {
  initial?: Values;
  onRemove?: () => void;
  title: string;
  button: string;
  fields: string[];
  onClose: () => void;
  onSave: (v: Values) => void;
}) {
  const members = useMembers().map((m) => m["Full name"]);
  const selectOptions: Record<string, string[]> = {
    Category: ["Witness statement", "Exhibit", "Pleading", "Authority"],
    "Account permission": ["Member", "Captain"],
    "Membership status": ["Active", "Inactive", "Remove from team"],
    "Case type": ["Civil", "Criminal"],
    "Document type": ["Direct", "Cross", "Opening", "Closing", "Pretrial"],
    Side: ["Defense", "Plaintiff"],
    Assignee: members,
    Witness: ["Morgan Bell", "Jordan Ellis", "Not applicable"],
    "Called by": ["Plaintiff", "Defense"],
    "Primary attorney": ["Maya Chen", "Jules Rivera", "Taylor Chen", "Alex Reed"],
    "Supporting attorney": ["Jules Rivera", "Maya Chen", "Taylor Chen", "Alex Reed"],
    "Linked draft": ["Morgan cross", "Priya cross", "Devon cross", "Casey cross", "Riley cross"],
    "Event type": ["Practice", "Scrimmage", "Tournament", "Other"],
    "Relevant witness": ["Morgan Bell", "Jordan Ellis", "No witness"],
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(valuesOf(e.currentTarget));
        }}
      >
        {fields.map((f, i) => (
          <Field label={f} key={f}>
            {selectOptions[f] ? (
              <select name={f} defaultValue={initial?.[f]}>
                {selectOptions[f].map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            ) : f === "Wording" ||
              f === "Practice goal" ||
              f === "Linked packet support" ||
              f === "Cross topics" ? (
              <textarea name={f} defaultValue={initial?.[f]} required rows={3} placeholder={f} />
            ) : (
              <input
                name={f}
                defaultValue={initial?.[f]}
                required={i < 2}
                type={
                  f.includes("email")
                    ? "email"
                    : f === "Date"
                      ? "date"
                      : f.includes("time")
                        ? "time"
                        : "text"
                }
                placeholder={f}
              />
            )}
          </Field>
        ))}
        {title.includes("Upload") && (
          <Field label="File">
            <input required type="file" accept=".pdf,.doc,.docx" />
          </Field>
        )}
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {onRemove && (
            <Button variant="quiet" onClick={onRemove}>
              Remove entry
            </Button>
          )}
          <Button type="submit">{button}</Button>
        </div>
      </form>
    </Modal>
  );
}

function RoleForm({ onClose, onSave }: { onClose: () => void; onSave: (r: TrialRole) => void }) {
  const [person, setPerson] = useState("Maya Chen");
  const members = useMembers();
  const [roleType, setRoleType] = useState("Attorney");
  const [duty, setDuty] = useState("Jordan cross");
  const [crosses, setCrosses] = useState(["Morgan Bell"]);
  const toggleCross = (witness: string) =>
    setCrosses((current) =>
      current.includes(witness)
        ? current.filter((item) => item !== witness)
        : [...current, witness],
    );
  return (
    <Modal title="Assign trial role" onClose={onClose}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            person,
            side: valuesOf(e.currentTarget).side,
            duty,
            document: valuesOf(e.currentTarget).doc,
            crosses: roleType === "Attorney" ? crosses : undefined,
          });
        }}
      >
        <Field label="Team member">
          <select value={person} onChange={(e) => setPerson(e.target.value)}>
            {members.map((m) => (
              <option key={m.id}>{m["Full name"]}</option>
            ))}
          </select>
        </Field>
        <div className="two-col">
          <Field label="Competition role">
            <select
              value={roleType}
              onChange={(e) => {
                setRoleType(e.target.value);
                if (e.target.value === "Witness") setDuty("Witness performer");
                if (e.target.value === "Timekeeper") setDuty("Round timekeeper");
              }}
            >
              <option>Attorney</option>
              <option>Witness</option>
              <option>Timekeeper</option>
            </select>
          </Field>
          <Field label="Side">
            <select name="side">
              <option>Defense</option>
              <option>Plaintiff</option>
            </select>
          </Field>
        </div>
        <Field label="Competition responsibility">
          <input required value={duty} onChange={(e) => setDuty(e.target.value)} />
        </Field>
        {roleType === "Attorney" ? (
          <fieldset className="compact-cross-picker">
            <legend>Crosses assigned to write</legend>
            {["Morgan Bell", "Priya Shah", "Devon Brooks", "Casey Monroe", "Riley Hart"].map(
              (witness) => (
                <label className={crosses.includes(witness) ? "selected" : ""} key={witness}>
                  <input
                    type="checkbox"
                    checked={crosses.includes(witness)}
                    onChange={() => toggleCross(witness)}
                  />
                  {witness}
                </label>
              ),
            )}
          </fieldset>
        ) : (
          <div className="role-restriction">
            <Icon name={roleType === "Witness" ? "users" : "clock"} />
            <span>
              <strong>No cross-writing assignments</strong>
              <small>
                {roleType}s cannot be assigned cross drafts. Change the competition role to Attorney
                to enable them.
              </small>
            </span>
          </div>
        )}
        <Field label="Primary linked document">
          <select name="doc">
            <option>{duty}</option>
            <option>
              {roleType === "Witness"
                ? "Witness prep"
                : roleType === "Timekeeper"
                  ? "Round timing sheet"
                  : "Defense opening"}
            </option>
          </select>
        </Field>
        <div className="modal-actions">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Assign role</Button>
        </div>
      </form>
    </Modal>
  );
}

function QuizBuilder({
  onClose,
  notify,
  target,
}: {
  onClose: () => void;
  notify: (s: string) => void;
  target?: string;
}) {
  const store = useContext(Workspace);
  const quiz = useRecords("quiz").find((q) => q.id === target);
  const members = useMembers();
  return (
    <Modal title={quiz ? "Edit quiz" : "Create quiz"} onClose={onClose}>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          const v = valuesOf(e.currentTarget);
          const choices = v.Choices.split("\n")
            .map((t) => t.trim())
            .filter(Boolean);
          if (
            choices.length < 2 ||
            new Set(choices).size !== choices.length ||
            Number(v.Correct) > choices.length
          ) {
            notify("Enter distinct choices and a valid correct answer number");
            return;
          }
          store.save("quiz", {
            ...v,
            Choices: choices.join("\n"),
            id: target ?? crypto.randomUUID(),
          });
          onClose();
          notify("Quiz saved");
        }}
      >
        <Field label="Title">
          <input required name="Title" defaultValue={quiz?.Title} />
        </Field>
        <Field label="Topic">
          <select name="Topic" defaultValue={quiz?.Topic}>
            <option>Objections</option>
            <option>Case law</option>
          </select>
        </Field>
        {["Question", "Choices", "Correct", "Explanation"].map((k, i) => (
          <Field
            key={k}
            label={
              [
                "Multiple choice question",
                "Answer choices, one per line",
                "Correct answer number",
                "Short answer question",
              ][i]
            }
          >
            {k === "Choices" ? (
              <textarea required name={k} defaultValue={quiz?.[k]} />
            ) : (
              <input
                required
                type={k === "Correct" ? "number" : "text"}
                min="1"
                name={k}
                defaultValue={quiz?.[k]}
              />
            )}
          </Field>
        ))}
        <Field label="Assign to">
          <select name="Assignee" defaultValue={quiz?.Assignee}>
            <option>Entire team</option>
            {members.map((m) => (
              <option key={m.id}>{m["Full name"]}</option>
            ))}
          </select>
        </Field>
        <Field label="Deadline">
          <input required type="datetime-local" name="Deadline" defaultValue={quiz?.Deadline} />
        </Field>
        <Button type="submit">Save quiz</Button>
      </form>
    </Modal>
  );
}
function UploadMaterial({
  onClose,
  notify,
}: {
  onClose: () => void;
  notify: (msg: string) => void;
}) {
  const store = useContext(Workspace);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Upload packet material" onClose={onClose}>
      <form
        className="form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const file = form.get("file") as File;
          setBusy(true);
          try {
            const url = await new Promise<string>((resolve, reject) => {
              const r = new FileReader();
              r.onload = () => resolve(String(r.result));
              r.onerror = reject;
              r.readAsDataURL(file);
            });
            const item = {
              id: crypto.randomUUID(),
              Title: String(form.get("title")),
              Category: String(form.get("category")),
              filename: file.name,
              url,
            };
            const next = { ...store.records, material: [...(store.records.material ?? []), item] };
            localStorage.setItem("cockymock-workspace-v2", JSON.stringify(next));
            store.save("material", item);
            onClose();
            notify("Packet material added");
          } catch {
            notify("Browser storage is full or the file could not be read. Try a smaller file.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Document name">
          <input required name="title" />
        </Field>
        <Field label="Category">
          <select name="category">
            {["Witness statement", "Exhibit", "Pleading", "Authority", "Special instructions"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </Field>
        <Field label="Document">
          <input required type="file" name="file" accept=".pdf,.doc,.docx,.txt" />
        </Field>
        <Button disabled={busy} type="submit">
          {busy ? "Saving…" : "Upload document"}
        </Button>
      </form>
    </Modal>
  );
}
