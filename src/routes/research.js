"use strict";
module.exports = ({
  F,
  B,
  R,
  z,
  opt,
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
  by,
  only,
  match,
  notify,
  member,
  today,
}) => {
  const ip = (u) =>
    u.role === F
      ? { startup_id: mine(u).id }
      : { researcher_id: mine(u, "researchers").id };
  for (const [name, t, path] of [
    ["projects", "projects", "projects"],
    ["ip", "ip_assets", "technologies/ip"],
    ["technologies", "technologies", "technologies"],
  ]) {
    const own = (u) => (name === "projects" ? { user_id: u.id } : ip(u)),
      allowed = name === "ip" ? [R, F] : [R];
    list(
      name === "projects"
        ? path
        : name === "ip"
          ? "technologies/my/ip"
          : "researchers/my/technologies",
      allowed,
      (u) => {
        const filter = own(u);
        return all(
          `SELECT * FROM ${t} WHERE ${Object.keys(filter)[0]}=? ORDER BY id DESC`,
          ...Object.values(filter),
        );
      },
    );
    post(path, allowed, name, (u, b) => ({ id: add(t, { ...b, ...own(u) }) }));
    put(path + "/:id", allowed, name, (u, b, n) => {
      const filter = own(u);
      only(by(t, n), Object.keys(filter)[0], Object.values(filter)[0]);
      update(t, b, n);
    });
  }
  const techs = () =>
    all(
      "SELECT t.*,m.name researcher,r.user_id FROM technologies t JOIN researchers r ON r.id=t.researcher_id JOIN members m ON m.id=r.user_id WHERE m.role='researcher' ORDER BY t.id DESC",
    );
  list(
    "technologies",
    null,
    (u, { trl_min = 1, ...q }) =>
      match(
        techs().filter((t) => t.trl_level >= trl_min),
        q,
      ),
    {
      q: opt(),
      category: opt(),
      trl_min: z.coerce.number().int().min(1).max(9).optional(),
    },
  );
  list("technologies/:id", null, (u, b, n) =>
    found(techs().find((t) => t.id === n)),
  );
  post("technologies/:id/license", [F, B], "transfers", (u, b, n) => {
    const t = found(techs().find((t) => t.id === n));
    valid(t.status === "Available", "Technology unavailable.");
    notify(t.user_id, "Technology transfer request", t.title);
    return {
      id: add("tech_licenses", {
        ...b,
        requester: u.id,
        technology_id: n,
        startup_id: u.role === F ? mine(u).id : null,
      }),
    };
  });
  list("transfers", [F, B, R], (u) =>
    all(
      `SELECT l.*,t.title,m.name requester_name FROM tech_licenses l JOIN technologies t ON l.technology_id=t.id JOIN researchers r ON t.researcher_id=r.id LEFT JOIN startups s ON s.id=l.startup_id JOIN members m ON m.id=coalesce(l.requester,s.user_id) WHERE ${u.role === R ? "r.user_id" : "m.id"}=? ORDER BY l.id DESC`,
      u.id,
    ),
  );
  put("transfers/:id", [R], "decision", (u, b, n) => {
    const l = by("tech_licenses", n);
    only(
      by("technologies", l.technology_id),
      "researcher_id",
      mine(u, "researchers").id,
    );
    valid(l.status === "Negotiating");
    update("tech_licenses", b, n);
    notify(
      l.requester || by("startups", l.startup_id).user_id,
      "Transfer request · " + b.status,
      l.terms,
    );
  });
  const problems = () =>
    all(
      "SELECT p.* FROM problem_statements p JOIN members m ON m.id=p.user_id AND m.role='industry' ORDER BY p.id DESC",
    );
  list("problems", null, (u, q) => match(problems(), q), {
    q: opt(),
    sector: opt(),
    status: opt(),
  });
  list("problems/:id", null, (u, b, n) =>
    found(problems().find((x) => x.id === n)),
  );
  post("problems", [B], "problems", (u, b) => ({
    id: add("problem_statements", { ...b, user_id: u.id }),
  }));
  put("problems/:id", [B], "problems", (u, b, n) => {
    only(by("problem_statements", n), "user_id", u.id);
    update("problem_statements", b, n);
  });
  post("problems/:id/solutions", [F, R], "proposals", (u, b, n) => {
    const r = found(problems().find((x) => x.id === n));
    valid(r.status === "Open" && r.deadline >= today(), "Submissions closed.");
    valid(
      !get(
        "SELECT 1 FROM problem_solutions WHERE user_id=? AND problem_id=?",
        u.id,
        n,
      ),
    );
    notify(r.user_id, "Proposal received", b.title);
    run(
      "UPDATE problem_statements SET solutions_count=solutions_count+1 WHERE id=?",
      r.id,
    );
    return {
      id: add("problem_solutions", {
        ...b,
        ...ip(u),
        user_id: u.id,
        problem_id: n,
      }),
    };
  });
  list("proposals", [B, R, F], (u) =>
    all(
      `SELECT x.*,p.title problem,m.name applicant FROM problem_solutions x JOIN problem_statements p ON p.id=x.problem_id JOIN members m ON m.id=x.user_id WHERE ${u.role === B ? "p" : "x"}.user_id=? ORDER BY x.id DESC`,
      u.id,
    ),
  );
  put("problems/solutions/:id/status", [B], "proposal_status", (u, b, n) => {
    const r = by("problem_solutions", n);
    only(by("problem_statements", r.problem_id), "user_id", u.id);
    update("problem_solutions", b, n);
    notify(r.user_id, "Proposal · " + b.status, r.title);
  });
  list("partnerships", [B, R, F], (u) =>
    all(
      "SELECT p.*,a.name partner,b.name applicant FROM partnerships p JOIN members a ON a.id=p.sender JOIN members b ON b.id=p.recipient WHERE p.sender=? OR p.recipient=? ORDER BY p.id DESC",
      u.id,
      u.id,
    ),
  );
  post("partnerships", [B, R, F], "partnerships", (u, b) => {
    const target = member(b.recipient);
    permit(u.role === B ? [F, R].includes(target.role) : target.role === B);
    notify(target.id, "Partnership proposal", u.name);
    return { id: add("partnerships", { ...b, sender: u.id }) };
  });
  put("partnerships/:id", [B, R, F], "decision", (u, b, n) => {
    const x = only(by("partnerships", n), "recipient", u.id);
    valid(x.status === "Pending");
    update("partnerships", b, n);
    notify(x.sender, "Partnership · " + b.status, u.name);
  });
};
