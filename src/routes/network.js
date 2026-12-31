"use strict";
module.exports = ({
  F,
  M,
  I,
  B,
  R,
  profiles,
  z,
  id,
  opt,
  text,
  amount,
  link,
  check,
  permit,
  found,
  valid,
  get,
  all,
  run,
  add,
  update,
  by,
  mine,
  member,
  only,
  list,
  post,
  put,
  match,
  notify,
  relevant,
  published,
  schema,
}) => {
  for (const [role, t] of Object.entries(profiles)) {
    const view = (u) => {
      const rows = all(
        `SELECT p.*,m.name FROM ${t} p JOIN members m ON p.user_id=m.id WHERE m.role=? ORDER BY p.id DESC`,
        role,
      );
      if (u.role === F) {
        const s = get("SELECT * FROM startups WHERE user_id=?", u.id);
        for (const x of rows)
          x.match =
            relevant(
              s?.sector,
              [x.expertise, x.industry, x.sectors_focus, x.research_areas].join(
                ",",
              ),
            ) || relevant(s?.stage, x.investment_stage);
        rows.sort((a, b) => Number(b.match) - Number(a.match));
      }
      return rows;
    };
    list(
      t,
      null,
      (u, q) => {
        if (q.available) {
          q.is_available = q.available === "true" ? "1" : "0";
          delete q.available;
        }
        if (q.type) {
          q.investor_type = q.type;
          delete q.type;
        }
        return match(view(u), q);
      },
      {
        q: opt(),
        expertise: opt(),
        available: z.enum(["true", "false"]).optional(),
        type: opt(),
      },
    );
    list(t + "/:id", null, (u, b, n) => found(view(u).find((x) => x.id === n)));
    put(t + "/profile", [role], t, (u, b) => {
      if (role === I)
        check(b.max_ticket >= b.min_ticket, 400, "Check the ticket range.");
      update(t, b, u.id, "user_id");
    });
  }
  list("people", null, (u) =>
    all("SELECT * FROM members WHERE id<>? ORDER BY name", u.id),
  );
  function slot(b, ids) {
    const start = Date.parse(b.scheduled_at),
      end = start + b.duration_mins * 60000;
    check(start > Date.now(), 400, "Choose a future time.");
    for (const uid of ids) {
      const rows = all(
        `SELECT scheduled_at,duration_mins FROM meetings WHERE (organizer=? OR guest=?) AND status='Confirmed' UNION ALL SELECT s.scheduled_at,s.duration_mins FROM mentor_sessions s JOIN mentors m ON m.id=s.mentor_id WHERE (s.user_id=? OR m.user_id=?) AND s.status='Confirmed'`,
        uid,
        uid,
        uid,
        uid,
      );
      valid(
        !rows.some(
          (x) =>
            Date.parse(x.scheduled_at) < end &&
            Date.parse(x.scheduled_at) + x.duration_mins * 60000 > start,
        ),
        "This slot overlaps another meeting.",
      );
    }
  }
  post("mentors/:id/book", [F], "sessions", (u, b, n) => {
    const s = mine(u),
      m = by("mentors", n);
    member(m.user_id, M);
    valid(m.is_available, "Mentor is unavailable.");
    slot(b, [u.id, m.user_id]);
    notify(m.user_id, "Mentoring request", s.name + " · " + b.agenda);
    return {
      id: add("mentor_sessions", {
        ...b,
        user_id: u.id,
        startup_id: s.id,
        mentor_id: n,
      }),
    };
  });
  list("mentors/my/sessions", [M, F], (u) => {
    const rows = all(
      `SELECT x.*,m.user_id host,n.name mentor_name,s.name startup_name FROM mentor_sessions x JOIN mentors m ON m.id=x.mentor_id JOIN members n ON n.id=m.user_id JOIN ventures s ON s.id=x.startup_id WHERE ${u.role === M ? "m.user_id" : "x.user_id"}=? ORDER BY x.scheduled_at DESC`,
      u.id,
    );
    if (u.role === F) for (const x of rows) delete x.notes;
    return rows;
  });
  put(
    "mentors/sessions/:id/status",
    [M, F],
    {
      status: z.enum(["Confirmed", "Declined", "Completed", "Cancelled"]),
      notes: opt(2500),
      meeting_link: link.optional(),
    },
    (u, b, n) => {
      const s = by("mentor_sessions", n),
        host = by("mentors", s.mentor_id).user_id;
      permit(
        u.role === M
          ? host === u.id
          : s.user_id === u.id &&
              b.status === "Cancelled" &&
              Object.keys(b).length === 1,
      );
      valid(
        {
          Pending: ["Confirmed", "Declined", "Cancelled"],
          Confirmed: ["Completed", "Cancelled"],
        }[s.status]?.includes(b.status),
        "Session already updated.",
      );
      if (b.status === "Confirmed") slot(s, [host, s.user_id]);
      update("mentor_sessions", b, n);
      if (b.status === "Completed")
        run(
          "UPDATE mentors SET total_sessions=total_sessions+1 WHERE id=?",
          s.mentor_id,
        );
      notify(
        u.id === host ? s.user_id : host,
        "Mentoring · " + b.status,
        s.agenda,
      );
    },
  );
  put("mentors/sessions/:id/feedback", [F], "feedback", (u, b, n) => {
    const s = only(by("mentor_sessions", n), "user_id", u.id);
    valid(
      s.status === "Completed" && !s.feedback_rating,
      "Feedback unavailable.",
    );
    update("mentor_sessions", b, n);
    run(
      "UPDATE mentors SET rating=(SELECT round(avg(feedback_rating),1) FROM mentor_sessions WHERE mentor_id=?) WHERE id=?",
      s.mentor_id,
      s.mentor_id,
    );
  });
  post("meetings", null, "meetings", (u, b) => {
    permit(u.id !== b.guest);
    member(b.guest);
    slot(b, [u.id, b.guest]);
    notify(b.guest, "Meeting request", u.name + " · " + b.agenda);
    return { id: add("meetings", { ...b, organizer: u.id }) };
  });
  list("meetings", null, (u) =>
    all(
      "SELECT x.*,a.name sender,b.name recipient FROM meetings x JOIN members a ON x.organizer=a.id JOIN members b ON x.guest=b.id WHERE x.organizer=? OR x.guest=? ORDER BY x.scheduled_at DESC",
      u.id,
      u.id,
    ),
  );
  put(
    "meetings/:id",
    null,
    "status:Confirmed,Declined,Cancelled",
    (u, b, n) => {
      const m = by("meetings", n);
      permit(
        m.guest === u.id || (m.organizer === u.id && b.status === "Cancelled"),
      );
      valid(
        m.status === "Pending" ||
          (m.status === "Confirmed" && b.status === "Cancelled"),
        "Meeting already updated.",
      );
      if (b.status === "Confirmed") slot(m, [m.organizer, m.guest]);
      update("meetings", b, n);
      notify(
        m.guest === u.id ? m.organizer : m.guest,
        "Meeting · " + b.status,
        m.agenda,
      );
    },
  );
  put("investors/saved/:id", [I], { saved: z.boolean() }, (u, b, n) => {
    const inv = mine(u, "investors");
    if (b.saved) {
      published(n);
      run("INSERT OR IGNORE INTO saved VALUES(?,?)", inv.id, n);
    } else
      run("DELETE FROM saved WHERE investor_id=? AND startup_id=?", inv.id, n);
  });
  post("investors/:id/connect", [F, I], "message:area", (u, b, n) => {
    const s = u.role === F ? mine(u) : published(n),
      inv = u.role === I ? mine(u, "investors") : by("investors", n);
    member(inv.user_id, I);
    valid(
      !get(
        "SELECT 1 FROM investor_connections WHERE startup_id=? AND investor_id=? AND status<>'Declined'",
        s.id,
        inv.id,
      ),
      "An introduction already exists.",
    );
    notify(
      u.role === I ? s.user_id : inv.user_id,
      "Investment interest",
      b.message,
    );
    return {
      id: add("investor_connections", {
        startup_id: s.id,
        investor_id: inv.id,
        initiated_by: u.id,
        ...b,
      }),
    };
  });
  list("investors/my/interests", [F, I], (u) =>
    all(
      `SELECT c.*,s.name startup_name,s.user_id founder,m.name investor_name,i.user_id investor FROM investor_connections c JOIN investors i ON i.id=c.investor_id JOIN members m ON m.id=i.user_id JOIN ventures s ON s.id=c.startup_id WHERE ${u.role === F ? "s" : "i"}.user_id=? ORDER BY c.id DESC`,
      u.id,
    ),
  );
  put("investors/interests/:id", [F, I], "decision", (u, b, n) => {
    const c = by("investor_connections", n),
      s = by("startups", c.startup_id),
      i = by("investors", c.investor_id),
      from = c.initiated_by || s.user_id;
    permit(u.id === (from === i.user_id ? s.user_id : i.user_id));
    valid(c.status === "Pending");
    update("investor_connections", b, n);
    notify(from, "Investment interest · " + b.status, s.name);
  });
  list("investors/my/deals", [I], (u) =>
    all(
      "SELECT d.*,s.name startup_name FROM investor_deals d JOIN startups s ON s.id=d.startup_id WHERE d.investor_id=? ORDER BY d.id DESC",
      mine(u, "investors").id,
    ),
  );
  post("investors/deals", [I], "deals", (u, b) => {
    published(b.startup_id);
    const investor_id = mine(u, "investors").id;
    valid(
      !get(
        "SELECT 1 FROM investor_deals WHERE investor_id=? AND startup_id=?",
        investor_id,
        b.startup_id,
      ),
    );
    return { id: add("investor_deals", { ...b, investor_id }) };
  });
  put("investors/deals/:id", [I], "dealUpdate", (u, b, n) => {
    only(by("investor_deals", n), "investor_id", mine(u, "investors").id);
    if (b.stage === "Invested")
      check(b.final_amount > 0, 400, "Enter the invested amount.");
    update(
      "investor_deals",
      {
        ...b,
        closed_at: ["Invested", "Passed"].includes(b.stage)
          ? new Date().toISOString()
          : null,
      },
      n,
    );
  });
};
