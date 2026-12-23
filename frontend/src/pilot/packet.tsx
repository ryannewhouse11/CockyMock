/// <reference types="vite/client" />
import { useState } from "react";
import { api, type Source } from "./api";

type Sheet = { omitted: string; heading: string; content: string; generated: boolean };
async function extract(file: File, progress: (n: string) => void) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const task = pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useWorkerFetch: false,
    disableFontFace: true,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 600) throw Error("Split PDFs longer than 600 pages.");
    const sheets: Sheet[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      progress("Reading page " + n + " of " + doc.numPages);
      const page = await doc.getPage(n);
      const rows: { y: number; parts: { x: number; text: string }[] }[] = [];
      for (const item of (await page.getTextContent()).items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [, , , , x, y] = item.transform;
        let row = rows.find((r) => Math.abs(r.y - y) < 2.8);
        if (!row) {
          row = { y, parts: [] };
          rows.push(row);
        }
        row.parts.push({ x, text: item.str.trim() });
      }
      const lines = rows
        .sort((a, b) => b.y - a.y)
        .map((r) =>
          r.parts
            .sort((a, b) => a.x - b.x)
            .map((i) => i.text)
            .join(" "),
        );
      const heading = lines
        .slice(0, 7)
        .find(
          (l) =>
            /^(?:(?:sworn )?(?:affidavit|statement|deposition|report) (?:of|by) |expert report|complaint$|stipulations$|exhibit [a-z0-9]+\b|answer to complaint)/i.test(
              l,
            ) && l.length < 150,
        );
      const numbered = lines.map((l) => l.match(/^([1-9]\d{0,4})\s+(.+)/)).filter((m) => !!m);
      const printed =
        numbered.length >= 3 &&
        numbered.slice(1).filter((m, i) => Number(m[1]) === Number(numbered[i][1]) + 1).length >=
          numbered.length * 0.6;
      const content = printed
        ? numbered.map((m) => m[1] + " " + m[2])
        : lines.map((l, i) => i + 1 + " " + l);
      sheets.push({
        heading: heading ?? (n === 1 ? "Opening pages" : ""),
        content: content.join("\n"),
        generated: !printed,
        omitted: printed ? lines.filter((l) => !/^([1-9]\d{0,4})\s+(.+)/.test(l)).join("\n") : "",
      });
      page.cleanup();
    }
    return sheets;
  } finally {
    await task.destroy();
  }
}

export function Packet({
  initial,
  base,
  sources,
  done,
}: {
  initial: string;
  base: string;
  sources: Source[];
  done: (id: string) => Promise<void>;
}) {
  const [sheets, set] = useState<Sheet[]>([]),
    [at, move] = useState(0),
    [series, choose] = useState(initial),
    [pending, status] = useState(""),
    [error, fail] = useState("");
  const [matches, match] = useState<Record<number, string>>({});
  const sheet = sheets[at];
  const docs = Array.from(
    new Map(sources.filter((s) => s.series === series).map((s) => [s.document, s.title])),
  );
  const prior = (i: number) =>
    matches[i] ??
    docs.find(([, t]) => t.toLowerCase() === sheets[i].heading.trim().toLowerCase())?.[0] ??
    "";
  const update = (patch: Partial<Sheet>) =>
    set(sheets.map((s, i) => (i === at ? { ...s, ...patch } : s)));
  const missing = sheets.flatMap((s, i) => (s.content.trim() ? [] : [i + 1]));
  return (
    <details className="upload">
      <summary>Import a PDF</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          fail("");
          try {
            const sections: {
              title: string;
              document: string | null;
              text: string;
              lines: string[];
            }[] = [];
            for (const [i, s] of sheets.entries()) {
              if (
                prior(i) &&
                s.heading.trim() &&
                sections.some((section) => section.document === prior(i))
              )
                throw Error(
                  "Page " +
                    (i + 1) +
                    " matches a previous section twice. Clear its heading to continue or choose a different section.",
                );
              if (s.heading.trim())
                sections.push({
                  title: s.heading.trim(),
                  document: prior(i) || null,
                  text: "",
                  lines: [],
                });
              const section = sections.at(-1);
              if (!section) throw Error("Name the first section on page 1.");
              for (const l of s.content.split("\n")) {
                const m = l.match(/^([1-9]\d{0,5})\s+(.+)/);
                if (!m) throw Error("Check the line numbers on page " + (i + 1) + ".");
                section.lines.push(i + 1 + ":" + m[1]);
                section.text += (section.text ? "\n" : "") + m[2];
              }
            }
            status("Saving release…");
            const payload = new FormData();
            payload.set(
              "file",
              form.querySelector<HTMLInputElement>("input[type=file]")!.files![0],
            );
            payload.set(
              "packet",
              new Blob(
                [
                  JSON.stringify({
                    series,
                    release: new FormData(form).get("pdfRelease"),
                    sections,
                  }),
                ],
                { type: "application/json" },
              ),
            );
            const id = await api<string>(base + "/pdf", payload);
            await done(id);
            set([]);
            form.reset();
            choose("PACKET");
            form.closest("details")!.open = false;
          } catch (e) {
            fail((e as Error).message);
          } finally {
            status("");
          }
        }}
      >
        <div className="pair">
          <label>
            Collection
            <select
              value={series}
              disabled={!!pending}
              onChange={(e) => {
                choose(e.target.value);
                match({});
              }}
            >
              <option value="PACKET">Case packet</option>
              <option>MRE</option>
              <option value="AMTA">AMTA rules</option>
            </select>
          </label>
          <label>
            Release name
            <input name="pdfRelease" required maxLength={60} />
          </label>
        </div>
        <label>
          Searchable PDF
          <input
            type="file"
            required
            accept=".pdf"
            disabled={!!pending}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              set([]);
              move(0);
              match({});
              fail("");
              if (!file) return;
              if (file.size > 32 * 1024 * 1024) {
                fail("Choose a PDF under 32 MB.");
                return;
              }
              status("Opening PDF…");
              try {
                set(await extract(file, status));
              } catch {
                fail("Cannot read this PDF. Use an unlocked searchable PDF up to 600 pages.");
              } finally {
                status("");
              }
            }}
          />
        </label>
        <p role="status">{pending}</p>
        {sheet && (
          <>
            <p>
              Review the detected sections and compare lines with the PDF. Your team can view the
              original PDF and reviewed text. A release replaces the active collection and preserves
              previous versions.
            </p>
            {missing.length > 0 && (
              <p role="alert">
                No text on pages {missing.join(", ")}. Enter numbered text before publishing.
              </p>
            )}
            <label>
              Page and section
              <select value={at} onChange={(e) => move(+e.target.value)}>
                {sheets.map((s, i) => (
                  <option value={i} key={i}>
                    {i + 1} {s.heading} {s.generated ? "· generated numbers" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Start a section here · leave blank to continue
              <input
                maxLength={160}
                value={sheet.heading}
                onChange={(e) => update({ heading: e.target.value })}
              />
            </label>
            {sheet.heading && (
              <label>
                Previous section
                <select
                  value={prior(at)}
                  onChange={(e) => match({ ...matches, [at]: e.target.value })}
                >
                  <option value="">New section</option>
                  {docs.map(([id, t]) => (
                    <option key={id} value={id}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {sheet.omitted && (
              <details>
                <summary>Check unnumbered text excluded on this page</summary>
                <p className="prose">{sheet.omitted}</p>
              </details>
            )}
            <label>
              {sheet.generated
                ? "Generated lines · verify numbering"
                : "Detected numbered lines · verify omissions"}
              <textarea
                rows={10}
                value={sheet.content}
                onChange={(e) => update({ content: e.target.value })}
              />
            </label>
            <label>
              <input type="checkbox" required key={sheets.length + series} /> I checked section
              breaks, previous versions and citations.
            </label>
            <button className="primary" disabled={!!pending || !!missing.length}>
              Publish release
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
