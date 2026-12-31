"use strict";
module.exports = ({
  F,
  E,
  z,
  id,
  opt,
  text,
  amount,
  staff,
  today,
  check,
  permit,
  found,
  valid,
  mine,
  get,
  all,
  run,
  add,
  update,
  list,
  post,
  put,
  del,
  by,
  only,
  match,
  notify,
  member,
  relevant,
  visible,
  link,
  schema,
}) => {
  const item = (table, n) =>
    found(
      get(
        `SELECT * FROM ${table} x WHERE x.id=? AND ${visible(table, "x")}`,
        n,
      ),
    );
  for (const key of require("../forms").catalog) {
    const path = key === "funding" ? "funding/schemes" : key,
      t = key === "funding" ? "funding_schemes" : key;
    list(
      path,
      null,
      (u, q) => {
        const where = [visible(t, "x")];
        if (t === "courses") where.push("is_published=1");
        if (t === "articles" && !staff.includes(u.role))
          where.push("published=1");
        const rows = all(
          `SELECT x.* FROM ${t} x WHERE ${where.join(" AND ")} ORDER BY id DESC`,
        );
        if (t === "courses" || t === "events") {
          const event = t === "events",
            table = event ? "event_registrations" : "enrollments",
            fk = event ? "event_id" : "course_id";
          const own = new Map(
            all(`SELECT * FROM ${table} WHERE user_id=?`, u.id).map((x) => [
              x[fk],
              x,
            ]),
          );
          for (const r of rows) {
            r.joined = own.has(r.id);
            if (!event) {
              r.progress = own.get(r.id)?.progress || 0;
              if (!r.joined && !staff.includes(u.role)) delete r.lesson;
            }
          }
        }
        if (key === "funding" && u.role === F) {
          const s = get("SELECT * FROM startups WHERE user_id=?", u.id);
          for (const r of rows)
            r.match =
              relevant(s?.sector, r.sector) ||
              relevant(s?.stage, r.eligibility);
          rows.sort((a, b) => Number(b.match) - Number(a.match));
        }
        return match(rows, q);
      },
      { q: opt(), category: opt(), status: opt() },
    );
    function save(u, b, n) {
      if (key === "funding")
        check(b.min_amount <= b.max_amount, 400, "Check the funding range.");
      if (b.end_date)
        check(
          Date.parse(b.end_date) > Date.parse(b.start_date),
          400,
          "End must follow start.",
        );
      if (t === "programs")
        check(
          b.deadline <= b.start_date,
          400,
          "Deadline must be on or before the start date.",
        );
      if (t === "resources") b.uploaded_by = u.id;
      if (n) {
        item(t, n);
        update(t, b, n);
        return { id: n };
      }
      return { id: add(t, b) };
    }
    post(path, staff, key, save);
    put(path + "/:id", staff, key, save);
  }
  post("events/:id/register", null, {}, (u, b, n) => {
    const e = item("events", n);
    valid(
      e.status === "Upcoming" &&
        Date.parse(e.start_date) > Date.now() &&
        e.registered_count < e.capacity,
      "Event closed or full.",
    );
    valid(
      !get(
        "SELECT 1 FROM event_registrations WHERE user_id=? AND event_id=?",
        u.id,
        n,
      ),
    );
    add("event_registrations", { event_id: n, user_id: u.id });
    run("UPDATE events SET registered_count=registered_count+1 WHERE id=?", n);
    notify(u.id, "Event registration", e.title + " · " + e.start_date);
  });
  del("events/:id/register", null, (u, b, n) => {
    found(
      run(
        "DELETE FROM event_registrations WHERE user_id=? AND event_id=?",
        u.id,
        n,
      ).changes,
    );
    run(
      "UPDATE events SET registered_count=max(0,registered_count-1) WHERE id=?",
      n,
    );
  });
  post("courses/:id/enroll", null, {}, (u, b, n) => {
    permit(item("courses", n).is_published);
    valid(
      !get(
        "SELECT 1 FROM enrollments WHERE course_id=? AND user_id=?",
        n,
        u.id,
      ),
    );
    add("enrollments", { user_id: u.id, course_id: n });
    run("UPDATE courses SET enrolled_count=enrolled_count+1 WHERE id=?", n);
  });
  put("courses/:id/progress", null, "progress:progress", (u, b, n) => {
    found(
      run(
        "UPDATE enrollments SET progress=?,completed_at=? WHERE user_id=? AND course_id=?",
        b.progress,
        b.progress === 100 ? today() : null,
        u.id,
        n,
      ).changes,
    );
  });
  list("courses/my/enrollments", null, (u) =>
    all("SELECT * FROM enrollments WHERE user_id=?", u.id),
  );
  post("resources/:id/download", null, {}, (u, b, n) => {
    const r = item("resources", n);
    valid(link.safeParse(r.file_url).success, "No valid HTTPS link attached.");
    run("UPDATE resources SET download_count=download_count+1 WHERE id=?", n);
    return { url: r.file_url };
  });
  const models = {
    funding: {
      table: "funding_applications",
      parent: "funding_schemes",
      key: "scheme_id",
      status: "app_status",
      date: "applied_at",
    },
    program: {
      table: "program_enrollments",
      parent: "programs",
      key: "program_id",
      status: "status",
      date: "enrolled_at",
    },
  };
  function apply(u, kind, ref, b) {
    const s = mine(u),
      { table, parent, key } = models[kind],
      r = item(parent, ref);
    valid(
      ["Open", "Closing Soon", "Closing soon", "Active"].includes(r.status) &&
        (!r.deadline || r.deadline >= today()) &&
        (!r.end_date || r.end_date >= today()),
      "Application window closed.",
    );
    valid(
      !get(
        `SELECT id FROM ${table} WHERE startup_id=? AND ${key}=?`,
        s.id,
        r.id,
      ),
      "Already applied.",
    );
    if (kind === "funding")
      check(
        b.amount_applied >= r.min_amount && b.amount_applied <= r.max_amount,
        400,
        "Choose an amount in the published range.",
      );
    else
      Object.assign(b, {
        status: "Submitted",
        cohort_number: r.current_cohort,
      });
    const n = add(table, { ...b, startup_id: s.id, [key]: r.id });
    notify(u.id, "Application submitted", r.name);
    return { id: n };
  }
  post(
    "funding/apply",
    [F],
    "scheme_id:id amount_applied:money pitch:area",
    (u, b) => apply(u, "funding", b.scheme_id, b),
  );
  post("programs/:id/apply", [F], "pitch:area", (u, b, n) =>
    apply(u, "program", n, b),
  );
  function apps(u, kind) {
    const { table, parent, key, status, date } = models[kind];
    return all(
      `SELECT a.*,a.${status} status,a.${date} submitted,p.name title,s.name startup_name,'${kind}' kind FROM ${table} a JOIN ${parent} p ON p.id=a.${key} JOIN ventures s ON a.startup_id=s.id WHERE ${visible(parent, "p")} ${u.role === F ? "AND s.user_id=?" : ""} ORDER BY a.id DESC`,
      ...(u.role === F ? [u.id] : []),
    );
  }
  list("applications", [F, ...staff], (u) =>
    [...apps(u, "funding"), ...apps(u, "program")].sort((a, b) =>
      b.submitted.localeCompare(a.submitted),
    ),
  );
  list("funding/my/applications", [F], (u) => apps(u, "funding"));
  for (const [kind, { table, parent, key, status }] of Object.entries(models)) {
    const fund = kind === "funding";
    put(
      fund ? "funding/applications/:id" : "programs/enrollments/:id",
      staff,
      fund ? "fund_status" : "program_status",
      (u, b, n) => {
        const a = by(table, n),
          r = item(parent, a[key]),
          s = by("startups", a.startup_id);
        permit(s.user_id !== u.id);
        if (fund && b.status === "Approved")
          check(
            b.amount_approved > 0 && b.amount_approved <= a.amount_applied,
            400,
            "Enter an award within the requested amount.",
          );
        if (!fund && b.status === "Enrolled")
          valid(
            get(
              "SELECT count(*) n FROM program_enrollments WHERE program_id=? AND status='Enrolled' AND id<>?",
              r.id,
              a.id,
            ).n < r.cohort_size,
            "Cohort full.",
          );
        const changes = { [status]: b.status };
        if (fund)
          Object.assign(changes, {
            amount_approved: b.status === "Approved" ? b.amount_approved : null,
            notes: b.notes || null,
          });
        update(table, changes, n);
        notify(
          s.user_id,
          "Application · " + b.status,
          r.name + " " + (b.notes || ""),
        );
      },
    );
  }
  post(
    "assignments",
    staff,
    {
      kind: z.enum(["program", "funding", "startup"]),
      application_id: id,
      evaluator_id: id,
    },
    (u, b) => {
      member(b.evaluator_id, E);
      const startup_id =
        b.kind === "startup"
          ? b.application_id
          : by(models[b.kind].table, b.application_id).startup_id;
      found(
        get(
          "SELECT 1 FROM ventures WHERE id=? AND user_id<>?",
          startup_id,
          b.evaluator_id,
        ),
      );
      valid(
        !get(
          "SELECT id FROM assignments WHERE kind=? AND application_id=? AND evaluator_id=?",
          b.kind,
          b.application_id,
          b.evaluator_id,
        ),
      );
      notify(
        b.evaluator_id,
        "Evaluation assigned",
        "Please file a conflict declaration.",
      );
      return { id: add("assignments", { ...b, startup_id }) };
    },
  );
  list("assignments", [E, ...staff], (u) => {
    const rows = all(
      `SELECT a.*,s.name startup_name,s.sector,s.stage,s.description,m.name evaluator FROM assignments a JOIN ventures s ON s.id=a.startup_id JOIN members m ON m.id=a.evaluator_id ${u.role === E ? "WHERE a.evaluator_id=?" : ""} ORDER BY a.id DESC`,
      ...(u.role === E ? [u.id] : []),
    );
    for (const a of rows) {
      const show = u.role !== E || ["Cleared", "Submitted"].includes(a.status);
      if (a.kind !== "startup") {
        const { table, parent, key } = models[a.kind],
          app = by(table, a.application_id);
        a.title = by(parent, app[key]).name;
        if (show) {
          a.pitch = app.pitch;
          a.amount_applied = app.amount_applied;
        }
      }
      if (!show) delete a.description;
    }
    return rows;
  });
  put(
    "assignments/:id/conflict",
    [E],
    { conflict: z.boolean(), reason: opt(900) },
    (u, b, n) => {
      const a = only(by("assignments", n), "evaluator_id", u.id);
      valid(a.status === "Assigned", "Declaration already filed.");
      if (b.conflict) check(b.reason, 400, "Describe the conflict.");
      update(
        "assignments",
        {
          status: b.conflict ? "Recused" : "Cleared",
          conflict: b.conflict ? b.reason : "None declared",
        },
        n,
      );
      if (b.conflict)
        for (const m of all(
          "SELECT id FROM members WHERE role IN ('admin','institutional_head')",
        ))
          notify(m.id, "Evaluator recusal", "Reassign review " + n);
    },
  );
  const weights = {
    innovation_score: 20,
    market_score: 15,
    team_score: 20,
    technology_score: 15,
    revenue_score: 15,
    scalability_score: 15,
  };
  post(
    "assessments",
    [E],
    { assignment_id: id, ...schema("assessment") },
    (u, b) => {
      const a = only(by("assignments", b.assignment_id), "evaluator_id", u.id);
      valid(a.status === "Cleared", "Clear conflicts before scoring.");
      const score =
        Object.keys(weights).reduce((sum, k) => sum + weights[k] * b[k], 0) /
        10;
      const n = add("assessments", {
        ...b,
        evaluator_id: u.id,
        startup_id: a.startup_id,
        overall_score: score,
        incubation_score: null,
        readiness_score: null,
        funding_score: null,
      });
      update("assignments", { status: "Submitted" }, a.id);
      notify(
        by("startups", a.startup_id).user_id,
        "Evaluation complete",
        b.recommendation,
      );
      return { id: n };
    },
  );
  const scores = (u) =>
    all(
      `SELECT a.*,s.name startup_name,x.kind FROM assessments a JOIN ventures s ON s.id=a.startup_id LEFT JOIN assignments x ON x.id=a.assignment_id ${u.role === E ? "WHERE a.evaluator_id=?" : u.role === F ? "WHERE s.user_id=?" : ""} ORDER BY a.id DESC`,
      ...(staff.includes(u.role) ? [] : [u.id]),
    );
  list("assessments", [F, E, ...staff], scores);
  list("assessments/startup/:id", [F, E, ...staff], (u, b, n) =>
    scores(u).filter((s) => s.startup_id === n),
  );
};
