"use strict";
const router = require("express").Router(),
  { Secret } = require("otpauth"),
  { demo } = require("../db/database");
const {
  cfg,
  z,
  F,
  A,
  staff,
  normal,
  email,
  parse,
  text,
  opt,
  check,
  permit,
  valid,
  ok,
  get,
  run,
  all,
  rate,
  add,
  update,
  audit,
  tx,
  profile,
  seal,
  by,
} = require("../core");
const {
  hash,
  compare,
  safe,
  enabled,
  options,
  auth,
  current,
  revoke,
  issue,
  token,
  read,
  mailLink,
  checkOTP,
  begin,
  recheck,
} = require("../middleware/auth");
const password = z
  .string()
  .min(15, "Use at least 15 characters.")
  .max(128)
  .refine(
    (p) =>
      p.trim().length >= 15 &&
      new Set(p).size >= 6 &&
      !/^(password|123456789|qwerty|letmein)/i.test(p),
    "Choose a less predictable passphrase.",
  );
const pass = z.string().min(1).max(256),
  code = z.string().regex(/^\d{6}$/),
  raw = z.string().regex(/^[\w-]{43}$/);
const secure = { password: pass, code: code.optional() },
  lookup = (addr) => get("SELECT * FROM users WHERE email=?", addr);
const registration = () =>
  get("SELECT value FROM settings WHERE key='registration'")?.value !==
  "closed";
function route(path, fields, fn, restricted = false, method = "post") {
  router[method](path, ...(restricted ? [auth] : []), async (req, res) => {
    const b = parse(z.strictObject(fields), req.body ?? {});
    rate("auth:" + path, req.ip, 60);
    if (b.email) rate(path, b.email, path === "/login" ? 10 : 6);
    ok(res, await fn(b, req, res), path === "/register" ? 201 : 200);
  });
}
router.get("/session", (req, res) => {
  const u = current(req);
  ok(res, {
    user: u ? safe(u) : null,
    providers: Object.keys(cfg.providers),
    linked: u
      ? all("SELECT provider FROM identities WHERE user_id=?", u.id).map(
          (x) => x.provider,
        )
      : [],
    registration: registration(),
  });
});
router.get("/me", auth, (req, res) => ok(res, safe(req.user)));
route(
  "/register",
  {
    name: text(90),
    email,
    password,
    role: z.enum(normal),
    phone: opt(32),
    program: z.int().positive().optional(),
  },
  async (b, req) => {
    check(registration(), 403, "Registration closed.");
    valid(
      !demo(b.email) && !lookup(b.email),
      "Email unavailable. Try signing in or recovering access.",
    );
    const digest = await hash(b.password);
    return tx(() => {
      valid(!lookup(b.email), "Email unavailable.");
      permit(registration());
      const approval = b.role === F ? "approved" : "pending";
      const { program, ...details } = b;
      const uid = add("users", { ...details, password: digest, approval }),
        u = by("users", uid);
      profile(u);
      mailLink(u, "verify", b.role === F ? program : undefined);
      audit(uid, "Registration submitted", uid, req.ip);
      return { approval };
    });
  },
);
route(
  "/login",
  { email, password: pass, remember: z.boolean().default(false) },
  async (b, req, res) => {
    const u = lookup(b.email);
    if (
      !(await compare(b.password, u?.password)) ||
      !u?.is_active ||
      by("users", u.id).password !== u.password
    ) {
      audit(u?.id, "Sign-in failed", null, req.ip);
      check(
        false,
        401,
        "Invalid credentials. Returning members may need a password reset.",
      );
    }
    return begin(req, res, by("users", u.id), b.remember);
  },
);
route("/challenge", { challenge: raw, code }, (b, req, res) => {
  const { u, data } = read(b.challenge, "mfa");
  permit(enabled(u) && !!u.otp === !data.secret);
  checkOTP(u, b.code, data.secret);
  read(b.challenge, "mfa", true);
  if (data.secret) {
    update("users", { otp: seal(data.secret) }, u.id);
    audit(u.id, "Authenticator enrolled");
  }
  return issue(req, res, by("users", u.id), data.remember);
});
for (const kind of ["forgot", "resend"])
  route("/" + kind, { email }, (b) => {
    const u = lookup(b.email);
    if (u?.is_active) {
      if (kind === "forgot")
        mailLink(u, u.password === "!" && u.role === A ? "setup" : "reset");
      else if (!u.verified && u.password.startsWith("a2v1"))
        mailLink(u, "verify");
    }
    return { sent: true };
  });
route("/verify", { token: raw }, (b) =>
  tx(() => {
    const { u } = read(b.token, "verify", true);
    permit(u.is_active);
    update("users", { verified: 1 }, u.id);
    audit(u.id, "Email verified");
    return { approval: u.approval };
  }),
);
for (const kind of ["reset", "setup"])
  route("/" + kind, { token: raw, password }, async (b) => {
    read(b.token, kind);
    const digest = await hash(b.password);
    return tx(() => {
      const { u } = read(b.token, kind, true);
      permit(u.is_active);
      update("users", { password: digest, verified: 1 }, u.id);
      revoke(u.id);
      run("DELETE FROM identities WHERE user_id=?", u.id);
      audit(u.id, "Password set");
      require("../mail").queue(
        u.id,
        "VIC · Security update",
        "Your password was set. All sessions and external sign-in links were cleared.",
      );
      return { approval: u.approval };
    });
  });
route("/logout", {}, (_, req, res) => {
  const u = current(req);
  if (u) {
    run("DELETE FROM sessions WHERE sid=?", req.sid);
    audit(u.id, "Signed out");
  }
  res.clearCookie(cfg.cookie, options);
});
route(
  "/profile",
  {
    name: text(90),
    phone: opt(32),
    bio: opt(1800),
    organization: opt(140),
    mail_enabled: z.boolean().optional(),
  },
  (b, req) => {
    if ("mail_enabled" in b) b.mail_enabled = +b.mail_enabled;
    update("users", b, req.user.id);
    audit(req.user.id, "Profile updated");
    return safe(by("users", req.user.id));
  },
  true,
  "put",
);
route(
  "/password",
  { ...secure, next: password },
  async (b, req, res) => {
    await recheck(req);
    const digest = await hash(b.next);
    permit(current(req)?.password === req.user.password);
    tx(() => {
      update("users", { password: digest }, req.user.id);
      revoke(req.user.id);
      audit(req.user.id, "Password changed");
    });
    res.clearCookie(cfg.cookie, options);
  },
  true,
);
route(
  "/otp/start",
  { password: pass },
  async (b, req) => {
    permit(!req.user.otp);
    await recheck(req);
    const secret = new Secret({ size: 20 }).base32;
    return { secret, challenge: token(req.user.id, "enroll", 5, { secret }) };
  },
  true,
);
route(
  "/otp/enable",
  { challenge: raw, code },
  (b, req) => {
    const { u, data } = read(b.challenge, "enroll");
    permit(u.id === req.user.id && !u.otp);
    checkOTP(u, b.code, data.secret);
    update("users", { otp: seal(data.secret) }, u.id);
    revoke(u.id);
    audit(u.id, "Authenticator enabled");
  },
  true,
);
route(
  "/otp/disable",
  secure,
  async (b, req) => {
    permit(!staff.includes(req.user.role) && req.user.otp);
    await recheck(req);
    update("users", { otp: null, last_otp: null }, req.user.id);
    revoke(req.user.id);
    audit(req.user.id, "Authenticator disabled");
  },
  true,
);
route(
  "/account",
  { ...secure, action: z.enum(["delete", "deactivate"]) },
  async (b, req, res) => {
    await recheck(req);
    const u = req.user;
    tx(() => {
      if (u.role === A)
        valid(
          get("SELECT 1 FROM members WHERE role='admin' AND id<>?", u.id),
          "Keep another active administrator first.",
        );
      revoke(u.id);
      run("DELETE FROM identities WHERE user_id=?", u.id);
      run("DELETE FROM mail_queue WHERE user_id=?", u.id);
      if (b.action === "delete") {
        update(
          "users",
          {
            name: "Deleted member",
            email: require("../core").random() + "@removed.invalid",
            is_active: 0,
            approval: "deleted",
            password: "!",
            otp: null,
            last_otp: null,
            phone: null,
            avatar: null,
            bio: null,
            organization: null,
            verified: 0,
          },
          u.id,
        );
        run("DELETE FROM notifications WHERE user_id=?", u.id);
        run("DELETE FROM grants WHERE investor_id=?", u.id);
        run(
          "DELETE FROM data_room_docs WHERE uploaded_by=? AND payload IS NOT NULL",
          u.id,
        );
      } else update("users", { is_active: 0, approval: "disabled" }, u.id);
      audit(
        u.id,
        b.action === "delete" ? "Account deleted" : "Account deactivated",
      );
    });
    res.clearCookie(cfg.cookie, options);
  },
  true,
);
require("./oauth")(router, route, secure);
module.exports = router;
