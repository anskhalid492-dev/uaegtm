#!/usr/bin/env python3
"""Synthetic rows for every table of a schema, respecting CHECKs, UNIQUEs and foreign keys.

Used by the production-upgrade rehearsal (src/lib/backups/prod-upgrade.d1.test.ts): build the schema
production has at a given commit, fill EVERY table with synthetic rows, then apply today's migrations
on the real D1 engine and check nothing was lost. Values are synthetic only (example.com, fixed ids).

usage: seed-prod-shape.py <migrations dir> <rows per table> > seed.sql
"""
import glob
import json
import re
import sqlite3
import sys

mig_dir, per = sys.argv[1], int(sys.argv[2])
db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys = ON")
for f in sorted(glob.glob(f"{mig_dir}/*.sql")):
    db.executescript(open(f).read())

tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations' ORDER BY name")]
sql_of = {t: db.execute("SELECT sql FROM sqlite_master WHERE name=?", (t,)).fetchone()[0] for t in tables}
fks = {t: db.execute(f'PRAGMA foreign_key_list("{t}")').fetchall() for t in tables}
order, seen = [], set()


def visit(t):
    if t in seen:
        return
    seen.add(t)
    for fk in fks[t]:
        if fk[2] in sql_of and fk[2] != t:
            visit(fk[2])
    order.append(t)


for t in tables:
    visit(t)


def col_check(table_sql, col):
    """The text after a column's definition up to the next column (its inline constraints)."""
    m = re.search(r"(?m)^\s*\"?" + re.escape(col) + r"\"?\s+([^\n]*)", table_sql)
    return m.group(1) if m else ""


def candidates(t, col, ctype, i):
    d = col_check(sql_of[t], col)
    lo = d.lower()
    out = []
    m = re.search(r"IN\s*\(([^)]*)\)", d, re.I)
    if m and "select" not in m.group(1).lower():
        vals = re.findall(r"'([^']*)'|(-?\d+)", m.group(1))
        lits = [a if a != "" else int(b) for a, b in vals]
        out += lits[i % len(lits):] + lits[: i % len(lits)]
    g = re.search(r"GLOB\s*'([^'*]*)\*'", d, re.I)
    if g:
        out.append(f"{g.group(1)}{i:024x}"[: len(g.group(1)) + 24])
    if "json_valid" in lo:
        out += ["[]", "{}"]
    if re.search(r"\bint", ctype, re.I) or "integer" in ctype.lower():
        out += [1 + i, 0, 1]
    if "real" in ctype.lower():
        out += [1.0 + i]
    lb = re.search(r"length\(\s*\w+\s*\)\s*(?:BETWEEN\s*(\d+)|>=?\s*(\d+)|=\s*(\d+))", d, re.I)
    n = int(next(x for x in lb.groups() if x)) if lb else 0
    name = col.lower()
    if name.endswith("_at") or name in ("at", "expires", "createdat", "updatedat", "expiresat", "date", "day"):
        out.append(f"2026-12-1{i % 9}T10:00:00.000Z")
    if "email" in name:
        out.append(f"user{i}@example.com")
    if name.endswith("hash") or name.endswith("sha256"):
        out.append(f"{i:064x}")
    base = f"syn_{t}_{col}_{i}"
    out += [base.ljust(max(n, 1), "x"), (base * 3)[: max(n, 8)], "x" * max(n, 1), i + 1, 0]
    return out


# Tables whose multi-column rules a generic guess can't satisfy: realistic rows written by hand.
def _member_usage(db):
    r = db.execute("SELECT workspace_id, user_id FROM credit_member_limits LIMIT 1").fetchone()
    return [f"INSERT INTO credit_member_usage (workspace_id, user_id, month, used, updated_at) VALUES ('{r[0]}', '{r[1]}', '2026-12', 0, '2026-12-14T10:00:00.000Z');"] if r else []


MANUAL = {
    "data_sources": lambda db: [
        f"INSERT INTO data_sources (id, name, product, owner, collection_method, collected_on, usage_permission, publish_allowed, created_at, created_by, updated_at, updated_by) VALUES ('src_{i}', 'Synthetic source {i}', '{p}', 'UAEGTM team', 'Synthetic rehearsal data', '2026-12-01', '{u}', {pa}, '2026-12-13T10:00:00.000Z', 'admin@example.com', '2026-12-13T10:00:00.000Z', 'admin@example.com');"
        for i, (p, u, pa) in enumerate([("local", "approved", 1), ("b2b", "pending", 0), ("local", "restricted", 0)])
    ],
    "import_jobs": lambda db: [
        f"INSERT INTO import_jobs (id, source_id, product, status, op_id, rows_total, created_at, created_by, updated_at, mapping, report) VALUES ('job_{i}', 'src_{i}', '{p}', '{st}', 'op_{i}', 10, '2026-12-13T10:00:00.000Z', 'admin@example.com', '2026-12-13T11:00:00.000Z', '{{}}', '{{}}');"
        for i, (p, st) in enumerate([("local", "completed"), ("b2b", "mapping"), ("local", "failed")])
    ],
    "import_files": lambda db: [
        f"INSERT INTO import_files (id, job_id, kind, format, r2_key, original_name, size_bytes, sha256, status, created_at, uploaded_at) VALUES ('file_{i}', 'job_{i}', 'original', 'csv', 'imports/job_{i}/file_{i}.csv', 'synthetic_{i}.csv', 1024, '{'a' * 64}', 'uploaded', '2026-12-13T10:00:00.000Z', '2026-12-13T10:01:00.000Z');"
        for i in range(3)
    ],
    "import_file_parts": lambda db: [
        f"INSERT INTO import_file_parts (file_id, part_number, etag, size_bytes, uploaded_at) VALUES ('file_{i}', 1, 'etag{i}', 1024, '2026-12-13T10:01:00.000Z');" for i in range(3)
    ],
    "import_job_events": lambda db: [
        f"INSERT INTO import_job_events (job_id, at, from_status, to_status, actor, detail) VALUES ('job_{i}', '2026-12-13T10:00:00.000Z', 'draft', 'uploaded', 'admin@example.com', '{{}}');" for i in range(3)
    ],
    "suppression_registry": lambda db: [
        f"INSERT INTO suppression_registry (id, kind, scheme, key_version, value_hash, effect, basis, created_at, created_by) VALUES ('sup_{i}', 'email', 'hmac', 1, '{i:064x}', 'suppress', 'removal_request', '2026-12-14T10:00:00.000Z', 'admin@example.com');" for i in range(2)
    ]
    + ["INSERT INTO suppression_registry (id, kind, scheme, ref, effect, basis, created_at, created_by) VALUES ('sup_ref', 'source_record', 'ref', 'local:src_0:row1', 'suppress', 'opt_out', '2026-12-14T10:00:00.000Z', 'admin@example.com');"],
    "suppression_events": lambda db: [
        f"INSERT INTO suppression_events (suppression_id, action, actor, at) VALUES ('{s}', 'applied', 'admin@example.com', '2026-12-14T10:00:00.000Z');" for s in ("sup_0", "sup_1", "sup_ref")
    ],
    "credit_member_usage": _member_usage,
}

rows_sql = []
pk_values = {}
for t in order:
    if t in MANUAL:
        for stmt in MANUAL[t](db):
            db.execute(stmt)
            rows_sql.append(stmt)
        continue
    cols = db.execute(f'PRAGMA table_info("{t}")').fetchall()  # cid, name, type, notnull, dflt, pk
    fk_map = {fk[3]: (fk[2], fk[4]) for fk in fks[t]}
    made = 0
    for i in range(per * 6):
        if made >= per:
            break
        vals = {}
        for cid, name, ctype, notnull, dflt, pk in cols:
            if name in fk_map:
                parent, pcol = fk_map[name]
                pcol = pcol or "rowid"
                pv = db.execute(f'SELECT "{pcol}" FROM "{parent}" ORDER BY rowid LIMIT 1 OFFSET ?', (i % max(1, per),)).fetchone() or db.execute(f'SELECT "{pcol}" FROM "{parent}" LIMIT 1').fetchone()
                vals[name] = [pv[0]] if pv else [None]
            elif pk and "int" in (ctype or "").lower() and len([c for c in cols if c[5]]) == 1:
                vals[name] = [None]
            else:
                vals[name] = candidates(t, name, ctype or "", i + made * 7)
        # Try each column's candidates in turn until the row is accepted.
        choice = {k: 0 for k in vals}
        for attempt in range(400):
            row = {k: v[min(choice[k], len(v) - 1)] for k, v in vals.items()}
            names = [k for k in row if row[k] is not None or k in fk_map]
            try:
                db.execute(f'INSERT INTO "{t}" ({",".join(f"\"{n}\"" for n in names)}) VALUES ({",".join("?" * len(names))})', [row[n] for n in names])
                lit = lambda v: "NULL" if v is None else (str(v) if isinstance(v, (int, float)) else "'" + str(v).replace("'", "''") + "'")
                rows_sql.append(f'INSERT INTO "{t}" ({",".join(f"\"{n}\"" for n in names)}) VALUES ({",".join(lit(row[n]) for n in names)});')
                made += 1
                break
            except sqlite3.IntegrityError as e:
                msg = str(e)
                hit = None
                for k in vals:
                    if re.search(r"\b" + re.escape(k) + r"\b", msg):
                        hit = k
                        break
                if hit is None:
                    hit = list(vals)[attempt % len(vals)]
                choice[hit] += 1
                if choice[hit] >= len(vals[hit]):
                    choice[hit] = 0
                    # Move another column along so combinations keep changing.
                    other = list(vals)[(attempt + 1) % len(vals)]
                    choice[other] += 1
            except sqlite3.OperationalError as e:  # e.g. a trigger refusing (append-only tables are fine to insert)
                if "RAISE" in str(e) or "abort" in str(e).lower():
                    break
                raise
    if made < per and not (t == "emirates" and db.execute("SELECT COUNT(*) FROM emirates").fetchone()[0] == 7):
        print(f"-- WARNING: {t}: {made}/{per} rows", file=sys.stderr)

print("PRAGMA defer_foreign_keys = true;")
print("\n".join(rows_sql))
counts = {t: db.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tables}
print(f"-- counts {json.dumps(counts)}")
