"use strict";
// Exercises the actual HTTP service. Refuses to seed a remote or production server.
const { F, I, M, R, B, E, H, A, roles } = require("../src/forms");
const { spawnSync } = require("node:child_process"),
  fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const crypto = require("node:crypto"),
  { TOTP, Secret } = require("otpauth");
const key = () => crypto.randomBytes(32).toString("hex");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const otp = (secret) =>
  new TOTP({ secret: Secret.fromBase32(secret) }).generate();
const email = (r) => r + "@example.invalid";
const date = (n) => new Date(Date.now() + n * 86400000).toISOString(),
  day = (n) => date(n).slice(0, 10);
function cli(env, ...args) {
  return spawnSync(process.execPath, ["tools/storage.js", ...args], {
    env,
    encoding: "utf8",
    timeout: 20000,
  });
}
async function scenario(env) {
  assert.equal(env.NODE_ENV, "test");
  assert.equal(env.APP_ORIGIN, "http://127.0.0.1:" + env.PORT);
  assert(!env.SMTP_HOST);
  const dir = path.dirname(env.DB_PATH),
    password = key(),
    cookies = {},
    U = {},
    counts = { requests: 0 },
    other = "second";
  async function api(
    r,
    endpoint,
    body,
    method = body ? "POST" : "GET",
    status,
  ) {
    const headers = {
      Origin: env.APP_ORIGIN,
      "X-VIC": "1",
      "Content-Type": Buffer.isBuffer(body)
        ? "application/pdf"
        : "application/json",
      Cookie: cookies[r] || "",
    };
    const res = await fetch(env.APP_ORIGIN + "/api/" + endpoint, {
      method,
      headers,
      body: Buffer.isBuffer(body) ? body : JSON.stringify(body),
    });
    counts.requests++;
    const c = res.headers.get("set-cookie");
    if (c) {
      cookies[r] = c.split(";")[0];
      if (cookies[r] !== "vic_dev=") {
        assert.match(c, /HttpOnly/);
        assert.match(c, /SameSite=Lax/i);
        assert.match(c, /Max-Age=/i);
      }
    }
    const binary = res.headers.get("Content-Type")?.includes("octet-stream");
    const x = binary ? Buffer.from(await res.arrayBuffer()) : await res.json();
    assert(
      status ? res.status === status : res.ok,
      [
        r,
        method,
        endpoint,
        res.status,
        x.error || "",
        "expected",
        status || "success",
      ].join(" "),
    );
    if (status >= 400) {
      assert.equal(x.success, false);
      return;
    }
    if (binary) {
      assert.match(res.headers.get("Content-Disposition"), /attachment/);
      return x;
    }
    assert(x.success);
    return x.data;
  }
  const PUT = (r, p, b, s) => api(r, p, b, "PUT", s),
    deny = (r, p, s = 403) => api(r, p, undefined, "GET", s);
  async function token(r, kind) {
    const file = path.join(dir, "test-mail.jsonl");
    for (let i = 0; i < 120; i++) {
      if (fs.existsSync(file)) {
        const m = fs
          .readFileSync(file, "utf8")
          .trim()
          .split("\n")
          .map((s) => JSON.parse(s))
          .reverse()
          .find((m) => m.to === email(r) && m.text.includes("/" + kind + "#"));
        if (m) return m.text.split("#")[1].split("\n")[0];
      }
      await sleep(100);
    }
    throw Error("Local message not found for " + kind);
  }
  async function login(r, p = password) {
    let x = await api(r, "auth/login", {
      email: email(r).toUpperCase(),
      password: p,
      remember: true,
    });
    if ([H, A].includes(r)) {
      assert(x.secret && x.challenge && !x.user);
      await deny(r, "dashboard", 401);
      const challenge = { challenge: x.challenge, code: otp(x.secret) };
      x = await api(r, "auth/challenge", challenge);
      await api(r, "auth/challenge", challenge, "POST", 400);
    }
    assert.equal(x.user.role, r === other ? F : r);
    U[r] = x.user;
    assert.equal((await api(r, "auth/me")).id, U[r].id);
  }
  const data = (r, name = "Alex Morgan") => ({
    email: email(r),
    password,
    role: r === H || r === other ? F : r,
    name,
  });
  await deny(null, "dashboard", 401);
  const adminEnv = { ...env, ADMIN_EMAIL: email(A) };
  const boot = cli(adminEnv, "bootstrap");
  assert.equal(boot.status, 0, boot.stderr);
  assert.notEqual(cli(adminEnv, "bootstrap").status, 0);
  const setup = { token: await token(A, "setup"), password };
  await api(null, "auth/setup", setup);
  await api(null, "auth/setup", setup, "POST", 400);
  await login(A);
  assert.equal((await api(A, "admin/users")).length, 1);
  for (const role of [A, H])
    await api(null, "auth/register", { ...data(role), role }, "POST", 400);
  await api(
    null,
    "auth/register",
    { ...data(F), password: "short" },
    "POST",
    400,
  );
  const names = {
    [F]: "Mira Shah",
    [M]: "Kabir Sen",
    [I]: "Dev Menon",
    [R]: "Leela Roy",
    [B]: "Arjun Patel",
    [E]: "Anita Kapoor",
    [H]: "Kiran Das",
    [other]: "Ravi Sood",
  };
  for (const [r, n] of Object.entries(names))
    await api(null, "auth/register", data(r, n));
  await api(
    null,
    "auth/register",
    { ...data(F), email: email(F).toUpperCase() },
    "POST",
    409,
  );
  await api(
    null,
    "auth/login",
    { email: email(F), password: key() },
    "POST",
    401,
  );
  await api(null, "auth/login", { email: email(F), password }, "POST", 403);
  for (const r of Object.keys(names)) {
    const verify = { token: await token(r, "verify") };
    await api(null, "auth/verify", verify);
    await api(null, "auth/verify", verify, "POST", 400);
  }
  await api(null, "auth/login", { email: email(M), password }, "POST", 403);
  const users = await api(A, "admin/users");
  for (const r of Object.keys(names)) {
    const id = users.find((u) => u.email === email(r)).id;
    if (![F, other].includes(r))
      await PUT(A, "admin/users/" + id + "/status", {
        action: "approved",
        ...(r === H ? { role: H } : {}),
      });
    await login(r);
  }
  await PUT(
    H,
    "admin/users/" + U[F].id + "/status",
    { action: "approved", role: A },
    403,
  );
  await PUT(H, "admin/settings", { registration: "closed" }, 403);
  await PUT(A, "admin/settings", { registration: "closed" });
  await api(null, "auth/register", data(F), "POST", 403);
  await PUT(A, "admin/settings", { registration: "open" });
  for (const r of [F, M, I, R, B, E]) await deny(r, "admin/users");
  await PUT(F, "auth/profile", {
    name: names[F],
    organization: "Northstar Labs",
    bio: "Energy storage research and field pilots.",
  });
  const startup = {
    name: "Northstar Labs",
    sector: "Energy",
    stage: "MVP",
    tagline: "Smarter storage for small grids",
    description:
      "A field trial of modular battery controls for remote communities.",
    customers: 2,
    team_size: 3,
    monthly_revenue: 12000,
  };
  await api(I, "startups", startup, "POST", 403);
  const s = await api(F, "startups", startup);
  await api(other, "startups", {
    name: "Birch Studio",
    sector: "Education",
    stage: "Prototype",
  });
  assert.equal((await api(I, "startups")).length, 0);
  await PUT(F, "startups/" + s.id + "/status", { status: "Active" }, 403);
  await PUT(H, "startups/" + s.id + "/status", { status: "Active" });
  await api(F, "team", { name: "Pari Rao", position: "Co-founder" });
  const milestone = (title, progress, n) =>
    api(F, "startups/" + s.id + "/milestones", {
      title,
      target_date: day(n),
      progress,
    });
  const m = await milestone("Complete field trials", 60, 8);
  await milestone("Build working prototype", 100, 5);
  await milestone("Prepare pilot proposal", 25, 12);
  await PUT(other, "startups/milestones/" + m.id, { progress: 0 }, 404);
  await PUT(M, "mentors/profile", {
    expertise: "Energy",
    is_available: true,
    availability: "Tuesday afternoons IST",
    company: "Fieldwork Studio",
    bio: "Product discovery and pilot operations.",
  });
  const mentor = (await api(F, "mentors"))[0];
  const booking = {
    duration_mins: 45,
    scheduled_at: date(4),
    agenda: "Define the pilot success criteria",
  };
  const session = () => api(F, "mentors/" + mentor.id + "/book", booking);
  const sess = await session(),
    endpoint = "mentors/sessions/" + sess.id;
  await PUT(M, endpoint + "/status", { status: "Confirmed" });
  await api(I, "meetings", { ...booking, guest: U[F].id }, "POST", 409);
  await PUT(M, endpoint + "/status", {
    status: "Completed",
    notes: "Private session note.",
  });
  assert(!("notes" in (await api(F, "mentors/my/sessions"))[0]));
  await PUT(F, endpoint + "/feedback", {
    feedback_rating: 5,
    feedback: "Helpful breakdown of success criteria.",
  });
  const next = await api(F, "mentors/" + mentor.id + "/book", {
    ...booking,
    scheduled_at: date(6),
    agenda: "Review the distribution plan",
  });
  await PUT(M, "mentors/sessions/" + next.id + "/status", {
    status: "Confirmed",
  });
  await PUT(I, "investors/profile", {
    firm_name: "Cedar Partners",
    sectors_focus: "Energy",
    investment_stage: "MVP",
    min_ticket: 50000,
    max_ticket: 500000,
  });
  assert.equal((await api(I, "startups?sector=energy&stage=MVP")).length, 1);
  assert.equal((await api(I, "startups?sector=Education")).length, 0);
  await PUT(I, "investors/saved/" + s.id, { saved: true });
  await api(I, "investors/" + s.id + "/connect", {
    message: "Can we discuss your pilot?",
  });
  const deal = await api(I, "investors/deals", {
    startup_id: s.id,
    proposed_amount: 200000,
  });
  await PUT(I, "investors/deals/" + deal.id, { stage: "Diligence" });
  await deny(F, "investors/my/deals");
  const mt = await api(I, "meetings", {
    ...booking,
    agenda: "Pilot funding discussion",
    scheduled_at: date(7),
    guest: U[F].id,
  });
  await PUT(F, "meetings/" + mt.id, { status: "Confirmed" });
  const upload =
    "dataroom/" + s.id + "/documents?title=Pilot%20brief&category=Pitch%20deck";
  const pdf = Buffer.from(
    "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF",
  );
  await api(F, upload, Buffer.from("Invalid format"), "POST", 400);
  const doc = await api(F, upload, pdf),
    download = "documents/" + doc.id + "/download";
  assert.deepEqual(await api(F, download), pdf);
  await deny(other, download, 404);
  await deny(I, download, 404);
  await deny(A, download);
  const share = (grant) =>
    PUT(F, "documents/" + doc.id + "/access", { investor_id: U[I].id, grant });
  await share(true);
  assert.deepEqual(await api(I, download), pdf);
  await share(false);
  await deny(I, download, 404);
  await share(true);
  const desc = "Pilot support for teams developing energy solutions.";
  const fund = await api(A, "funding/schemes", {
    name: "Field trial grants",
    authority: "Pilot office",
    description: desc,
    min_amount: 50000,
    max_amount: 150000,
    sector: "Energy",
    deadline: day(2),
    status: "Open",
  });
  const prog = await api(H, "programs", {
    name: "Venture studio",
    description: desc,
    program_type: "Incubation",
    duration_months: 3,
    cohort_size: 15,
    start_date: day(20),
    deadline: day(10),
    status: "Active",
  });
  const pitch = "Validate the system with two trial sites.",
    request = { scheme_id: fund.id, pitch, amount_applied: 120000 };
  assert.equal((await api(F, "funding/schemes"))[0].match, true);
  const f = await api(F, "funding/apply", request);
  await api(F, "funding/apply", request, "POST", 409);
  const apply = "programs/" + prog.id + "/apply",
    p = await api(F, apply, { pitch });
  await api(F, apply, { pitch }, "POST", 409);
  assert.equal((await api(F, "applications")).length, 2);
  assert.equal((await api(other, "applications")).length, 0);
  const assign = (kind, x) =>
    api(A, "assignments", {
      kind,
      application_id: x.id,
      evaluator_id: U[E].id,
    });
  const pa = await assign("program", p),
    fa = await assign("funding", f);
  await assign("startup", s);
  assert((await api(E, "assignments")).every((x) => !x.pitch));
  const scores = {
    innovation_score: 8,
    market_score: 7,
    technology_score: 6,
    scalability_score: 8,
    revenue_score: 5,
    team_score: 7,
    recommendation: "Revise",
    remarks: "Add measurement criteria for the field trial.",
  };
  const evaluate = (x, status) =>
    api(E, "assessments", { ...scores, assignment_id: x.id }, "POST", status);
  await evaluate(pa, 409);
  await PUT(E, "assignments/" + pa.id + "/conflict", { conflict: false });
  await PUT(E, "assignments/" + fa.id + "/conflict", {
    conflict: true,
    reason: "Prior engagement",
  });
  await evaluate(fa, 409);
  await evaluate(pa);
  await evaluate(pa, 409);
  assert.equal((await api(F, "assessments"))[0].overall_score, 69);
  await PUT(H, "programs/enrollments/" + p.id, { status: "Under review" });
  await PUT(R, "researchers/profile", {
    institution: "Hillside Institute",
    research_areas: "Thermal storage",
  });
  await api(R, "projects", {
    title: "Storage validation",
    description: desc,
    status: "In progress",
  });
  const tech = await api(R, "technologies", {
    title: "Thermal test rig",
    category: "Energy",
    description: desc,
    trl_level: 6,
    status: "Available",
  });
  await api(R, "technologies/ip", {
    title: "Control circuit",
    ip_type: "Patent",
    status: "Draft",
  });
  const problem = await api(B, "problems", {
    title: "Reduce storage losses",
    company_name: "River Works",
    description: desc,
    problem_type: "Innovation challenge",
    sector: "Energy",
    deadline: day(16),
    status: "Open",
  });
  await api(B, "technologies/" + tech.id + "/license", {
    terms: "Field trials only.",
    license_type: "Non-exclusive",
  });
  await api(R, "problems/" + problem.id + "/solutions", {
    title: "Thermal monitoring",
    description: desc,
  });
  await api(B, "partnerships", {
    recipient: U[R].id,
    proposal: "Independent testing of the thermal test rig.",
  });
  await api(M, "messages", {
    recipient: U[F].id,
    body: "Please bring the pilot plan to our next session.",
  });
  assert.equal((await api(F, "messages")).length, 1);
  assert.equal((await api(I, "messages")).length, 0);
  const event = await api(A, "events", {
    title: "Pilot review",
    event_type: "Workshop",
    description: desc,
    start_date: date(8),
    location: "Studio",
    capacity: 1,
    status: "Upcoming",
  });
  const reserve = "events/" + event.id + "/register";
  await api(F, reserve, {});
  await api(M, reserve, {}, "POST", 409);
  const course = await api(H, "courses", {
    title: "Field research",
    description: desc,
    category: "Research",
    level: "Introductory",
    duration_hours: 2,
    instructor: "VIC panel",
    lesson: "Write a testable hypothesis and identify a metric for each pilot.",
  });
  await api(F, "courses/" + course.id + "/enroll", {});
  await PUT(F, "courses/" + course.id + "/progress", { progress: 50 });
  await api(H, "resources", {
    name: "Test reference",
    category: "Tools",
    description: desc,
    file_format: "HTML",
    file_url: "https://example.invalid/reference",
  });
  await api(A, "articles", {
    title: "Field trial applications",
    description: desc,
    published: true,
  });
  await api(F, "community/posts", {
    post_type: "Question",
    content: "How do you plan a field trial?",
  });
  await api(M, "circles-does-not-exist", {}, "POST", 404);
  await api(M, "community/circles", {
    name: "Founders and mentors",
    description: desc,
  });
  await api(F, "services", {
    title: "Pilot support",
    service_type: "Review",
    description: desc,
    priority: "Medium",
  });
  for (const r of Object.keys(roles)) {
    await api(r, "dashboard");
    await api(r, "auth/notifications");
  }
  assert((await api(F, "auth/notifications")).length > 0);
  assert((await api(A, "admin/audit-logs")).length > 10);
  await api(null, "auth/forgot", { email: email(other) });
  const reset = { token: await token(other, "reset"), password: key() };
  await api(null, "auth/reset", reset);
  await api(null, "auth/reset", reset, "POST", 400);
  await deny(other, "auth/me", 401);
  await login(other, reset.password);
  return {
    api,
    PUT,
    deny,
    cookies,
    U,
    other,
    counts,
    login,
    password,
    otherPassword: reset.password,
  };
}
module.exports = { scenario, key, email, sleep, cli, otp };
if (require.main === module)
  scenario(process.env)
    .then(({ cookies, counts }) => {
      fs.writeFileSync(
        path.join(path.dirname(process.env.DB_PATH), "clients.json"),
        JSON.stringify(cookies),
        { mode: 0o600, flag: "wx" },
      );
      console.log("Fixture HTTP checks:", counts.requests);
    })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    });
