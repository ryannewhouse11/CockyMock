import type { Mark, Page } from "./api";
import { cite, current } from "./board";
import type { SourceLink } from "./tools";
import type { Block } from "./writing";

export type SelectionRef = { source: string; start: number; end: number };
export function refId({ source, start, end }: SelectionRef) {
  return "range:" + source + ":" + start + ":" + end;
}
export function asPassage(id: string | null): SelectionRef | null {
  if (!id?.startsWith("range:")) return null;
  const [, source, start, end] = id.split(":");
  return { source, start: +start, end: +end };
}
// Only regular highlights use annotation IDs on the wire. A raw selection has no note or visibility.
export function toWire(b: Block) {
  const passage = asPassage(b.evidence);
  return { ...b, evidence: passage ? null : b.evidence, passage };
}
export function fromWire({ passage, ...block }: Block & { passage?: SelectionRef | null }): Block {
  return passage ? { ...block, evidence: refId(passage) } : block;
}
export function rangeLinks(
  ids: Set<string>,
  pages: Page[],
  open: (p: Page, h: Mark) => void,
  side: string,
): SourceLink[] {
  return [...ids].flatMap((id) => {
    const r = asPassage(id);
    if (!r) return [];
    const page = pages.find((p) => p.source.id === r.source);
    if (!page) return [];
    const { start, end } = r,
      quote = page.text.slice(start, end);
    const mark: Mark = {
      id,
      start,
      end,
      quote,
      visibility: "TEAM",
      perspective: side,
      categories: [],
      note: "",
      byline: "",
      mine: false,
      preceding: null,
      version: 1,
      submitted: false,
    };
    const latest = current(page, pages);
    const citation =
      (latest ? "" : "Prior release · ") +
      page.source.title +
      " · " +
      page.source.release +
      " · " +
      cite(page, start, end);
    return [
      {
        id,
        page,
        mark,
        quote,
        latest,
        citation,
        label: citation,
        note: "",
        team: true,
        topics: [],
        jump: () => open(page, mark),
      },
    ];
  });
}
export function witnessName(p: Page) {
  const name = p.source.title.replace(
    /^(?:(?:sworn|expert) )?(?:affidavit|report|statement|deposition) (?:of|by) /i,
    "",
  );
  return name === name.toUpperCase()
    ? name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
    : name;
}
export type Group = { name: string; rows: Block[]; index: number };
export function groupBlocks(blocks: Block[]): Group[] {
  const list: Group[] = [];
  blocks.forEach((block, i) => {
    if (!i || block.section.trim())
      list.push({ name: block.section.trim() || "Background", index: i, rows: [] });
    list[list.length - 1].rows.push(block);
  });
  return list;
}
// Section headings stay with the group when the first question moves.
export function flatten(groups: Group[]) {
  return groups.flatMap((g) => g.rows.map((b, i) => ({ ...b, section: i ? "" : g.name })));
}
export function sourceLines(page: Page) {
  let start = 0;
  return page.text.split("\n").map((text, index) => {
    const row = { text, index, start, end: start + text.length };
    start = row.end + 1;
    return row;
  });
}
