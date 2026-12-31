"use strict";
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
process.umask(0o077);
if (!process.env.NODE_ENV && fs.existsSync(".env")) process.loadEnvFile();
const e = process.env,
  prod = e.NODE_ENV === "production";
function check(ok, key) {
  if (!ok) throw Error("Configuration error: " + key);
}
check(
  ["production", "development", "test"].includes(e.NODE_ENV),
  "Set NODE_ENV",
);
const port = +(e.PORT || 3000),
  proxy = +(e.TRUST_PROXY_HOPS || 0);
check(
  Number.isInteger(port) &&
    port >= 1 &&
    port <= 65535 &&
    [0, 1, 2].includes(proxy),
  "PORT / TRUST_PROXY_HOPS",
);
const origin = e.APP_ORIGIN || (!prod ? "http://127.0.0.1:" + port : ""),
  url = URL.parse(origin);
check(
  url?.origin === origin &&
    (prod
      ? url.protocol === "https:"
      : ["localhost", "127.0.0.1"].includes(url.hostname)),
  "APP_ORIGIN must be the exact HTTPS origin in production, or a loopback origin for local work",
);
function secret(name) {
  const val = e[name] || "";
  check(
    /^[a-f0-9]{64}$/i.test(val) &&
      new Set(val.toLowerCase()).size >= 12 &&
      !/^(.+)\1+$/i.test(val),
    name + " must contain 32 random bytes as hex",
  );
  return Buffer.from(val, "hex");
}
const jwt = secret("JWT_SECRET"),
  key = secret("APP_KEY");
check(!key.equals(jwt), "Use two independent keys");
const file =
  e.DB_PATH ||
  (e.DATA_DIR && path.join(e.DATA_DIR, "vic.db")) ||
  (!prod && path.join(os.homedir(), ".vic-platform", "local", "vic.db"));
check(file && path.isAbsolute(file), "Provide an absolute DB_PATH");
const dir = path.resolve(path.dirname(file));
const windows = process.platform === "win32";
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
if (prod) {
  const normalize = (p) =>
    windows ? p.replaceAll("\\", "/").toLowerCase() : p;
  const real = normalize(fs.realpathSync(dir));
  check(
    ![
      os.tmpdir(),
      "/tmp",
      "/var/tmp",
      "/dev",
      "/run",
      process.cwd(),
      path.resolve(__dirname, ".."),
    ].some(
      (d) => real === normalize(d) || real.startsWith(normalize(d) + "/"),
    ) && !/\/(public_html|hbuilds|public|dist)(\/|$)/.test(real),
    "Choose permanent private storage outside the app and temp folders",
  );
  check(
    !fs.existsSync(file) || fs.lstatSync(file).isFile(),
    "DB_PATH must be a regular file",
  );
  check(
    windows
      ? require("./private-folder")(dir)
      : (fs.statSync(dir).mode & 0o077) === 0,
    windows
      ? "Use a private NTFS directory accessible only to the service account, Administrators and SYSTEM"
      : "Make the private folder mode 700",
  );
}
const smtp = e.SMTP_HOST
  ? {
      host: e.SMTP_HOST,
      port: +e.SMTP_PORT,
      secure: e.SMTP_PORT === "465",
      requireTLS: true,
      auth: { user: e.SMTP_USER, pass: e.SMTP_PASS },
      connectionTimeout: 10000,
      socketTimeout: 20000,
      disableFileAccess: true,
      disableUrlAccess: true,
    }
  : null;
if (prod || smtp)
  check(
    smtp &&
      smtp.auth.user &&
      smtp.auth.pass &&
      [465, 587, 2525].includes(smtp.port) &&
      /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(e.MAIL_FROM || ""),
    "Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM",
  );
const providers = {};
for (const p of ["google", "microsoft"]) {
  const client_id = e[p.toUpperCase() + "_CLIENT_ID"],
    client_secret = e[p.toUpperCase() + "_CLIENT_SECRET"];
  if (!client_id && !client_secret) continue;
  check(client_id && client_secret, p + " OAuth settings are incomplete");
  if (p === "microsoft")
    check(
      /^[0-9a-f-]{36}$/i.test(e.MICROSOFT_TENANT_ID || ""),
      "Microsoft tenant UUID required",
    );
  providers[p] = { client_id, client_secret };
}
module.exports = {
  prod,
  port,
  proxy,
  origin,
  jwt,
  key,
  file,
  dir,
  smtp,
  providers,
  from: e.MAIL_FROM,
  cookie: prod ? "__Host-vic" : "vic_dev",
};
