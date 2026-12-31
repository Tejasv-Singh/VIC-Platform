"use strict";
const router = require("express").Router(),
  { auth } = require("../middleware/auth"),
  core = require("../core");
const {
  z,
  text,
  id,
  link,
  amount,
  day,
  ok,
  parse,
  rate,
  tx,
  permit,
  roles,
  audit,
  check,
  get,
  all,
  found,
  opt,
} = core;
const { fields, choices } = require("../forms");
const types = {
  text: text(400),
  area: text(5000),
  id,
  person: id,
  year: z.int().min(1800).max(new Date().getFullYear()),
  money: amount,
  percent: z.number().min(0).max(100),
  integer: z.int().min(0).max(1e9),
  progress: z.int().min(0).max(100),
  score: z.int().min(0).max(10),
  minutes: z.int().min(15).max(180),
  trl: z.int().min(1).max(9),
  rating: z.int().min(1).max(5),
  date: day,
  "datetime-local": z.iso.datetime({ offset: true }),
  url: link,
  checkbox: z.boolean().transform(Number),
};
const schema = (key) =>
  Object.fromEntries(
    fields(key).map((f) => {
      const v = types[f.type] || z.enum(choices(f.type));
      return [f.name, f.optional ? v.optional() : v];
    }),
  );
router.use(auth);
function endpoint(method, path, allowed, shape, handler) {
  const rule = z.strictObject(
    typeof shape === "string" ? schema(shape) : shape,
  );
  router[method]("/" + path, (req, res) => {
    const u = req.user;
    permit((allowed || roles).includes(u.role));
    const params = Object.fromEntries(
      Object.entries(req.params).map(([k, v]) => [k, parse(id, +v)]),
    );
    const b = parse(rule, method === "get" ? req.query : (req.body ?? {}));
    const work = () => handler(u, b, params.id);
    if (method === "get") return ok(res, work());
    rate("write", u.id, 120, 60000);
    const data = tx(() => {
      const result = work();
      audit(
        u.id,
        method.toUpperCase() + " " + path,
        params.id || result?.id,
        req.ip,
      );
      return result;
    });
    ok(res, data, method === "post" ? 201 : 200);
  });
}
const list = (p, r, fn, shape = {}) => endpoint("get", p, r, shape, fn);
const post = (...a) => endpoint("post", ...a),
  put = (...a) => endpoint("put", ...a);
const del = (p, r, fn) => endpoint("delete", p, r, {}, fn);
const match = (rows, q) =>
  rows.filter((x) =>
    Object.entries(q).every(
      ([k, v]) =>
        !v ||
        String(k === "q" ? Object.values(x).join(" ") : (x[k] ?? ""))
          .toLowerCase()
          .includes(v.toLowerCase()),
    ),
  );
const visible = (t, a) =>
  `NOT EXISTS(SELECT 1 FROM legacy_catalog WHERE source='${t}' AND item=${a}.id)`;
const only = (row, key, value) => found(row && row[key] === value && row);
const published = (n) =>
  found(
    get(
      "SELECT * FROM ventures WHERE id=? AND status IN ('Active','Graduated')",
      n,
    ),
  );
function relevant(a, b) {
  const tokens = (v) =>
    (v || "")
      .toLowerCase()
      .split(/[,/&;|]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 1);
  return tokens(a).some((x) =>
    tokens(b).some((y) => x === y || x.includes(y) || y.includes(x)),
  );
}
for (const name of [
  "startups",
  "network",
  "programs",
  "research",
  "community",
  "dashboard",
])
  require("./" + name)({
    ...core,
    list,
    post,
    put,
    del,
    match,
    only,
    visible,
    relevant,
    published,
    schema,
    notify: require("../mail").notify,
    router,
  });
module.exports = router;
