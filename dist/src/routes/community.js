"use strict";
module.exports = ({
  A,
  z,
  roles,
  normal,
  profile,
  opt,
  staff,
  permit,
  found,
  valid,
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
  match,
  notify,
  member,
  rate,
  audit,
}) => {
  list("community/posts", null, () =>
    all(
      "SELECT p.*,m.name,m.role FROM community_posts p JOIN members m ON m.id=p.user_id ORDER BY p.id DESC LIMIT 200",
    ),
  );
  post("community/posts", null, "community", (u, b) => ({
    id: add("community_posts", { user_id: u.id, ...b }),
  }));
  del("community/posts/:id", null, (u, b, n) => {
    permit(by("community_posts", n).user_id === u.id || staff.includes(u.role));
    for (const t of ["post_comments", "post_likes"])
      run("DELETE FROM " + t + " WHERE post_id=?", n);
    run("DELETE FROM community_posts WHERE id=?", n);
  });
  post("community/posts/:id/like", null, {}, (u, b, n) => {
    member(by("community_posts", n).user_id);
    if (
      !run("DELETE FROM post_likes WHERE post_id=? AND user_id=?", n, u.id)
        .changes
    )
      add("post_likes", { user_id: u.id, post_id: n });
    run(
      "UPDATE community_posts SET likes_count=(SELECT count(*) FROM post_likes WHERE post_id=?) WHERE id=?",
      n,
      n,
    );
  });
  list("community/posts/:id/comments", null, (u, b, n) =>
    all(
      "SELECT c.*,m.name FROM post_comments c JOIN members m ON m.id=c.user_id WHERE post_id=? ORDER BY c.id",
      n,
    ),
  );
  post("community/posts/:id/comments", null, "content:area", (u, b, n) => {
    const m = member(by("community_posts", n).user_id);
    add("post_comments", { user_id: u.id, post_id: n, ...b });
    run(
      "UPDATE community_posts SET comments_count=comments_count+1 WHERE id=?",
      n,
    );
    if (m.id !== u.id)
      notify(m.id, "New comment", u.name + " replied to your post.");
  });
  list("community/circles", null, (u) =>
    all(
      "SELECT c.*,x.user_id joined FROM innovation_circles c JOIN members m ON m.id=c.created_by LEFT JOIN circle_memberships x ON x.circle_id=c.id AND x.user_id=? WHERE c.is_private=0 OR x.user_id IS NOT NULL",
      u.id,
    ),
  );
  post("community/circles", null, "circles", (u, b) => {
    const id = add("innovation_circles", {
      ...b,
      created_by: u.id,
      member_count: 1,
    });
    add("circle_memberships", {
      circle_id: id,
      user_id: u.id,
      role: "Organizer",
    });
    return { id };
  });
  post("community/circles/:id/join", null, {}, (u, b, n) => {
    const c = by("innovation_circles", n);
    permit(!c.is_private);
    member(c.created_by);
    valid(
      run(
        "INSERT OR IGNORE INTO circle_memberships(circle_id,user_id) VALUES(?,?)",
        n,
        u.id,
      ).changes,
    );
    run(
      "UPDATE innovation_circles SET member_count=member_count+1 WHERE id=?",
      n,
    );
  });
  list("community/circles/:id/members", null, (u, b, n) => {
    permit(
      get(
        "SELECT 1 FROM circle_memberships WHERE user_id=? AND circle_id=?",
        u.id,
        n,
      ),
    );
    return all(
      "SELECT m.* FROM members m JOIN circle_memberships x ON x.user_id=m.id WHERE x.circle_id=?",
      n,
    );
  });
  list("services", null, (u) =>
    all(
      `SELECT s.*,m.name FROM service_requests s JOIN members m ON m.id=s.user_id ${staff.includes(u.role) ? "" : "WHERE s.user_id=?"} ORDER BY s.id DESC`,
      ...(staff.includes(u.role) ? [] : [u.id]),
    ),
  );
  post("services", null, "services", (u, b) => ({
    id: add("service_requests", {
      ...b,
      user_id: u.id,
      startup_id: get("SELECT id FROM startups WHERE user_id=?", u.id)?.id,
    }),
  }));
  put("services/:id", staff, "service_status", (u, b, n) => {
    const s = by("service_requests", n);
    update("service_requests", b, n);
    notify(s.user_id, "Support · " + b.status, b.resolution_notes);
  });
  list("messages", null, (u) =>
    all(
      "SELECT x.*,a.name from_name,b.name to_name FROM messages x JOIN members a ON a.id=x.sender JOIN members b ON b.id=x.recipient WHERE x.sender=? OR x.recipient=? ORDER BY x.id DESC LIMIT 300",
      u.id,
      u.id,
    ),
  );
  post("messages", null, "messages", (u, b) => {
    permit(u.id !== b.recipient);
    member(b.recipient);
    rate("messages", u.id, 30, 60000);
    notify(b.recipient, "New message", u.name + " sent a private message.");
    return { id: add("messages", { ...b, sender: u.id }) };
  });
  list("auth/notifications", null, (u) =>
    all(
      "SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 200",
      u.id,
    ),
  );
  put("auth/notifications/:id/read", null, {}, (u, b, n) => {
    found(
      run(
        "UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?",
        n,
        u.id,
      ).changes,
    );
  });
  list(
    "admin/users",
    staff,
    (u, q) =>
      match(
        all(
          "SELECT id,name,email,role,verified,approval,is_active,created_at FROM users WHERE approval NOT IN ('demo','deleted') ORDER BY id DESC",
        ),
        q,
      ),
    { q: opt(), role: opt() },
  );
  put(
    "admin/users/:id/status",
    staff,
    {
      action: z.enum(["approved", "rejected", "disabled"]),
      role: z.enum(roles).optional(),
    },
    (u, b, n) => {
      const x = by("users", n),
        role = b.role || x.role;
      permit(
        u.id !== x.id &&
          !["deleted", "demo"].includes(x.approval) &&
          roles.includes(role),
      );
      if (u.role !== A) permit(normal.includes(x.role) && role === x.role);
      if (b.action === "approved")
        valid(x.verified, "The member must verify their email first.");
      else permit(role === x.role);
      require("../middleware/auth").revoke(x.id);
      if (role !== x.role) {
        run("DELETE FROM identities WHERE user_id=?", x.id);
        run("DELETE FROM grants WHERE investor_id=?", x.id);
      }
      update(
        "users",
        { role, approval: b.action, is_active: +(b.action === "approved") },
        x.id,
      );
      profile({ id: x.id, role });
      audit(u.id, "Account " + b.action + " · " + role, x.id);
      if (b.action === "approved")
        notify(
          x.id,
          "Account approved",
          "Your role is " + role.replaceAll("_", " ") + ".",
        );
    },
  );
  list("admin/audit-logs", staff, () =>
    all(
      "SELECT l.id,l.timestamp,l.action,l.entity_id,coalesce(u.name,'Visitor') actor FROM audit_logs l LEFT JOIN users u ON u.id=l.user_id WHERE coalesce(u.approval,'')<>'demo' ORDER BY l.id DESC LIMIT 500",
    ),
  );
  list("admin/settings", staff, () => ({
    registration:
      get("SELECT value FROM settings WHERE key='registration'")?.value ||
      "open",
    failed_mail: get("SELECT count(*) n FROM mail_queue WHERE attempts>=6").n,
    queue: get("SELECT count(*) n FROM mail_queue").n,
  }));
  put("admin/settings", [A], "registration:open,closed", (u, b) => {
    run(
      "INSERT OR REPLACE INTO settings VALUES('registration',?)",
      b.registration,
    );
  });
};
