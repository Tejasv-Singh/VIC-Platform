"use strict";
const { z } = require("zod"),
  c = require("node:crypto"),
  cfg = require("./config"),
  { get, run, all, tx, sha } = require("./db/database");
const F = "startup_founder",
  M = "mentor",
  I = "investor",
  R = "researcher",
  B = "industry",
  E = "evaluator",
  H = "institutional_head",
  A = "admin";
const staff = [A, H],
  normal = [F, M, I, R, B, E],
  roles = [...normal, ...staff],
  profiles = { [M]: "mentors", [I]: "investors", [R]: "researchers" };
function check(ok, status = 400, message = "Check your entries.") {
  if (!ok) throw Object.assign(Error(message), { status, safe: true });
  return ok;
}
const permit = (x) => check(x, 403, "This account does not have access."),
  found = (x) => check(x, 404, "Record unavailable."),
  valid = (x, s = "Already recorded.") => check(x, 409, s);
function parse(schema, body) {
  const r = schema.safeParse(body);
  if (!r.success) {
    const x = r.error.issues[0];
    check(
      false,
      400,
      "Check " +
        (x.path.join(" ").replaceAll("_", " ") || "these fields") +
        ". " +
        (x.code === "unrecognized_keys"
          ? "Unexpected field."
          : x.message.slice(0, 150)),
    );
  }
  return r.data;
}
const text = (max = 180) =>
    z
      .string()
      .trim()
      .min(1)
      .max(max)
      .refine((s) => !s.includes("\0")),
  opt = (max = 180) => text(max).optional(),
  email = z.string().trim().toLowerCase().pipe(z.email().max(254)),
  id = z.int().positive(),
  amount = z.number().min(0).max(1e14),
  day = z.iso.date(),
  link = z
    .url({ protocol: /^https$/ })
    .max(1024)
    .refine((s) => !new URL(s).username && !new URL(s).password);
const today = () => new Date().toISOString().slice(0, 10),
  random = () => c.randomBytes(32).toString("base64url");
function seal(data) {
  const iv = c.randomBytes(12),
    x = c.createCipheriv("aes-256-gcm", cfg.key, iv);
  return Buffer.concat([
    iv,
    x.update(JSON.stringify(data)),
    x.final(),
    x.getAuthTag(),
  ]).toString("base64url");
}
function open(data) {
  const b = Buffer.from(data, "base64url"),
    x = c.createDecipheriv("aes-256-gcm", cfg.key, b.subarray(0, 12));
  x.setAuthTag(b.subarray(-16));
  return JSON.parse(
    Buffer.concat([x.update(b.subarray(12, -16)), x.final()]).toString(),
  );
}
// Table and column identifiers come exclusively from server code and strict field schemas.
const add = (t, b) =>
  run(
    `INSERT INTO ${t} (${Object.keys(b)}) VALUES (${Object.keys(b).map(() => "?")})`,
    ...Object.values(b),
  ).lastInsertRowid;
const update = (t, b, r, key = "id") =>
  found(
    run(
      `UPDATE ${t} SET ${Object.keys(b).map((k) => k + "=?")} WHERE ${key}=?`,
      ...Object.values(b),
      r,
    ).changes,
  );
const by = (t, n) => found(get("SELECT * FROM " + t + " WHERE id=?", n));
const mine = (u, t = "startups") =>
  found(
    get(
      "SELECT * FROM " + t + " WHERE user_id=? ORDER BY id DESC LIMIT 1",
      u.id,
    ),
  );
const member = (n, role) => {
  const m = by("members", n);
  if (role) permit(m.role === role);
  return m;
};
function profile(u) {
  if (profiles[u.role])
    run(
      "INSERT OR IGNORE INTO " + profiles[u.role] + " (user_id) VALUES (?)",
      u.id,
    );
}
function audit(user_id, action, entity_id, ip_address) {
  add("audit_logs", { user_id, action, entity_id, ip_address });
}
function rate(scope, who, max, period = 900000) {
  const now = Date.now(),
    r = get(
      "INSERT INTO limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN until_at<=? THEN 1 ELSE hits+1 END,until_at=CASE WHEN until_at<=? THEN excluded.until_at ELSE until_at END RETURNING hits",
      sha(scope + ":" + who),
      now + period,
      now,
      now,
    );
  check(r.hits <= max, 429, "Too many attempts. Please try later.");
}
const ok = (res, data, status = 200) =>
  res.status(status).json({ success: true, data: data ?? {} });
module.exports = {
  F,
  M,
  I,
  R,
  B,
  E,
  H,
  A,
  staff,
  normal,
  roles,
  profiles,
  check,
  permit,
  found,
  valid,
  parse,
  z,
  text,
  opt,
  email,
  id,
  amount,
  day,
  link,
  today,
  random,
  seal,
  open,
  add,
  update,
  by,
  mine,
  member,
  profile,
  audit,
  rate,
  ok,
  get,
  all,
  run,
  tx,
  sha,
  cfg,
};
