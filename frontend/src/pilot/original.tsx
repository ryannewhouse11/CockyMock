import { useEffect, useRef, useState } from "react";
import type { Page, Mark } from "./api";
import { lineAt } from "./board";
export function Original({
  url,
  page,
  marks,
  at,
}: {
  url: string;
  page: Page;
  marks: Mark[];
  at: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [error, set] = useState("");
  useEffect(() => {
    let closed = false,
      cleanup = () => {};
    set("Loading page…");
    async function render() {
      const pdf = await import("pdfjs-dist");
      pdf.GlobalWorkerOptions.workerSrc = (
        await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      ).default;
      if (closed) return;
      const task = pdf.getDocument({
        url,
        isEvalSupported: false,
        useWorkerFetch: false,
        disableRange: true,
        disableStream: true,
      });
      cleanup = () => {
        void task.destroy();
      };
      const doc = await task.promise;
      const sheet = await doc.getPage(at);
      const viewport = sheet.getViewport({ scale: 1.5 });
      const el = document.createElement("canvas");
      el.width = viewport.width;
      el.height = viewport.height;
      await sheet.render({ canvas: el, viewport }).promise;
      const ctx = el.getContext("2d")!;
      const items = (await sheet.getTextContent()).items;
      const clean = (s: string) => s.replace(/\s+/g, "");
      let offset = 0;
      const lines = page.text.split("\n").flatMap((line, n) => {
        const start = offset;
        offset += line.length + 1;
        const h = marks.find((m) => m.start < offset - 1 && m.end > start);
        return lineAt(page, n).startsWith(at + ":") ? [{ line: clean(line), h }] : [];
      });
      const flat = lines.map((l) => l.line).join("");
      const positions = lines.flatMap((l) => Array(l.line.length).fill(l.h));
      let pos = 0;
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const part = clean(item.str),
          i = flat.indexOf(part, pos);
        if (i < 0) continue;
        const h = positions[i];
        pos = i + part.length;
        if (!h) continue;
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        ctx.fillStyle =
          (
            {
              BIAS: "#ff9000",
              DAMAGING: "#fa3030",
              HELPFUL: "#30cd70",
              NEUTRAL: "#ffe000",
            } as Record<string, string>
          )[h.categories[0]] ?? "#69aaff";
        ctx.globalAlpha = 0.32;
        ctx.fillRect(x, y - item.height * 1.5, item.width * 1.5, item.height * 1.8);
      }
      if (!closed && canvas.current) {
        const out = canvas.current;
        out.width = el.width;
        out.height = el.height;
        out.getContext("2d")!.drawImage(el, 0, 0);
        set("");
      }
    }
    render().catch(() => {
      if (!closed) set("Original unavailable. Use the reader to check the citation.");
    });
    return () => {
      closed = true;
      cleanup();
    };
  }, [url, page, at, marks.map((m) => m.id).join()]);
  return (
    <>
      <p role="status">
        {error || "Approximate line highlights. Use the reader for exact selections."}
      </p>
      <canvas
        hidden={!!error}
        ref={canvas}
        aria-label={"Original page " + at}
        style={{ width: "100%" }}
      />
    </>
  );
}
