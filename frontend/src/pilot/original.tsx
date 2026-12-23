import { locateRow, pdfRows } from "./pdfRows";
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
  const [partial, report] = useState(false);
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
      const content = await sheet.getTextContent();
      const rows = pdfRows(content);
      const container = document.createElement("div");
      container.className = "pdfMeasure";
      container.style.setProperty(
        "--total-scale-factor",
        String(viewport.scale * viewport.userUnit),
      );
      document.body.append(container);
      let missing = false;
      try {
        const layer = new pdf.TextLayer({ textContentSource: content, container, viewport });
        await layer.render();
        if (closed) return;
        const bounds = container.getBoundingClientRect();
        const range = document.createRange();
        const palette: Record<string, string> = {
          BIAS: "#ff9000",
          DAMAGING: "#fa3030",
          HELPFUL: "#30cd70",
          NEUTRAL: "#ffe000",
        };
        let offset = 0;
        for (const [n, line] of page.text.split("\n").entries()) {
          const start = offset;
          offset += line.length + 1;
          const [physical, number] = lineAt(page, n).split(":").map(Number);
          const active = marks.filter((m) => m.start < start + line.length && m.end > start);
          if (physical !== at || !active.length) continue;
          const match = locateRow(rows, number, line);
          if (!match) {
            missing = true;
            continue;
          }
          const positions = [];
          for (let i = 0; i < line.length; i++) if (!/\s/.test(line[i])) positions.push(start + i);
          let cursor = -match.skip;
          for (const part of match.row.parts) {
            const node = layer.textDivs[part.index]?.firstChild;
            const item = content.items[part.index];
            if (!("str" in item)) continue;
            for (let k = 0; k < item.str.length;) {
              const size = item.str.codePointAt(k)! > 65535 ? 2 : 1;
              const from = k;
              k += size;
              if (/\s/.test(item.str[from])) continue;
              const pos = positions[cursor];
              cursor += size;
              if (pos === undefined) continue;
              const colors = [
                ...new Set(
                  active.filter((m) => m.start <= pos && pos < m.end).flatMap((m) => m.categories),
                ),
              ];
              if (!colors.length) continue;
              if (!node || node.textContent !== item.str) {
                missing = true;
                continue;
              }
              range.setStart(node, from);
              range.setEnd(node, k);
              const box = range.getBoundingClientRect();
              if (!box.width || !box.height) {
                missing = true;
                continue;
              }
              const x = box.left - bounds.left,
                y = box.top - bounds.top;
              const h = box.height / colors.length;
              ctx.save();
              if (viewport.rotation === 90) ctx.translate(el.width, 0);
              if (viewport.rotation === 180) ctx.translate(el.width, el.height);
              if (viewport.rotation === 270) ctx.translate(0, el.height);
              ctx.rotate((viewport.rotation * Math.PI) / 180);
              ctx.globalAlpha = 0.36;
              colors.forEach((color, r) => {
                ctx.fillStyle = palette[color] || "#69aaff";
                ctx.fillRect(x, y + r * h, box.width, h);
              });
              ctx.restore();
            }
          }
        }
      } finally {
        container.remove();
      }
      if (!closed && canvas.current) {
        const out = canvas.current;
        out.width = el.width;
        out.height = el.height;
        out.getContext("2d")!.drawImage(el, 0, 0);
        report(missing);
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
  }, [url, page, at, JSON.stringify(marks.map((m) => [m.id, m.start, m.end, m.categories]))]);
  return (
    <>
      <p role="status">
        {error ||
          (partial
            ? "Some highlights could not be matched. Check the formatted reader."
            : "Original PDF · page " + at)}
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
