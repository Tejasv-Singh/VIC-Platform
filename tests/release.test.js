"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  net = require("node:net");
const { once } = require("node:events"),
  { DatabaseSync } = require("node:sqlite");
const { key, scenario, cli, otp, email, sleep } = require("./scenario");
const { roles, F, A, M, H, I } = require("../src/forms");
async function environment(t, production = false) {
  const d = fs.mkdtempSync(
    path.join(production ? os.homedir() : os.tmpdir(), ".vic-qa-"),
  );
  t.after(() => fs.rmSync(d, { recursive: true, force: true }));
  if (process.platform === "win32")
    assert(require("../src/private-folder")(d, true), "Private test directory");
  const probe = net.createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const PORT = String(probe.address().port);
  await new Promise((r) => probe.close(r));
  return {
    PATH: process.env.PATH,
    ...(process.platform === "win32"
      ? {
          SystemRoot: process.env.SystemRoot,
          USERPROFILE: os.homedir(),
          TEMP: os.tmpdir(),
          TMP: os.tmpdir(),
        }
      : {}),
    HOME: d,
    PORT,
    DB_PATH: path.join(d, "vic.db"),
    JWT_SECRET: key(),
    APP_KEY: key(),
    NODE_ENV: "test",
    APP_ORIGIN: "http://127.0.0.1:" + PORT,
    ...(production
      ? {
          NODE_ENV: "production",
          APP_ORIGIN: "https://vic.example.invalid",
          SMTP_HOST: "mail.example.invalid",
          SMTP_PORT: "587",
          SMTP_USER: "qa",
          SMTP_PASS: key(),
          MAIL_FROM: email("test"),
        }
      : {}),
  };
}
const base = (e) => "http://127.0.0.1:" + e.PORT;
async function run(env, fn, dist = false) {
  const child = spawn(
    process.execPath,
    [dist ? "dist/src/server.js" : "src/server.js"],
    { env, stdio: ["ignore", "ignore", "pipe"] },
  );
  let errors = "";
  child.stderr.on("data", (s) => (errors += s));
  try {
    let live = false;
    for (let n = 0; n < 200; n++) {
      if (child.exitCode !== null) throw Error("Server stopped " + errors);
      try {
        const r = await fetch(base(env) + "/api/health", {
          headers: { Connection: "close" },
        });
        if ((await r.json()).database === "ready") {
          live = true;
          break;
        }
      } catch {}
      await sleep(60);
    }
    assert(live, errors);
    await fn();
  } finally {
    if (child.exitCode === null) {
      const stop = once(child, "exit");
      child.kill("SIGTERM");
      await stop;
    }
  }
  assert(!errors.includes("Request failed"), errors);
}
function inspect(env, fn) {
  const db = new DatabaseSync(env.DB_PATH);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}
function pathFor(env, name) {
  return { ...env, DB_PATH: path.join(env.HOME, name + ".db") };
}
test(
  "Eight roles, access boundaries, restart, expiration, recovery and logout",
  { timeout: 120000 },
  async (t) => {
    const env = await environment(t);
    let s;
    await run(env, async () => {
      s = await scenario(env);
      const { api, deny, other, U, otherPassword, login } = s;
      inspect(env, (db) => {
        assert.equal(
          db.prepare("PRAGMA journal_mode").get().journal_mode,
          "wal",
        );
        assert.equal(
          db
            .prepare(
              "SELECT count(*) n FROM users WHERE password like 'a2v1$%'",
            )
            .get().n,
          9,
        );
        db.prepare("UPDATE sessions SET expires=0 WHERE user_id=?").run(
          U[other].id,
        );
      });
      await deny(other, "auth/me", 401);
      await login(other, otherPassword);
      const fresh = key();
      await api(other, "auth/password", {
        password: otherPassword,
        next: fresh,
      });
      await deny(other, "auth/me", 401);
      await login(other, fresh);
      s.otherPassword = fresh;
      const e = await api(other, "auth/otp/start", { password: fresh });
      await api(other, "auth/otp/enable", {
        challenge: e.challenge,
        code: otp(e.secret),
      });
      await deny(other, "auth/me", 401);
      // Advance the stored test replay counter instead of waiting for the next clock tick.
      inspect(env, (db) =>
        db
          .prepare("UPDATE users SET last_otp=NULL WHERE id=?")
          .run(U[other].id),
      );
      const step = await api(other, "auth/login", {
        email: email(other),
        password: fresh,
        remember: true,
      });
      assert.equal(step.secret, null);
      await api(other, "auth/challenge", {
        challenge: step.challenge,
        code: otp(e.secret),
      });
      inspect(env, (db) =>
        db
          .prepare("UPDATE users SET last_otp=NULL WHERE id=?")
          .run(U[other].id),
      );
      await api(other, "auth/otp/disable", {
        password: fresh,
        code: otp(e.secret),
      });
      await login(other, fresh);
      const miss = () =>
        api(
          null,
          "auth/login",
          { email: email("unknown"), password: key() },
          "POST",
          401,
        );
      for (let i = 0; i < 10; i++) await miss();
      await api(
        null,
        "auth/login",
        { email: email("unknown"), password: key() },
        "POST",
        429,
      );
      const statuses = await Promise.all(
        Array.from({ length: 8 }, () =>
          fetch(base(env) + "/api/events/1/register", {
            method: "POST",
            headers: {
              Origin: env.APP_ORIGIN,
              "X-VIC": "1",
              "Content-Type": "application/json",
              Cookie: s.cookies[M],
            },
            body: "{}",
          }).then((r) => r.status),
        ),
      );
      assert(statuses.every((x) => x === 409));
    });
    const snapshot = cli(env, "backup");
    assert.equal(snapshot.status, 0, snapshot.stderr);
    const dest = pathFor(env, "recovered"),
      file = snapshot.stdout.trim();
    if (process.platform === "win32")
      assert(require("../src/private-folder")(path.dirname(file)));
    else assert.equal(fs.statSync(file).mode & 0o777, 0o600);
    assert.notEqual(cli(env, "restore", file).status, 0);
    const recover = cli(dest, "restore", file);
    assert.equal(recover.status, 0, recover.stderr);
    inspect(dest, (db) => {
      for (const table of ["tokens", "mail_queue", "sessions"])
        assert.equal(db.prepare("SELECT count(*) n FROM " + table).get().n, 0);
      assert.equal(db.prepare("SELECT count(*) n FROM startups").get().n, 2);
      assert(
        db.prepare("SELECT length(payload) n FROM data_room_docs").get().n > 50,
      );
    });
    assert.notEqual(cli({ ...env, APP_KEY: key() }, "migrate").status, 0);
    await run(
      env,
      async () => {
        const {
          api,
          PUT,
          U,
          counts,
          cookies,
          deny,
          other,
          otherPassword,
          login,
        } = s;
        assert.equal(
          (await api(F, "dashboard")).startup.name,
          "Northstar Labs",
        );
        assert.equal((await api(I, "documents")).length, 1);
        const reminders = async (r) =>
          (await api(r, "auth/notifications")).filter(
            (x) =>
              x.title.startsWith("Due soon") &&
              x.message === "Field trial grants",
          );
        assert.equal((await reminders(F)).length, 0);
        const [item] = await reminders(other);
        assert(item);
        await PUT(F, "auth/notifications/" + item.id + "/read", {}, 404);
        await PUT(other, "auth/notifications/" + item.id + "/read", {});
        await api(other, "auth/account", {
          action: "deactivate",
          password: otherPassword,
        });
        await deny(other, "auth/me", 401);
        await PUT(A, "admin/users/" + U[other].id + "/status", {
          action: "approved",
        });
        await login(other, otherPassword);
        await api(other, "auth/account", {
          action: "delete",
          password: otherPassword,
        });
        await deny(other, "auth/me", 401);
        await PUT(
          A,
          "admin/users/" + U[other].id + "/status",
          { action: "approved" },
          403,
        );
        for (const r of Object.keys(roles)) {
          const captured = cookies[r];
          await api(r, "auth/logout", {});
          cookies[r] = captured;
          await deny(r, "dashboard", 401);
        }
        t.diagnostic(
          counts.requests +
            " HTTP checks through the scenario client, plus 8 parallel capacity rejections and health checks",
        );
      },
      true,
    );
  },
);
test("Migration preserves business rows, quarantines legacy demo and rolls back duplicates", async (t) => {
  const e = await environment(t);
  const make = (env, dup) =>
    inspect(env, (db) => {
      db.exec(fs.readFileSync("src/db/migrations/001.sql", "utf8"));
      const add = db.prepare(
        "INSERT INTO users (name,email,role,password) VALUES('Trial',?,?,?)",
      );
      add.run(" Ada@Example.invalid ", F, key());
      add.run(dup ? "ada@example.invalid" : "startup@vic.in", F, key());
      add.run(email(M), M, key());
      db.exec(
        "INSERT INTO startups(user_id,name) VALUES(1,'Existing startup')",
      );
    });
  make(e, false);
  let result = cli(e, "migrate");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(cli(e, "migrate").status, 0);
  assert.equal(
    fs.readdirSync(e.HOME).filter((n) => n.startsWith("before-upgrade")).length,
    1,
  );
  inspect(e, (db) => {
    const rows = db.prepare("SELECT * FROM users ORDER BY id").all();
    assert.equal(rows[0].email, "ada@example.invalid");
    assert.equal(rows[0].verified, 0);
    assert.equal(rows[1].approval, "demo");
    assert.equal(rows[1].is_active, 0);
    assert.equal(rows[2].approval, "pending");
    assert.equal(
      db.prepare("SELECT name FROM startups WHERE user_id=1").get().name,
      "Existing startup",
    );
  });
  const dup = pathFor(e, "conflict");
  make(dup, true);
  result = cli(dup, "migrate");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Conflicting emails/);
  inspect(dup, (db) => {
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, 0);
    assert.equal(
      db.prepare("SELECT email FROM users where id=1").get().email,
      " Ada@Example.invalid ",
    );
  });
  const empty = pathFor(e, "empty");
  fs.writeFileSync(empty.DB_PATH, "");
  assert.notEqual(cli(empty, "migrate").status, 0);
});
test("Production bundle startup, safe defaults, scope, headers and database readiness", async (t) => {
  const e = await environment(t, true);
  for (const changes of [
    { JWT_SECRET: "" },
    { APP_KEY: e.JWT_SECRET },
    { SMTP_HOST: "" },
    { DB_PATH: "" },
    { DB_PATH: path.join(os.tmpdir(), "vic-test-rejected.db") },
    { APP_ORIGIN: base(e) },
    { GOOGLE_CLIENT_ID: key() },
  ]) {
    const r = cli({ ...e, ...changes }, "migrate");
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /Configuration error/);
  }
  await run(
    e,
    async () => {
      const url = base(e);
      const root = await fetch(url);
      assert.equal(root.status, 200);
      assert.match(
        root.headers.get("content-security-policy"),
        /frame-ancestors 'none'/,
      );
      assert(root.headers.get("strict-transport-security"));
      const body = await root.text();
      assert.match(body, /assets\/index-/);
      assert(body.includes('rel="canonical" href="' + e.APP_ORIGIN + '/"'));
      const programs = await (await fetch(url + "/programs")).text();
      assert(
        programs.includes("<title>Open incubation programs | VIC</title>"),
      );
      assert(programs.includes('content="See programs accepting applications'));
      assert.equal((await fetch(url + "/not-a-page")).status, 404);
      assert.equal((await fetch(url + "/mentor-profile")).status, 200);
      assert.equal(
        (await fetch(url + "/dashboard/meetings")).headers.get("x-robots-tag"),
        "noindex",
      );
      for (const h of body.matchAll(/(?:href|src)="(\/[^"]+)"/g))
        assert.equal((await fetch(url + h[1])).status, 200);
      for (const p of [
        "/robots.txt",
        "/sitemap.xml",
        "/login",
        "/register",
        "/api/public",
      ])
        assert.equal((await fetch(url + p)).status, 200);
      assert.equal((await fetch(url + "/api/dashboard")).status, 401);
      assert.equal(
        (
          await fetch(url + "/api/auth/session", {
            headers: { Origin: "https://unrelated.invalid" },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await fetch(url + "/api/auth/logout", {
            method: "POST",
            headers: { Origin: e.APP_ORIGIN },
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await fetch(url + "/api/auth/logout", {
            method: "POST",
            headers: { Origin: e.APP_ORIGIN, "X-VIC": "1" },
          })
        ).status,
        415,
      );
      inspect(e, (db) =>
        assert.equal(db.prepare("SELECT count(*) n FROM users").get().n, 0),
      );
      if(process.platform==="win32"){
        // Windows keeps the open database locked. Exercise the same health
        // failure and recovery using the schema version on this disposable DB.
        inspect(e, db=>db.exec("PRAGMA user_version=3"));
        try {
          assert.equal((await fetch(url+"/api/health")).status,503);
        } finally {
          inspect(e, db=>db.exec("PRAGMA user_version=2"));
        }
      } else {
      // Rename only this empty disposable database, then immediately put it back.
      fs.renameSync(e.DB_PATH, e.DB_PATH + ".paused");
      try {
        assert.equal((await fetch(url + "/api/health")).status, 503);
      } finally {
        fs.renameSync(e.DB_PATH + ".paused", e.DB_PATH);
      }
      }
      assert.equal((await fetch(url + "/api/health")).status, 200);
    },
    true,
  );
});
test("Provider setup generates authorization URLs and rejects unbound callbacks offline", async (t) => {
  const e = {
    ...(await environment(t)),
    GOOGLE_CLIENT_ID: key(),
    GOOGLE_CLIENT_SECRET: key(),
    MICROSOFT_CLIENT_ID: key(),
    MICROSOFT_CLIENT_SECRET: key(),
    MICROSOFT_TENANT_ID: require("node:crypto").randomUUID(),
  };
  await run(e, async () => {
    for (const provider of ["google", "microsoft"]) {
      const r = await fetch(base(e) + "/api/auth/oauth/start", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-VIC": "1",
          Origin: e.APP_ORIGIN,
        },
        body: JSON.stringify({ provider }),
      });
      const url = new URL((await r.json()).data.url);
      assert.equal(url.protocol, "https:");
      assert.equal(url.searchParams.get("code_challenge_method"), "S256");
      assert(url.searchParams.has("nonce"));
      const callback = url.searchParams.get("redirect_uri");
      assert.equal(
        callback,
        e.APP_ORIGIN + "/api/auth/oauth/" + provider + "/callback",
      );
      const res = await fetch(
        callback + "?state=" + url.searchParams.get("state") + "&code=test",
        { redirect: "manual" },
      );
      assert.equal(res.headers.get("location"), "/login#provider-error");
    }
  });
});
