import type { TextContent } from "pdfjs-dist/types/src/display/api";

// Keep the import and original-page view in the same spatial reading order.
export function pdfRows(content: TextContent) {
  const rows: { y: number; parts: { x: number; right: number; text: string; index: number }[] }[] =
    [];
  for (const [index, item] of content.items.entries()) {
    if (!("str" in item) || !item.str.trim()) continue;
    const [, , , , x, y] = item.transform;
    let row = rows.find((r) => Math.abs(r.y - y) < 2.8);
    if (!row) {
      row = { y, parts: [] };
      rows.push(row);
    }
    row.parts.push({ index, x, right: x + item.width, text: item.str.trim() });
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) => ({
      parts: r.parts,
      text: r.parts
        .sort((a, b) => a.x - b.x)
        .map((part, i, parts) => (i && part.x - parts[i - 1].right > 1.4 ? " " : "") + part.text)
        .join("")
        .replace(/\s+/g, " ")
        .trim(),
    }));
}

// Match complete lines only. The printed number disambiguates repeated testimony.
// Generated line numbers count the spatial rows, including headings.
export function locateRow(rows: ReturnType<typeof pdfRows>, number: number, text: string) {
  const compact = (s: string) => s.replace(/\s/g, "");
  const target = compact(text);
  if (!target) return;
  const numbered = rows.filter((row) => {
    const m = row.text.match(/^(\d+)\s+(.+)$/);
    return m && +m[1] === number && compact(m[2]) === target;
  });
  const generated = rows[number - 1];
  if (generated && compact(generated.text) === target) {
    if (!numbered.length) return { row: generated, skip: 0 };
    return;
  }
  if (numbered.length === 1) return { row: numbered[0], skip: String(number).length };
}
