"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  { DatabaseSync } = require("node:sqlite"),
  { file } = require("../src/config");
async function main() {
  const action = process.argv[2];
  if (action === "restore") {
    const source = path.resolve(process.argv[3] || "");
    if (
      !process.argv[3] ||
      !fs.existsSync(source) ||
      [file, file + "-wal", file + "-shm"].some((f) => fs.existsSync(f))
    )
      throw Error("Restore to a NEW DB_PATH. Keep the original unchanged.");
    const c = new DatabaseSync(source, { readOnly: true });
    if (
      c.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
      c.prepare("PRAGMA foreign_key_check").get() ||
      !c
        .prepare(
          "SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'",
        )
        .get()
    )
      throw Error("Invalid snapshot");
    c.prepare("VACUUM INTO ?").run(file);
    c.close();
    const { db, integrity } = require("../src/db/database");
    db.exec(
      "DELETE FROM sessions; DELETE FROM tokens; DELETE FROM mail_queue;",
    );
    integrity(db);
    db.close();
    console.log("Restored to separate database. Sessions and queue cleared.");
    return;
  }
  if (action === "backup" && !fs.existsSync(file))
    throw Error("Source database missing");
  const { db, backup, demo } = require("../src/db/database");
  if (action === "bootstrap") {
    const {
      get,
      add,
      tx,
      parse,
      email,
      valid,
      audit,
      by,
    } = require("../src/core");
    const address = parse(email, process.env.ADMIN_EMAIL);
    tx(() => {
      valid(
        !get(
          "SELECT 1 FROM users WHERE role='admin' AND approval='approved' AND is_active=1",
        ),
        "An administrator exists. Use recovery.",
      );
      valid(
        !get("SELECT 1 FROM users WHERE email=?", address) && !demo(address),
        "Use an unused mailbox controlled by the operator.",
      );
      const id = add("users", {
        name: "VIC Administrator",
        email: address,
        password: "!",
        role: "admin",
        approval: "approved",
      });
      require("../src/middleware/auth").mailLink(by("users", id), "setup");
      audit(id, "Administrator invited by operator");
    });
    await require("../src/mail").flush();
    console.log(
      "Administrator invitation queued. Check delivery and enroll an authenticator.",
    );
  } else if (action === "backup") console.log(backup());
  else console.log("Schema ready.");
  db.close();
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
