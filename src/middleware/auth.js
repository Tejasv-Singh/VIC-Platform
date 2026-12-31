"use strict";
const c = require("node:crypto"),
  argon = require("node:util").promisify(c.argon2),
  { TOTP, Secret } = require("otpauth"),
  jwt = require("jsonwebtoken"),
  { parseCookie } = require("cookie");
const {
    cfg,
    check,
    permit,
    audit,
    rate,
    sha,
    random,
    seal,
    open,
    get,
    run,
    add,
    by,
    staff,
  } = require("../core"),
  { queue } = require("../mail");
async function hash(p, salt = c.randomBytes(16)) {
  const digest = await argon("argon2id", {
    message: Buffer.from(p),
    nonce: salt,
    parallelism: 1,
    tagLength: 32,
    memory: 32768,
    passes: 3,
  });
  return ["a2v1", salt.toString("hex"), digest.toString("hex")].join("$");
}
async function compare(p, s) {
  const good = /^a2v1\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(s);
  const result = await hash(
    p,
    good ? Buffer.from(s.split("$")[1], "hex") : undefined,
  );
  return good && c.timingSafeEqual(Buffer.from(s), Buffer.from(result));
}
const safe = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone,
  organization: u.organization,
  bio: u.bio,
  mail_enabled: !!u.mail_enabled,
  mfa: !!u.otp,
});
const enabled = (u) =>
  u && u.is_active && u.verified && u.approval === "approved";
const options = {
  httpOnly: true,
  secure: cfg.prod,
  sameSite: "lax",
  path: "/",
};
function current(req) {
  const raw = parseCookie(req.headers.cookie || "")[cfg.cookie];
  if (!raw) return;
  let v;
  try {
    v = jwt.verify(raw, cfg.jwt, {
      issuer: "vic",
      audience: cfg.origin,
      algorithms: ["HS256"],
    });
  } catch {
    return;
  }
  const u = get(
    "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.sid=? AND u.id=? AND s.expires>?",
    sha(v.jti),
    Number(v.sub),
    Date.now(),
  );
  if (enabled(u) && (!staff.includes(u.role) || u.otp)) {
    req.sid = sha(v.jti);
    return u;
  }
}
function auth(req, res, next) {
  req.user = current(req);
  check(req.user, 401, "Please sign in again.");
  next();
}
function revoke(uid) {
  for (const t of ["sessions", "tokens"])
    run("DELETE FROM " + t + " WHERE user_id=?", uid);
}
function issue(req, res, u, remember) {
  permit(enabled(u) && (!staff.includes(u.role) || u.otp));
  const life = staff.includes(u.role) ? 28800 : remember ? 1209600 : 43200;
  const jti = random(),
    signed = jwt.sign({ sub: String(u.id) }, cfg.jwt, {
      algorithm: "HS256",
      issuer: "vic",
      audience: cfg.origin,
      expiresIn: life,
      jwtid: jti,
    });
  add("sessions", {
    sid: sha(jti),
    user_id: u.id,
    expires: Date.now() + life * 1000,
  });
  res.cookie(cfg.cookie, signed, {
    ...options,
    ...(remember ? { maxAge: life * 1000 } : {}),
  });
  audit(u.id, "Signed in", u.id, req.ip);
  return { user: safe(u) };
}
function token(uid, kind, minutes, meta = {}) {
  const raw = random();
  if (uid && kind !== "oauth")
    run("DELETE FROM tokens WHERE user_id=? AND kind=?", uid, kind);
  add("tokens", {
    hash: sha(raw),
    user_id: uid,
    kind,
    expires: Date.now() + minutes * 60000,
    metadata: seal(meta),
  });
  return raw;
}
function read(raw, kind, consume = false) {
  const row = get(
    "SELECT * FROM tokens WHERE hash=? AND kind=? AND expires>?",
    sha(raw),
    kind,
    Date.now(),
  );
  check(row, 400, "Expired or invalid link. Request another.");
  if (consume) run("DELETE FROM tokens WHERE hash=?", sha(raw));
  return {
    u: row.user_id ? by("users", row.user_id) : null,
    data: open(row.metadata),
  };
}
function mailLink(u, kind, program) {
  const mins = kind === "verify" ? 1440 : 30,
    raw = token(u.id, kind, mins);
  const label =
    kind === "verify"
      ? "Verify your email"
      : kind === "setup"
        ? "Set up your administrator account"
        : "Reset your password";
  queue(
    u.id,
    "VIC · " + label,
    label +
      "\nOpen this private link within " +
      mins +
      " minutes.\n" +
      cfg.origin +
      "/" +
      kind +
      (program ? "?program=" + program : "") +
      "#" +
      raw +
      "\nIf you did not request this, ignore this email.",
    mins,
  );
}
function checkOTP(u, code, secret) {
  rate("otp", u.id, 6, 300000);
  const otp = new TOTP({ secret: Secret.fromBase32(secret || open(u.otp)) }),
    timestamp = Date.now(),
    delta = otp.validate({ token: code || "", window: 1, timestamp }),
    counter = Math.floor(timestamp / 30000) + delta;
  if (delta === null || (!secret && counter <= (u.last_otp ?? 0))) {
    audit(u.id, "Authenticator failed");
    check(false, 401, "Invalid or already used code. Wait for the next code.");
  }
  run("UPDATE users SET last_otp=? WHERE id=?", counter, u.id);
}
function begin(req, res, u, remember) {
  check(enabled(u), 403, "Confirm your email and wait for role approval.");
  if (staff.includes(u.role) || u.otp) {
    const secret = u.otp ? null : new Secret({ size: 20 }).base32;
    return { challenge: token(u.id, "mfa", 5, { remember, secret }), secret };
  }
  return issue(req, res, u, remember);
}
async function recheck(req) {
  const u = req.user;
  rate("sensitive", u.id, 8);
  check(
    (await compare(req.body.password, u.password)) &&
      current(req)?.password === u.password,
    401,
    "Incorrect password or expired session.",
  );
  if (u.otp) checkOTP(u, req.body.code);
}
module.exports = {
  hash,
  compare,
  safe,
  enabled,
  options,
  current,
  auth,
  revoke,
  issue,
  token,
  read,
  mailLink,
  checkOTP,
  begin,
  recheck,
};
