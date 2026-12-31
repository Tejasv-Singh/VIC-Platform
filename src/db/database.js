"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { DatabaseSync } = require("node:sqlite");
const { file, dir, key } = require("../config"),
  legacy = require("./legacy.json");
const sha = (v) => crypto.createHash("sha256").update(v).digest("hex");
const demo = (email) => legacy.users.includes(sha(email.trim().toLowerCase()));
const exists = fs.existsSync(file);
if (exists && !fs.statSync(file).size)
  throw Error("Empty database. Refusing to replace it.");
const db = new DatabaseSync(file, { timeout: 5000 });
fs.chmodSync(file, 0o600);
const get = (q, ...p) => db.prepare(q).get(...p),
  all = (q, ...p) => db.prepare(q).all(...p),
  run = (q, ...p) => db.prepare(q).run(...p.map((x) => x ?? null));
function tx(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    if (out instanceof Promise) throw Error("Synchronous transactions only");
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
function integrity(c) {
  if (
    c.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
    c.prepare("PRAGMA foreign_key_check").get()
  )
    throw Error("Database integrity failure.");
}
function backup(prefix = "vic") {
  const dest = path.join(
    dir,
    prefix + "-" + Date.now() + "-" + crypto.randomUUID() + ".db",
  );
  run("VACUUM INTO ?", dest);
  fs.chmodSync(dest, 0o600);
  const snap = new DatabaseSync(dest, { readOnly: true });
  try {
    integrity(snap);
  } finally {
    snap.close();
  }
  return dest;
}
function ready() {
  if (get("PRAGMA user_version").user_version !== 2 || !fs.existsSync(file))
    throw Error("Unavailable");
  tx(() => {
    run(
      "INSERT OR REPLACE INTO settings VALUES('health',?)",
      String(Date.now()),
    );
  });
}
function migrate() {
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA trusted_schema=OFF",
  );
  const v = get("PRAGMA user_version").user_version;
  if (v > 2) throw Error("Refusing schema downgrade");
  if (exists) {
    integrity(db);
    if (!get("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'"))
      throw Error("Unrecognized database");
    if (v < 2) backup("before-upgrade");
  }
  const load = (n) =>
    db.exec(
      fs.readFileSync(path.join(__dirname, "migrations", n + ".sql"), "utf8"),
    );
  if (v < 2)
    tx(() => {
      load("001");
      const users = all("SELECT id,email,role FROM users"),
        keys = new Set();
      for (const u of users) {
        const normalized = u.email.trim().toLowerCase();
        if (keys.has(normalized))
          throw Error(
            "Conflicting emails. Resolve duplicate addresses on a copy first.",
          );
        keys.add(normalized);
      }
      // Check every address before issuing the first UPDATE. A later row may
      // already occupy the normalized form of an earlier address.
      for (const u of users) {
        run(
          "UPDATE users SET email=? WHERE id=?",
          u.email.trim().toLowerCase(),
          u.id,
        );
      }
      load("002");
      // Mailbox recovery is mandatory for accounts from the unverified v4 registration flow.
      for (const u of users) {
        if (demo(u.email))
          run(
            "UPDATE users SET is_active=0,approval='demo',password='!' WHERE id=?",
            u.id,
          );
        else
          run(
            "UPDATE users SET approval=?,password='!legacy' WHERE id=?",
            u.role === "startup_founder" ? "approved" : "pending",
            u.id,
          );
      }
      for (const t of [
        "resources",
        "programs",
        "events",
        "courses",
        "funding_schemes",
      ]) {
        const field = ["events", "courses"].includes(t) ? "title" : "name";
        for (const row of all(`SELECT id,${field} title FROM ${t}`))
          if (legacy.catalog.includes(sha(row.title.toLowerCase().trim())))
            run("INSERT INTO legacy_catalog VALUES (?,?)", t, row.id);
      }
      db.exec("PRAGMA user_version=2");
    });
  const mark = crypto
    .createHmac("sha256", key)
    .update("VIC application key check")
    .digest("hex");
  run("INSERT OR IGNORE INTO settings VALUES ('key_check',?)", mark);
  if (get("SELECT value FROM settings WHERE key='key_check'").value !== mark)
    throw Error("Wrong APP_KEY for this database.");
  if (get("PRAGMA journal_mode=WAL").journal_mode !== "wal")
    throw Error("WAL unavailable");
  db.exec("PRAGMA synchronous=FULL");
  integrity(db);
  ready();
}
migrate();
module.exports = { db, get, all, run, tx, integrity, backup, ready, demo, sha };
