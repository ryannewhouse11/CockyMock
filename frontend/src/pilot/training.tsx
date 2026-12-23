import { GraduationCap, ListPlus, Import, History, CircleCheck, Target } from "lucide-react";
import { useState, useEffect } from "react";
import { api } from "./api";
import { date, form, options } from "./planning";
import type { Context } from "./tools";
type Question = {
  type: string;
  prompt: string;
  choices: string[];
  answers: string[];
  explanation: string;
  rule: string;
  points: number;
};
type SetRow = {
  id: string;
  title: string;
  private: boolean;
  questions: Question[];
  state: string;
  minutes: number;
  attempt_limit: number;
  size: number;
  shuffle: boolean;
  assigned: string[];
};
type Attempt = {
  id: string;
  quiz: string;
  title: string;
  person: string;
  started: string;
  finished: string;
  score: number | null;
  review: Question[];
  responses: string[];
  marks: number[];
  feedback: string;
};
type Practice = { quizzes: SetRow[]; attempts: Attempt[] };
type Session = { items: Question[]; id: string; title: string; minutes: number; started: string };
export function Training({ root, run, plan, captain, name, links }: Context) {
  const [level, hint] = useState(0);
  const [data, set] = useState<Practice>(),
    [session, start] = useState<Session>(),
    [seconds, tick] = useState(0),
    [copy, duplicate] = useState<SetRow>(),
    [size, count] = useState(1),
    [card, flip] = useState(0);
  const staff = captain || plan.executive;
  async function load() {
    set(await api(root));
  }
  useEffect(() => {
    run(load);
  }, [root]);
  useEffect(() => {
    if (!session?.minutes) return;
    const update = () =>
      tick(
        Math.max(
          0,
          Math.ceil((Date.parse(session.started) - Date.now()) / 1000) + 60 * session.minutes,
        ),
      );
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [session]);
  if (!data) return <p>Loading practice sets…</p>;
  if (session)
    return (
      <form
        className="flow"
        onSubmit={(e) => {
          const f = form(e);
          run(async () => {
            await api(root + "/submit/" + session.id, {
              responses: session.items.map((_, i) => f[i] || ""),
            });
            start(undefined);
            await load();
          });
        }}
      >
        <h3>{session.title}</h3>
        {!!session.minutes && (
          <strong role="timer">
            {seconds
              ? Math.floor(seconds / 60) + "m " + (seconds % 60) + "s left"
              : "Time expired. Submit to close this attempt for zero credit."}
          </strong>
        )}
        {session.items.map((q, i) => (
          <article key={i}>
            <label>
              {i + 1}. {q.prompt} · {q.points} pts
              {q.choices.length ? (
                <select name={String(i)}>
                  <option value="">Select an answer</option>
                  {q.choices.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              ) : (
                <textarea name={String(i)} />
              )}
            </label>
          </article>
        ))}
        <button className="primary">Submit answers</button>
      </form>
    );
  const completed = data.attempts.filter((a) => a.finished && a.score !== null);
  const scores = (id: string) => completed.filter((a) => a.person === id);
  const ranking = staff
    ? plan.roster
        .map((p) => {
          const rows = scores(p.id).filter((a) =>
            data.quizzes.some((q) => q.id === a.quiz && !q.private),
          );
          return {
            person: p.name,
            count: rows.length,
            mean: rows.reduce((sum, a) => sum + Number(a.score), 0) / Math.max(1, rows.length),
          };
        })
        .filter((p) => p.count)
        .sort((a, b) => b.mean - a.mean)
    : [];
  const missed = new Map<string, number>();
  for (const a of scores(plan.me).slice(0, 10))
    a.review.forEach((q, i) => {
      if ((a.marks?.[i] || 0) < q.points) {
        const key = q.rule || a.title;
        missed.set(key, (missed.get(key) || 0) + 1);
      }
    });
  const active = links[card % Math.max(links.length, 1)];
  return (
    <>
      <div className="studyStats noPrint">
        <div>
          <GraduationCap />
          <span>
            Practice sets<strong>{data.quizzes.length}</strong>
          </span>
        </div>
        <div>
          <CircleCheck />
          <span>
            My graded attempts<strong>{scores(plan.me).length}</strong>
          </span>
        </div>
        <div>
          <Target />
          <span>
            Topics to review<strong>{missed.size}</strong>
          </span>
        </div>
      </div>
      {missed.size > 0 && (
        <article>
          <h3>Review next</h3>
          <p>Most missed in your last ten graded attempts</p>
          {Array.from(missed)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([k, n]) => (
              <p key={k}>
                {k} · {n} to review
              </p>
            ))}
        </article>
      )}
      {ranking.length > 0 && (
        <details className="panel">
          <summary>Team rankings · captain and executive access</summary>
          <p>Average of graded team attempts</p>
          {ranking.map((r, i) => (
            <p key={i}>
              {i + 1}. {r.person} · {r.mean.toFixed(1)}% · {r.count} attempts
            </p>
          ))}
        </details>
      )}
      {active && (
        <details className="panel">
          <summary>
            Recall from highlights · {(card % links.length) + 1} of {links.length}
          </summary>
          <p>{active.label}</p>
          <blockquote>
            {active.quote
              .split(/\s+/)
              .map((word, i) =>
                level === 3 || (level > 0 && i % (level === 1 ? 4 : 2) === 0) ? word : "____",
              )
              .join(" ")}
          </blockquote>
          {level === 3 && <p>{active.note}</p>}
          <button onClick={() => hint((level + 1) % 4)}>
            {["Hint", "Show half", "Show testimony", "Hide testimony"][level]}
          </button>
          <button
            onClick={() => {
              hint(0);
              flip(card + 1);
            }}
          >
            Next card
          </button>
        </details>
      )}
      <details className="panel noPrint">
        <summary>
          <Import size={17} />
          Import human-authored questions
        </summary>
        <form
          onSubmit={(e) => {
            const f = form(e);
            run(async () => {
              const questions = f.rows
                .trim()
                .split(/\r?\n/)
                .map((row, i) => {
                  const [prompt, answer, rule = "", explanation = ""] = row
                    .split("\t")
                    .map((s) => s.trim());
                  if (!prompt || !answer)
                    throw Error("Check the prompt and answer on row " + (i + 1));
                  return {
                    type: "Short",
                    prompt,
                    answers: answer.split("|"),
                    choices: [],
                    rule,
                    explanation,
                    points: 1,
                  };
                });
              if (questions.length > 200) throw Error("Import up to 200 rows at a time.");
              duplicate({
                id: crypto.randomUUID(),
                title: f.importTitle,
                private: true,
                questions,
                state: "Draft",
                minutes: 0,
                attempt_limit: 0,
                size: questions.length,
                shuffle: false,
                assigned: [],
              });
              count(questions.length);
            });
          }}
        >
          <label>
            Title
            <input name="importTitle" required />
          </label>
          <label>
            Paste spreadsheet rows without headers, with columns for prompt, answer, optional rule
            and explanation
            <textarea name="rows" required />
          </label>
          <button>Preview questions</button>
        </form>
      </details>
      <details className="panel noPrint" key={copy?.id || "new"} open={!!copy}>
        <summary>
          <ListPlus size={17} />
          {copy ? "Create a revised copy" : "Create practice set"}
        </summary>
        <form
          onSubmit={(e) => {
            const el = e.currentTarget,
              f = form(e),
              fields = new FormData(el);
            const split = (x: string) =>
              x
                .split("|")
                .map((a) => a.trim())
                .filter(Boolean);
            const questions = Array.from({ length: size }, (_, i) => ({
              type: f["type" + i],
              prompt: f["prompt" + i],
              choices: f["type" + i] === "Boolean" ? ["True", "False"] : split(f["choices" + i]),
              answers: split(f["answers" + i]),
              explanation: f["explanation" + i],
              rule: f["rule" + i],
              points: +f["points" + i],
            }));
            run(async () => {
              await api(root, {
                title: f.title,
                personal: !f.team,
                publish: !!f.publish,
                assigned: f.team ? fields.getAll("assigned") : [],
                minutes: +f.minutes,
                limit: +f.limit,
                shuffle: !!f.shuffle,
                questions,
              });
              el.reset();
              duplicate(undefined);
              count(1);
              await load();
            });
          }}
        >
          <label>
            Set title
            <input required name="title" defaultValue={copy?.title} />
          </label>
          {staff && (
            <>
              <label>
                <input name="team" type="checkbox" defaultChecked={copy && !copy.private} /> Share
                with team
              </label>
              <label>
                Assign to specific members or leave empty for everyone on the team
                <select multiple name="assigned" defaultValue={copy?.assigned}>
                  {options(plan)}
                </select>
              </label>
            </>
          )}
          <div className="pair">
            <label>
              Minutes · 0 for unlimited
              <input
                name="minutes"
                type="number"
                min="0"
                max="300"
                defaultValue={copy?.minutes || 0}
              />
            </label>
            <label>
              Attempt limit · 0 for unlimited
              <input
                name="limit"
                type="number"
                min="0"
                max="100"
                defaultValue={copy?.attempt_limit || 0}
              />
            </label>
          </div>
          <label>
            <input type="checkbox" name="shuffle" defaultChecked={copy?.shuffle} /> Shuffle
            questions
          </label>
          <p>
            Separate choices or accepted answers with |. Use True or False for Boolean questions.
            For matching, enter one prompt per pair and repeat the answer bank. Objections require a
            rule and explanation.
          </p>
          {Array.from({ length: size }, (_, i) => {
            const q = copy?.questions[i];
            return (
              <fieldset key={i} className="flow">
                <legend>Question {i + 1}</legend>
                <label>
                  Format
                  <select name={"type" + i} defaultValue={q?.type}>
                    {[
                      "Short",
                      "Choice",
                      "Boolean",
                      "Matching",
                      "Written",
                      "Objection",
                      "Flashcard",
                    ].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                {(["prompt", "choices", "answers", "rule", "explanation"] as const).map((k) => {
                  const v = q?.[k];
                  return (
                    <label key={k}>
                      {k === "answers"
                        ? "Answers or grading rubric"
                        : k[0].toUpperCase() + k.slice(1)}
                      <textarea
                        required={["prompt", "answers"].includes(k)}
                        name={k + i}
                        defaultValue={Array.isArray(v) ? v.join("|") : v}
                      />
                    </label>
                  );
                })}
                <label>
                  Points
                  <input
                    name={"points" + i}
                    type="number"
                    min="1"
                    max="100"
                    required
                    defaultValue={q?.points || 1}
                  />
                </label>
              </fieldset>
            );
          })}
          <div className="bar">
            <button type="button" disabled={size === 200} onClick={() => count(size + 1)}>
              Add question
            </button>
            {size > 1 && (
              <button type="button" onClick={() => count(size - 1)}>
                Remove last
              </button>
            )}
          </div>
          <label>
            <input name="publish" type="checkbox" defaultChecked /> Publish immediately
          </label>
          <button className="primary">Save practice set</button>
        </form>
      </details>
      <div className="quizShelf">
        {data.quizzes.map((q) => {
          const mine = data.attempts.filter((x) => x.quiz === q.id && x.person === plan.me),
            pending = mine.some((a) => !a.finished);
          return (
            <article key={q.id}>
              <small>
                {q.private ? "Personal" : "Team"} · {q.state} · {q.size}{" "}
                {q.size === 1 ? "question" : "questions"} ·{" "}
                {q.minutes ? q.minutes + " minutes" : "Untimed"}
              </small>
              <h3>{q.title}</h3>
              <div className="bar">
                {q.state === "Published" &&
                  (!q.assigned.length || q.assigned.includes(plan.me)) && (
                    <button
                      className="primary"
                      disabled={!pending && !!q.attempt_limit && mine.length >= q.attempt_limit}
                      onClick={() =>
                        run(async () => start(await api(root + "/" + q.id + "/start", {})))
                      }
                    >
                      {pending ? "Resume attempt" : "Start practice"}
                    </button>
                  )}
                {q.questions && (
                  <>
                    <button
                      onClick={() => {
                        duplicate(q);
                        count(q.size);
                        window.scrollTo(0, 0);
                      }}
                    >
                      Revise a copy
                    </button>
                    {(q.state === "Archived" ? ["Draft"] : ["Published", "Closed", "Archived"])
                      .filter((k) => k !== q.state)
                      .map((k) => (
                        <button
                          key={k}
                          onClick={() =>
                            run(async () => {
                              await api(root + "/" + q.id + "/state/" + k, {});
                              await load();
                            })
                          }
                        >
                          {
                            (
                              {
                                Draft: "Restore draft",
                                Published: "Publish",
                                Closed: "Close",
                                Archived: "Archive",
                              } as Record<string, string>
                            )[k]
                          }
                        </button>
                      ))}
                  </>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <h3>
        <History size={18} /> Attempt history
      </h3>
      {data.attempts
        .filter((a) => a.finished)
        .map((a) => {
          const quiz = data.quizzes.find((q) => q.id === a.quiz),
            grade = quiz?.private || staff;
          return (
            <details className="panel" key={a.id}>
              <summary>
                {a.title} · {name(a.person)} · {date(a.finished)} ·{" "}
                {a.score === null ? "Needs review" : Math.round(a.score) + "%"}
              </summary>
              <p>{a.feedback}</p>
              <form
                onSubmit={(e) => {
                  const f = form(e);
                  run(async () => {
                    await api(root + "/grade/" + a.id, {
                      marks: a.review.map((_, i) => +f[i]),
                      feedback: f.feedback,
                    });
                    await load();
                  });
                }}
              >
                {a.review.map((q, i) => (
                  <article key={i}>
                    <b>{q.prompt}</b>
                    <p>Response · {a.responses?.[i] || "Skipped"}</p>
                    <p>
                      {(a.marks?.[i] || 0) < q.points ? "Review" : "Correct"} ·{" "}
                      {q.answers.join(" / ")}
                    </p>
                    <p>
                      {q.rule} {q.explanation}
                    </p>
                    {grade && (
                      <label>
                        Points out of {q.points}
                        <input
                          type="number"
                          name={String(i)}
                          min={0}
                          max={q.points}
                          required
                          defaultValue={a.marks?.[i] || 0}
                        />
                      </label>
                    )}
                  </article>
                ))}
                {grade && (
                  <>
                    <label>
                      Feedback
                      <textarea name="feedback" defaultValue={a.feedback} />
                    </label>
                    <button>Save grade</button>
                  </>
                )}
              </form>
            </details>
          );
        })}
    </>
  );
}
