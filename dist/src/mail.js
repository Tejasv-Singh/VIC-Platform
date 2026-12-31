"use strict";
const fs = require("node:fs"),
  path = require("node:path");
const { cfg, add, all, get, run, tx, seal, open } = require("./core");
const smtp = cfg.smtp && require("nodemailer").createTransport(cfg.smtp);
function queue(uid, subject, text, mins = 1440) {
  add("mail_queue", {
    user_id: uid,
    body: seal({ subject, text }),
    due: Date.now(),
    expires: Date.now() + mins * 60000,
  });
}
function notify(uid, title, message) {
  add("notifications", { user_id: uid, title, message });
  if (get("SELECT mail_enabled FROM users WHERE id=?", uid)?.mail_enabled)
    queue(
      uid,
      "VIC · " + title,
      "An update is available in your workspace.\n" +
        cfg.origin +
        "/dashboard/notifications",
    );
}
let busy = false;
async function flush() {
  if (busy) return;
  busy = true;
  try {
    run("DELETE FROM mail_queue WHERE expires<=?", Date.now());
    for (const r of all(
      "SELECT q.*,u.email,u.is_active FROM mail_queue q JOIN users u ON q.user_id=u.id WHERE due<=? AND attempts<6 ORDER BY q.id LIMIT 25",
      Date.now(),
    )) {
      try {
        if (r.is_active) {
          const msg = { to: r.email, ...open(r.body) };
          if (smtp) await smtp.sendMail({ from: cfg.from, ...msg });
          else if (!cfg.prod)
            fs.appendFileSync(
              path.join(cfg.dir, "test-mail.jsonl"),
              JSON.stringify(msg) + "\n",
              { mode: 0o600 },
            );
        }
        run("DELETE FROM mail_queue WHERE id=?", r.id);
      } catch {
        run(
          "UPDATE mail_queue SET attempts=attempts+1,due=? WHERE id=?",
          Date.now() + 30000 * 2 ** r.attempts,
          r.id,
        );
        console.error("[VIC] Mail delivery failed. Check SMTP.");
      }
    }
  } finally {
    busy = false;
  }
}
function maintenance() {
  const now = Date.now();
  run(
    "DELETE FROM notifications WHERE notif_type='guest_support' AND created_at < datetime('now','-90 days')",
  );
  for (const t of ["tokens", "sessions"])
    run("DELETE FROM " + t + " WHERE expires<=?", now);
  run("DELETE FROM limits WHERE until_at<=?", now);
  const sql = `SELECT s.user_id,m.target_date due,m.title,'milestone-'||m.id tag FROM milestones m JOIN ventures s ON s.id=m.startup_id WHERE is_completed=0
 UNION ALL SELECT r.user_id,substr(e.start_date,1,10),e.title,'event-'||e.id FROM event_registrations r JOIN events e ON r.event_id=e.id WHERE e.status='Upcoming'
 UNION ALL SELECT s.user_id,f.deadline,f.name,'funding-'||f.id FROM ventures s JOIN funding_schemes f ON f.status IN ('Open','Closing Soon','Closing soon') WHERE NOT EXISTS(SELECT 1 FROM funding_applications x WHERE x.startup_id=s.id AND x.scheme_id=f.id) AND NOT EXISTS(SELECT 1 FROM legacy_catalog WHERE source='funding_schemes' AND item=f.id)
 UNION ALL SELECT s.user_id,p.deadline,p.name,'program-'||p.id FROM ventures s JOIN programs p ON p.status='Active' WHERE NOT EXISTS(SELECT 1 FROM program_enrollments x WHERE x.startup_id=s.id AND x.program_id=p.id) AND NOT EXISTS(SELECT 1 FROM legacy_catalog WHERE source='programs' AND item=p.id)`;
  for (const r of all(
    `SELECT * FROM (${sql}) WHERE due BETWEEN date('now') AND date('now','+3 days')`,
  ))
    tx(() => {
      if (
        run(
          "INSERT OR IGNORE INTO reminders VALUES(?,?)",
          r.user_id,
          r.tag + "-" + r.due,
        ).changes
      )
        notify(r.user_id, "Due soon · " + r.due, r.title);
    });
}
module.exports = { queue, notify, flush, maintenance };
