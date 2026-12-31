"use strict";
module.exports = ({
  F,
  M,
  I,
  R,
  B,
  E,
  staff,
  all,
  get,
  list,
  mine,
  profiles,
}) => {
  const n = (query, ...args) =>
    get("SELECT count(*) n FROM " + query, ...args).n;
  function dashboard(u) {
    const staffView = staff.includes(u.role),
      profile = profiles[u.role] ? mine(u, profiles[u.role]) : null;
    const startup =
      u.role === F
        ? get(
            "SELECT * FROM startups WHERE user_id=? ORDER BY id DESC LIMIT 1",
            u.id,
          )
        : null;
    const tasks = [],
      metrics = [];
    const metric = (label, value, to) => metrics.push({ label, value, to });
    if (u.role === F) {
      const id = startup?.id ?? -1;
      const items = [
        ["Register your startup", !!startup, "startup"],
        ["Add a description", !!startup?.description, "startup"],
        ["Build your team", n("team WHERE startup_id=?", id) > 0, "team"],
        [
          "Set a milestone",
          n("milestones WHERE startup_id=?", id) > 0,
          "milestones",
        ],
        [
          "Upload your pitch deck",
          !!get(
            "SELECT d.id FROM data_room_docs d JOIN data_rooms r ON r.id=d.data_room_id WHERE r.startup_id=? AND d.payload IS NOT NULL AND d.category='Pitch deck'",
            id,
          ),
          "dataroom",
        ],
      ];
      items.forEach(([title, done, to]) =>
        tasks.push({ title, done, to: startup ? to : "startup" }),
      );
      metric(
        "Profile complete",
        tasks.filter((x) => x.done).length * 20 + "%",
        "startup",
      );
      metric(
        "Milestones",
        n("milestones WHERE startup_id=? AND is_completed=1", id) +
          " / " +
          n("milestones WHERE startup_id=?", id),
        "milestones",
      );
      metric(
        "Applications",
        n("funding_applications WHERE startup_id=?", id) +
          n("program_enrollments WHERE startup_id=?", id),
        "applications",
      );
      metric(
        "Mentor sessions",
        n("mentor_sessions WHERE user_id=?", u.id),
        "sessions",
      );
    } else if (staffView) {
      metric("Active members", n("members"), "members");
      metric("Startups", n("ventures"), "startups");
      metric(
        "Pending members",
        n("users WHERE verified=1 AND approval='pending'"),
        "members",
      );
      metric(
        "Open reviews",
        n("assignments WHERE status IN ('Assigned','Cleared')"),
        "assignments",
      );
    } else if (u.role === M) {
      for (const status of ["Pending", "Confirmed", "Completed"])
        metric(
          status,
          n(
            "mentor_sessions WHERE mentor_id=? AND status=?",
            profile.id,
            status,
          ),
          "sessions",
        );
      metric(
        "Startups mentored",
        get(
          "SELECT count(DISTINCT startup_id) n FROM mentor_sessions WHERE mentor_id=? AND status='Completed'",
          profile.id,
        ).n,
        "sessions",
      );
    } else if (u.role === I) {
      metric(
        "Saved startups",
        n("saved WHERE investor_id=?", profile.id),
        "startups",
      );
      metric(
        "Introductions",
        n("investor_connections WHERE investor_id=?", profile.id),
        "interests",
      );
      metric(
        "Open deals",
        n(
          "investor_deals WHERE investor_id=? AND stage NOT IN ('Invested','Passed')",
          profile.id,
        ),
        "deals",
      );
      metric(
        "Investments",
        n(
          "investor_deals WHERE investor_id=? AND stage='Invested'",
          profile.id,
        ),
        "deals",
      );
    } else if (u.role === R) {
      metric("Projects", n("projects WHERE user_id=?", u.id), "projects");
      metric(
        "Technologies",
        n("technologies WHERE researcher_id=?", profile.id),
        "technologies",
      );
      metric(
        "IP records",
        n("ip_assets WHERE researcher_id=?", profile.id),
        "ip",
      );
      metric(
        "Transfer requests",
        n(
          "tech_licenses l JOIN technologies t ON t.id=l.technology_id WHERE t.researcher_id=?",
          profile.id,
        ),
        "transfers",
      );
    } else if (u.role === B) {
      metric(
        "Challenges",
        n("problem_statements WHERE user_id=?", u.id),
        "problems",
      );
      metric(
        "Proposals",
        n(
          "problem_solutions x JOIN problem_statements p ON p.id=x.problem_id WHERE p.user_id=?",
          u.id,
        ),
        "proposals",
      );
      metric(
        "Partnerships",
        n("partnerships WHERE sender=? OR recipient=?", u.id, u.id),
        "partnerships",
      );
      metric(
        "Transfers",
        n("tech_licenses WHERE requester=?", u.id),
        "transfers",
      );
    } else if (u.role === E)
      for (const status of ["Assigned", "Cleared", "Recused", "Submitted"])
        metric(
          status,
          n("assignments WHERE evaluator_id=? AND status=?", u.id, status),
          "assignments",
        );
    const series = all(
      `SELECT date(l.timestamp) day,count(*) total FROM audit_logs l JOIN members m ON m.id=l.user_id WHERE l.timestamp>=date('now','-29 days') ${staffView ? "" : "AND l.user_id=?"} GROUP BY day ORDER BY day`,
      ...(staffView ? [] : [u.id]),
    );
    const notifications = all(
      "SELECT id,title,message,created_at FROM notifications WHERE user_id=? AND is_read=0 ORDER BY id DESC LIMIT 4",
      u.id,
    );
    const recent = all(
      `SELECT l.action,l.timestamp,m.name FROM audit_logs l JOIN members m ON m.id=l.user_id WHERE 1=1 ${staffView ? "" : "AND l.user_id=?"} ORDER BY l.id DESC LIMIT 6`,
      ...(staffView ? [] : [u.id]),
    );
    const breakdown = staffView
      ? all(
          "SELECT sector label,count(*) value FROM ventures GROUP BY sector ORDER BY value DESC",
        )
      : u.role === I
        ? all(
            "SELECT stage label,count(*) value,sum(CASE WHEN stage='Invested' THEN final_amount ELSE proposed_amount END) amount FROM investor_deals WHERE investor_id=? GROUP BY stage",
            profile.id,
          )
        : [];
    return {
      metrics,
      series,
      profile,
      startup,
      tasks,
      notifications,
      recent,
      breakdown,
    };
  }
  list("dashboard", null, dashboard);
  list("admin/stats", staff, dashboard);
};
