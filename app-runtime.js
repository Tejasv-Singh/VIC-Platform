"use strict";
const express = require("express"),
  helmet = require("helmet"),
  path = require("node:path"),
  fs = require("node:fs");
const cfg = require("./src/config"),
  { ready, db } = require("./src/db/database");
const { all, check, ok } = require("./src/core"),
  mail = require("./src/mail");
const app = express();
app.disable("x-powered-by");
app.set("trust proxy", cfg.proxy);
app.use(
  helmet({
    strictTransportSecurity: cfg.prod ? { maxAge: 31536000 } : false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        fontSrc: ["'self'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        formAction: ["'self'"],
        upgradeInsecureRequests: cfg.prod ? [] : null,
      },
    },
    referrerPolicy: { policy: "no-referrer" },
  }),
);
app.use((req, res, next) => {
  res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  const source = req.get("Origin");
  check(!source || source === cfg.origin, 403, "Origin denied.");
  if (source) {
    res.set("Access-Control-Allow-Origin", source);
    res.vary("Origin");
  }
  if (!["GET", "HEAD"].includes(req.method)) {
    check(
      req.get("X-VIC") === "1" && source === cfg.origin,
      403,
      "Invalid request origin.",
    );
    check(
      req.is("application/json") || req.is("application/pdf"),
      415,
      "Send JSON or PDF.",
    );
  }
  next();
});
app.get("/api/health", (req, res) => {
  try {
    ready();
    res.json({ status: "ok", database: "ready" });
  } catch {
    res.status(503).json({ status: "unavailable", database: "unavailable" });
  }
});
app.use("/api", express.json({ limit: "96kb", inflate: false }));
const { rate, parse, z, email, text, tx, add } = require("./src/core");
app.post("/api/help", (req, res) => {
  rate("guest-help", req.ip, 5, 3600000);
  const input = parse(z.strictObject({ email, message: text(1200) }), req.body);
  check(
    input.message.length >= 12,
    400,
    "Describe your request in at least 12 characters.",
  );
  tx(() => {
    const admins = all(
      "SELECT id FROM users WHERE role='admin' AND is_active=1 AND approval='approved'",
    );
    check(
      admins.length,
      503,
      "The support team is not set up yet. Please try again later.",
    );
    for (const admin of admins)
      add("notifications", {
        user_id: admin.id,
        title: "Guest support request",
        notif_type: "guest_support",
        message:
          "Unverified reply address · " + input.email + "\n" + input.message,
      });
  });
  ok(res, { received: true }, 201);
});
app.get("/api/public", (req, res) => {
  const number = Number(req.query.page ?? 1);
  check(
    Number.isSafeInteger(number) && number > 0 && number <= 1000000,
    400,
    "Invalid page.",
  );
  const offset = (number - 1) * 12;
  const articles = all(
    "SELECT id,title,description,created_at FROM articles WHERE published=1 ORDER BY id DESC LIMIT 13 OFFSET ?",
    offset,
  );
  const programs = all(
    "SELECT id,name,program_type,description,deadline FROM programs p WHERE status='Active' AND deadline>=date('now') AND NOT EXISTS(SELECT 1 FROM legacy_catalog WHERE source='programs' AND item=p.id) ORDER BY deadline,id LIMIT 13 OFFSET ?",
    offset,
  );
  ok(res, {
    articles: articles.slice(0, 12),
    programs: programs.slice(0, 12),
    more: { blogs: articles.length > 12, programs: programs.length > 12 },
  });
});
app.use("/api/auth", require("./src/routes/auth"));
app.use("/api", require("./src/routes/api"));
app.use(["/api", "/uploads"], (_, res) =>
  res.status(404).json({ success: false, error: "Route unavailable." }),
);
const root = fs.existsSync(path.join(__dirname, "public", "index.html"))
  ? path.join(__dirname, "public")
  : path.join(__dirname, "dist", "public");
const index = path.join(root, "index.html");
const { old } = require("./src/pages");
const pages = {
  "/privacy": [
    "Privacy | VIC",
    "Learn how VIC uses account data, company records and applications.",
  ],
  "/terms": [
    "Terms of use | VIC",
    "Responsibilities when using the incubation network.",
  ],
  "/": [
    "VIC | Virtual Incubation Center",
    "Build your startup with mentors, investors and research partners. Apply to incubation programs and track your progress with VIC.",
  ],
  "/about": [
    "About VIC",
    "Learn how the Virtual Incubation Center supports early ventures from a first idea to a market launch.",
  ],
  "/ecosystem": [
    "Network | VIC",
    "Explore the roles of founders, mentors, investors, research teams, industry partners and reviewers.",
  ],
  "/products": [
    "Platform | VIC",
    "Explore tools for startup milestones, mentoring, private pitch decks, funding applications and industry challenges.",
  ],
  "/programs": [
    "Open incubation programs | VIC",
    "See programs accepting applications, read deadlines and apply from your founder workspace.",
  ],
  "/blogs": [
    "News and resources | VIC",
    "Read updates and articles from the Virtual Incubation Center.",
  ],
  "/contact": [
    "Help | VIC",
    "Request support, confirm your email address or recover access to a VIC account.",
  ],
};
const urls = Object.keys(pages);
const memberRoutes = new Set([
  "/login",
  "/register",
  "/forgot",
  "/resend",
  "/verify",
  "/reset",
  "/setup",
  ...Object.keys(old).map((p) => "/" + p),
]);
if (cfg.prod && !fs.existsSync(index))
  throw Error("Build missing. Run npm run build.");
app.get("/robots.txt", (_, res) =>
  res
    .type("text")
    .send(
      "User-agent: *\nDisallow: /api/\nDisallow: /dashboard\nSitemap: " +
        cfg.origin +
        "/sitemap.xml\n",
    ),
);
app.get("/sitemap.xml", (_, res) =>
  res
    .type("xml")
    .send(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        urls
          .map((p) => "<url><loc>" + cfg.origin + p + "</loc></url>")
          .join("") +
        "</urlset>",
    ),
);
app.use(
  "/assets",
  express.static(path.join(root, "assets"), {
    maxAge: "1y",
    immutable: true,
    fallthrough: false,
  }),
);
app.use(express.static(root, { index: false, maxAge: 0 }));
const documentTemplate = fs.existsSync(index)
  ? fs.readFileSync(index, "utf8")
  : null;
app.get(/.*/, (req, res) => {
  if (!documentTemplate)
    return res.status(503).send("Build the VIC web client first.");
  const route = req.path.replace(/\/$/, "") || "/";
  res.set("Cache-Control", "no-cache");
  if (!urls.includes(route)) {
    res.set("X-Robots-Tag", "noindex");
    if (
      !memberRoutes.has(route) &&
      route !== "/dashboard" &&
      !route.startsWith("/dashboard/")
    )
      res.status(404);
    return res.type("html").send(documentTemplate);
  }
  // Canonical URLs are composed exclusively from the configured origin and a fixed route.
  const [title, description] = pages[route];
  const href = cfg.origin + route;
  const page = documentTemplate
    .replace(/<title>[^<]*<\/title>/, "<title>" + title + "</title>")
    .replace(/(name="description"\s+content=")[^"]*/, "$1" + description)
    .replace(/(property="og:title"\s+content=")[^"]*/, "$1" + title)
    .replace(/(property="og:description"\s+content=")[^"]*/, "$1" + description)
    .replace(
      "</head>",
      '<link rel="canonical" href="' +
        href +
        '"><meta property="og:url" content="' +
        href +
        '"></head>',
    );
  res.type("html").send(page);
});
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.safe
    ? err.status
    : err.status === 413
      ? 413
      : err.status === 404
        ? 404
        : err.status === 400 || err instanceof URIError
          ? 400
          : err.status === 415
            ? 415
            : err.errcode === 2067
              ? 409
              : 500;
  if (status === 500)
    console.error("[VIC] Request failed", err.code || err.name);
  res.status(status).json({
    success: false,
    error: err.safe
      ? err.message
      : {
          400: "Malformed request.",
          404: "Resource missing.",
          409: "Record exists.",
          413: "File or request too large.",
          415: "Unsupported format.",
        }[status] || "Request failed. Please try again.",
  });
});
function repeat(fn, ms) {
  const invoke = () =>
    Promise.resolve()
      .then(fn)
      .catch(() => console.error("[VIC] Scheduled work failed"));
  invoke();
  return setInterval(invoke, ms).unref();
}
const timers = [repeat(mail.flush, 1500), repeat(mail.maintenance, 3600000)];
const server = app.listen(cfg.port, cfg.prod ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("[VIC] Listening on port " + cfg.port),
);
function stop() {
  timers.forEach(clearInterval);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
module.exports = app;
