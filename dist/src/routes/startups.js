"use strict";
module.exports = ({
  F,
  M,
  I,
  B,
  R,
  A,
  staff,
  z,
  id,
  opt,
  check,
  permit,
  found,
  valid,
  parse,
  rate,
  get,
  all,
  run,
  tx,
  add,
  update,
  by,
  mine,
  member,
  only,
  list,
  post,
  put,
  del,
  match,
  notify,
  today,
  relevant,
  router,
  ok,
  sha,
  audit,
  schema,
}) => {
  const allowed = [F, M, I, B, R, ...staff];
  function view(u) {
    if (staff.includes(u.role))
      return all(
        "SELECT s.* FROM startups s JOIN users a ON a.id=s.user_id WHERE a.approval NOT IN ('demo','deleted') ORDER BY s.id DESC",
      );
    if (u.role === F)
      return all("SELECT * FROM startups WHERE user_id=?", u.id);
    const rows = all(
      "SELECT id,user_id,name,sector,stage,tagline,description,website,team_size,founder_name,status FROM ventures WHERE status IN ('Active','Graduated') ORDER BY id DESC",
    );
    if (u.role === I) {
      const inv = mine(u, "investors"),
        saved = new Set(
          all("SELECT startup_id FROM saved WHERE investor_id=?", inv.id).map(
            (x) => x.startup_id,
          ),
        );
      for (const s of rows) {
        s.saved = saved.has(s.id);
        s.match =
          Number(relevant(s.sector, inv.sectors_focus)) +
          Number(relevant(s.stage, inv.investment_stage));
      }
      rows.sort((a, b) => b.match - a.match);
    }
    return rows;
  }
  list("startups", allowed, (u, q) => match(view(u), q), {
    q: opt(),
    status: opt(),
    stage: opt(),
    sector: opt(),
  });
  list("startups/:id", allowed, (u, b, n) =>
    found(view(u).find((x) => x.id === n)),
  );
  const own = (u, n) => only(by("startups", n), "user_id", u.id);
  post("startups", [F], "startup", (u, b) => {
    valid(
      !get("SELECT 1 FROM startups WHERE user_id=?", u.id),
      "You already registered a startup.",
    );
    const id = add("startups", { ...b, user_id: u.id });
    add("data_rooms", { startup_id: id });
    return by("startups", id);
  });
  put(
    "startups/:id",
    [F, A],
    z.object(schema("startup")).partial().shape,
    (u, b, n) => {
      const prior = u.role === A ? by("startups", n) : own(u, n);
      check(Object.keys(b).length);
      if (
        u.role === F &&
        ["name", "description", "tagline", "website", "stage", "sector"].some(
          (k) => k in b && prior[k] !== b[k],
        )
      )
        b.status = "Pending";
      update("startups", b, n);
      return by("startups", n);
    },
  );
  put("startups/:id/status", staff, "startup_status", (u, b, n) => {
    const s = by("startups", n);
    permit(
      s.user_id !== u.id &&
        get(
          "SELECT 1 FROM users WHERE id=? AND approval NOT IN ('demo','deleted')",
          s.user_id,
        ),
    );
    update("startups", { status: b.status }, n);
    notify(
      s.user_id,
      "Startup review",
      s.name + " · " + b.status + " " + (b.notes || ""),
    );
  });
  list("team", [F], (u) =>
    all("SELECT * FROM team WHERE startup_id=?", mine(u).id),
  );
  post("team", [F], "team", (u, b) => ({
    id: add("team", { startup_id: mine(u).id, ...b }),
  }));
  del("team/:id", [F], (u, b, n) => {
    found(
      run("DELETE FROM team WHERE id=? AND startup_id=?", n, mine(u).id)
        .changes,
    );
  });
  list("startups/:id/milestones", [F, ...staff], (u, b, n) => {
    if (u.role === F) own(u, n);
    return all(
      "SELECT * FROM milestones WHERE startup_id=? ORDER BY target_date",
      n,
    );
  });
  const state = (n) => ({
    progress: n,
    is_completed: +(n === 100),
    completed_at: n === 100 ? today() : null,
  });
  post("startups/:id/milestones", [F], "milestones", (u, b, n) => {
    own(u, n);
    return {
      id: add("milestones", { startup_id: n, ...b, ...state(b.progress) }),
    };
  });
  put("startups/milestones/:id", [F], "progress:progress", (u, b, n) => {
    own(u, by("milestones", n).startup_id);
    update("milestones", state(b.progress), n);
  });
  const docs =
    "SELECT d.id,d.title,d.category,d.file_size,d.file_name,d.uploaded_at,d.view_count,d.checksum,s.name startup_name FROM data_room_docs d JOIN data_rooms r ON r.id=d.data_room_id JOIN ventures s ON s.id=r.startup_id WHERE r.is_active=1";
  const ownDoc = (u, n) =>
    found(get(docs + " AND d.id=? AND s.user_id=?", n, u.id));
  const shared =
    docs +
    " AND EXISTS(SELECT 1 FROM grants a WHERE a.doc_id=d.id AND a.investor_id=?)";
  list("dataroom/:id", [F], (u, b, n) => {
    own(u, n);
    const documents = all(docs + " AND s.id=? ORDER BY d.id DESC", n);
    for (const d of documents)
      d.grants = all(
        "SELECT m.id,m.name FROM grants a JOIN members m ON m.id=a.investor_id WHERE a.doc_id=?",
        d.id,
      );
    return { documents };
  });
  list("documents", [I], (u) => all(shared, u.id));
  router.post(
    "/dataroom/:id/documents",
    (req, res, next) => {
      permit(req.user.role === F);
      rate("upload", req.user.id, 30, 3600000);
      next();
    },
    require("express").raw({
      type: "application/pdf",
      limit: "8mb",
      inflate: false,
    }),
    (req, res) => {
      const u = req.user,
        s = own(u, parse(id, +req.params.id));
      const b = parse(
          z.strictObject(
            schema("title category:Pitch-deck,Financial,Legal,Team,Other"),
          ),
          req.query,
        ),
        buf = req.body;
      check(
        Buffer.isBuffer(buf) &&
          buf.length > 50 &&
          /^%PDF-[12]\.\d/.test(buf.subarray(0, 10).toString("latin1")) &&
          buf.subarray(-1024).includes("%%EOF") &&
          !/\/(JavaScript|JS|Launch|EmbeddedFile|OpenAction)\b/i.test(
            buf.toString("latin1"),
          ),
        400,
        "Use a static PDF up to 8 MiB.",
      );
      const doc = tx(() => {
        const room =
          get(
            "SELECT id FROM data_rooms WHERE startup_id=? AND is_active=1",
            s.id,
          )?.id || add("data_rooms", { startup_id: s.id });
        const n = add("data_room_docs", {
          ...b,
          data_room_id: room,
          uploaded_by: u.id,
          file_name: "document.pdf",
          file_size: Math.ceil(buf.length / 1024) + " KiB",
          payload: buf,
          checksum: sha(buf),
        });
        audit(u.id, "Uploaded document", n);
        return n;
      });
      ok(res, { id: doc }, 201);
    },
  );
  router.get("/documents/:id/download", (req, res) => {
    const n = parse(id, +req.params.id),
      u = req.user;
    if (u.role === F) ownDoc(u, n);
    else {
      permit(u.role === I);
      found(get(shared + " AND d.id=?", u.id, n));
    }
    const file = found(
      get(
        "SELECT payload,checksum FROM data_room_docs WHERE id=? AND payload IS NOT NULL",
        n,
      ),
    );
    check(sha(file.payload) === file.checksum, 503, "Integrity check failed.");
    run("UPDATE data_room_docs SET view_count=view_count+1 WHERE id=?", n);
    audit(u.id, "Downloaded document", n);
    res
      .set({
        "Content-Disposition": 'attachment; filename="VIC-' + n + '.pdf"',
        "Content-Type": "application/octet-stream",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      })
      .send(Buffer.from(file.payload));
  });
  put(
    "documents/:id/access",
    [F],
    { investor_id: id, grant: z.boolean() },
    (u, b, n) => {
      const d = ownDoc(u, n);
      valid(d.checksum, "Upload a PDF first.");
      if (b.grant) {
        member(b.investor_id, I);
        run("INSERT OR IGNORE INTO grants VALUES(?,?)", n, b.investor_id);
        notify(b.investor_id, "New document shared", d.title);
      } else
        run(
          "DELETE FROM grants WHERE doc_id=? AND investor_id=?",
          n,
          b.investor_id,
        );
    },
  );
  del("dataroom/documents/:id", [F], (u, b, n) => {
    ownDoc(u, n);
    run("DELETE FROM data_room_docs WHERE id=?", n);
  });
};
