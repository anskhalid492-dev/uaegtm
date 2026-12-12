// Streaming CSV parser (RFC 4180, lenient). Text is pushed in arbitrary chunks;
// complete rows come out. Handles quoted fields, escaped quotes (""), delimiters
// and line breaks inside quotes, and CRLF / LF / CR line endings.
//
// Lenient on purpose: a stray quote inside an unquoted field is kept as text and
// counted as a parse error, so analysis can report it instead of failing the file.

export const DELIMITER_CANDIDATES = [",", ";", "\t", "|"] as const;

export class CsvStreamParser {
  private field = "";
  private row: string[] = [];
  private inQuotes = false;
  private quoteSeen = false; // just saw a quote while in quotes (could be "" or the closing quote)
  private atFieldStart = true;
  private pendingCR = false;
  private hasContent = false;
  errors = 0;
  /** Index just after the last complete row in the most recent push() text (line break included). */
  lastRowEnd = 0;

  constructor(private readonly delimiter: string) {}

  /** Parses a chunk; returns rows completed in it. */
  push(text: string): string[][] {
    const out: string[][] = [];
    const d = this.delimiter;
    this.lastRowEnd = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (this.pendingCR) {
        this.pendingCR = false;
        if (ch === "\n") {
          this.lastRowEnd = i + 1; // CRLF: the LF belongs to the row just ended
          continue;
        }
      }
      if (this.inQuotes) {
        if (this.quoteSeen) {
          this.quoteSeen = false;
          if (ch === '"') {
            this.field += '"';
            continue;
          }
          this.inQuotes = false; // that quote closed the field; fall through to handle ch
        } else if (ch === '"') {
          this.quoteSeen = true;
          continue;
        } else {
          this.field += ch;
          continue;
        }
      }
      if (ch === d) {
        this.endField();
      } else if (ch === "\n" || ch === "\r") {
        this.endField();
        out.push(this.row);
        this.row = [];
        this.hasContent = false;
        this.lastRowEnd = i + 1;
        if (ch === "\r") this.pendingCR = true;
      } else if (ch === '"' && this.atFieldStart) {
        this.inQuotes = true;
        this.atFieldStart = false;
        this.hasContent = true;
      } else {
        if (ch === '"') this.errors++; // quote in the middle of an unquoted field
        this.field += ch;
        this.atFieldStart = false;
        this.hasContent = true;
      }
    }
    return out;
  }

  /** Finishes the input; returns the last row if the file didn't end with a newline. */
  end(): string[][] {
    if (this.quoteSeen) {
      this.quoteSeen = false;
      this.inQuotes = false;
    }
    if (this.inQuotes) {
      this.errors++; // unclosed quote: keep what we have
      this.inQuotes = false;
    }
    if (!this.hasContent && this.row.length === 0) return [];
    this.endField();
    const last = this.row;
    this.row = [];
    this.hasContent = false;
    return [last];
  }

  private endField() {
    this.row.push(this.field);
    this.field = "";
    this.atFieldStart = true;
    this.hasContent = true;
  }
}

/** Parses a whole string (tests and small inputs). */
export function parseCsv(text: string, delimiter = ","): { rows: string[][]; errors: number } {
  const p = new CsvStreamParser(delimiter);
  const rows = [...p.push(text), ...p.end()];
  return { rows, errors: p.errors };
}

/**
 * Picks the delimiter whose first lines split most consistently into more than
 * one column. Ties prefer the comma. Falls back to comma for single-column files.
 */
export function detectDelimiter(sample: string): string {
  let best: { d: string; score: number } = { d: ",", score: 0 };
  for (const d of DELIMITER_CANDIDATES) {
    const p = new CsvStreamParser(d);
    const rows = p.push(sample).slice(0, 50).filter((r) => r.some((f) => f.trim() !== ""));
    if (rows.length === 0) continue;
    const counts = new Map<number, number>();
    for (const r of rows) counts.set(r.length, (counts.get(r.length) ?? 0) + 1);
    const [mode, freq] = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    if (mode < 2) continue;
    const score = freq * 1000 + mode;
    if (score > best.score) best = { d, score };
  }
  return best.d;
}
