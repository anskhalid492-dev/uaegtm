// Reading SQL dumps as they stream: counts INSERT statements per table, so every
// backup carries its own exact row counts (used to verify restore drills).

const INSERT = /^INSERT INTO\s+(?:"((?:[^"]|"")+)"|`([^`]+)`|\[([^\]]+)\]|([A-Za-z_][\w$]*))/;

/** Tables whose counts aren't meaningful to compare after a restore. */
export const isInternalTable = (t: string) => t.startsWith("sqlite_") || t.startsWith("_cf_");

export class InsertCounter {
  private tail = "";
  /** True while inside a single-quoted SQL string that spans lines (values may contain line breaks). */
  private inString = false;
  readonly counts: Record<string, number> = {};

  push(text: string) {
    const lines = (this.tail + text).split("\n");
    this.tail = lines.pop() ?? "";
    for (const l of lines) this.line(l);
  }

  end(): Record<string, number> {
    if (this.tail) this.line(this.tail);
    this.tail = "";
    return this.counts;
  }

  private line(l: string) {
    const startsInString = this.inString;
    // An odd number of single quotes flips the state ('' escapes come in pairs).
    let quotes = 0;
    for (let i = l.indexOf("'"); i !== -1; i = l.indexOf("'", i + 1)) quotes++;
    if (quotes % 2 === 1) this.inString = !this.inString;
    if (startsInString || !l.startsWith("INSERT")) return;
    const m = INSERT.exec(l);
    if (!m) return;
    const table = (m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/""/g, '"');
    if (!isInternalTable(table)) this.counts[table] = (this.counts[table] ?? 0) + 1;
  }
}
