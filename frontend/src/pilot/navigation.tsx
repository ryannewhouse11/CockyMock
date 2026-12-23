import { useState } from "react";
import {
  BookOpen,
  Layers,
  Files,
  LayoutList,
  CalendarDays,
  ClipboardCheck,
  Clock,
  Users,
  FilePenLine,
  Library,
  Scale,
  Trophy,
  History,
  FileText,
  FolderOpen,
  Search,
  ChevronRight,
  Columns2,
  NotebookPen,
  MessagesSquare,
  GraduationCap,
  House,
  type LucideIcon,
} from "lucide-react";
import type { Page } from "./api";
import { current } from "./board";

const glyphs: Record<string, LucideIcon> = {
  Home: House,
  "Case room": Library,
  Reader: BookOpen,
  Overview: LayoutList,
  Compare: Columns2,
  Complaint: FileText,
  Theories: Layers,
  Changes: History,
  Schedule: CalendarDays,
  Assignments: ClipboardCheck,
  Availability: Clock,
  Attendance: Users,
  Exams: NotebookPen,
  Writing: FilePenLine,
  Training: GraduationCap,
  Competition: Trophy,
  Strategy: Scale,
  Team: Users,
  Questions: MessagesSquare,
};
export function Glyph({ name }: { name: string }) {
  const Icon = glyphs[name] || Files;
  return <Icon aria-hidden size={17} className="glyph" strokeWidth={1.8} />;
}
function group(p: Page, pages: Page[]) {
  const { series, title } = p.source;
  if (!current(p, pages)) return "Earlier releases";
  if (series === "MRE") return "Rules of evidence";
  if (series === "AMTA") return "AMTA rulebook";
  if (/exhibit/i.test(title)) return "Exhibits";
  if (/affidavit|deposition|statement|report of|witness/i.test(title) || series === "MANUAL")
    return "Witnesses";
  if (/complaint|answer|order|stipulation|instruction|case law/i.test(title))
    return "Pleadings & law";
  return "Case materials";
}
// Keep the underlying library in release order for current() and citation review.
const sections = [
  "Witnesses",
  "Pleadings & law",
  "Exhibits",
  "Case materials",
  "Rules of evidence",
  "AMTA rulebook",
  "Earlier releases",
];
export function packetIndex(pages: Page[]) {
  return pages
    .map((page) => ({ page, section: group(page, pages) }))
    .sort((a, b) => sections.indexOf(a.section) - sections.indexOf(b.section));
}
export function startingPage(index: ReturnType<typeof packetIndex>) {
  const witnesses = index.filter((row) => row.section === "Witnesses");
  return (
    witnesses.find(({ page }) => page.highlights.some((h) => h.visibility === "PRIVATE"))?.page ??
    witnesses.find(({ page }) => page.highlights.some((h) => h.visibility === "TEAM"))?.page ??
    index[0]?.page
  );
}
export function PacketTree({
  index,
  page,
  open,
}: {
  index: ReturnType<typeof packetIndex>;
  page: Page;
  open: (p: Page) => void;
}) {
  const [value, set] = useState("");
  const q = value.trim().toLowerCase();
  const buckets = new Map<string, Page[]>();
  for (const { page: p, section: title } of index) {
    if (![p.source.title, p.source.release].join(" ").toLowerCase().includes(q)) continue;
    if (!buckets.has(title)) buckets.set(title, []);
    buckets.get(title)!.push(p);
  }
  return (
    <nav aria-label="Case packet sections" className="packetTree noPrint">
      <h2>
        <Library size={19} />
        Case packet
      </h2>
      <label>
        <Search size={16} />
        <input
          type="search"
          aria-label="Filter sections"
          value={value}
          placeholder="Find a section"
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {!buckets.size && <p>No matching sections.</p>}
      {Array.from(buckets).map(([name, items]) => (
        <details key={name} open={!!q || items.includes(page) || name === "Witnesses"}>
          <summary>
            <FolderOpen size={16} />
            {name}
            <small>{items.length}</small>
          </summary>
          {items.map((p) => (
            <button
              key={p.source.id}
              aria-current={p === page ? "page" : undefined}
              onClick={() => {
                open(p);
                set("");
              }}
            >
              <FileText size={15} />
              <span>
                {p.source.title}
                {name === "Earlier releases" && <small>{p.source.release}</small>}
              </span>
              {p === page && <ChevronRight size={15} />}
            </button>
          ))}
        </details>
      ))}
    </nav>
  );
}
