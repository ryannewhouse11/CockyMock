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
      const positions: number[] = [];
      let flat = "";
      page.text.split("\n").forEach((line, n) => {
        if (lineAt(page, n).startsWith(at + ":")) {
          for (let i = 0; i < line.length; i++)
            if (!/\s/.test(line[i])) {
              positions.push(offset + i);
              flat += line[i];
            }
        }
        offset += line.length + 1;
      });
      const palette: Record<string, string> = {
        BIAS: "#ff9000",
        DAMAGING: "#fa3030",
        HELPFUL: "#30cd70",
        NEUTRAL: "#ffe000",
      };
      let pos = 0;
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const part = clean(item.str),
          i = flat.indexOf(part, pos);
        if (i < 0 || i - pos > 180) continue;
        pos = i + part.length;
        const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
        const w = item.width * viewport.scale,
          height = item.height * viewport.scale;
        ctx.font = height + "px Georgia";
        const scale = w / (ctx.measureText(item.str).width || 1);
        let j = i;
        for (let k = 0; k < item.str.length; k++) {
          if (/\s/.test(item.str[k])) continue;
          const atChar = positions[j++];
          const colors = Array.from(
            new Set(
              marks.filter((h) => h.start <= atChar && atChar < h.end).flatMap((h) => h.categories),
            ),
          );
          if (!colors.length) continue;
          const left = ctx.measureText(item.str.slice(0, k)).width * scale,
            right = ctx.measureText(item.str.slice(0, k + 1)).width * scale;
          colors.forEach((c, r) => {
            ctx.fillStyle = palette[c] || "#69aaff";
            ctx.globalAlpha = 0.36;
            ctx.fillRect(
              x + left,
              y - height + (r * height * 1.2) / colors.length,
              right - left,
              (height * 1.2) / colors.length,
            );
          });
        }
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
        {error || "Approximate PDF highlights. Use the reader for exact selections."}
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
