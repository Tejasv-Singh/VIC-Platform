# VIC · Virtual Incubation Center

**Release 5.0.0 · 31 December 2026 · Staging candidate**

This archive is a complete project. Extract it to a new directory. The root contains the package manifest, editable source, migrations, production build, operator tools and tests. Open [the before-and-after gallery](docs/screenshots/index.html) in a browser to review the homepage and all eight roles offline.

The input contained compiled client bundles without an editable React project. This release supplies new React components and styles, keeps Express and the original 34-table SQLite baseline, and replaces fragile persistence and authentication. The original upload contained no live instance database or private document collection. Any database from an existing deployment needs a separate, backed-up migration.

## Run a clean local instance

Use Linux or macOS, npm and Node 24.14.0 or newer within 24.x. Use a new directory for this project. The following example configures an isolated development instance without sending real mail.

```sh
node --version
npm ci
npm run build
umask 077
export NODE_ENV=development
export APP_ORIGIN=http://127.0.0.1:3000
export PORT=3000
export DB_PATH="$HOME/.vic-platform/local/vic.db"
export JWT_SECRET="$(openssl rand -hex 32)"
export APP_KEY="$(openssl rand -hex 32)"
npm run migrate
ADMIN_EMAIL=operator@example.invalid npm run bootstrap
npm start
```

Keep both generated keys and the same database path across restarts. For persistent local use, populate a private copy of [.env.example](.env.example) before the first run. Generate the two secrets once. When NODE_ENV is already exported the server reads the process environment directly. Do not replace APP_KEY on an existing database.

1. Open [the local site](http://127.0.0.1:3000). Use that exact origin. A fresh site has no public demo accounts.
2. With SMTP unset in development, open the private file `test-mail.jsonl` beside the database. Find the latest setup link for the operator, open it locally and set a passphrase within 30 minutes. Do not share the file.
3. Sign in and add the displayed secret to a time-based authenticator. Enter the current six-digit code. Store the enrollment secret securely.
4. Register a founder in a separate browser profile, use their verification link, sign in and register a startup. In the administrator workspace, review it under Startups. Other public roles need email verification and staff approval. Only the administrator can promote an existing verified member to a staff role.
5. Stop with Ctrl+C. Restart with `npm start` and the same environment. The bundled copy can also start from the root with `npm run start:dist`.

For public deployment, use [the Hostinger guide](docs/HOSTINGER.md). It covers private storage, SMTP, OAuth, migrations, backups, restores and launch checks. Keep user records and uploads out of the code directory.

## Where to look

| Path | Purpose |
| --- | --- |
| `frontend/` | React entry point, public pages, account forms, shared components, role workspace, record views, SVG and CSS |
| `src/forms.js` and `src/pages.js` | Field definitions, role menus and old route aliases |
| `app-runtime.js`, `src/server.js` | Express middleware, route mounting, production assets, SEO, health and shutdown |
| `src/routes/` | Authentication, OAuth, organizations and ventures, collaboration, programs, evaluations, research and reporting |
| `src/middleware/`, `src/core.js`, `src/config.js`, `src/mail.js` | Session verification, validation, configuration and notification delivery |
| `src/db/` | SQLite connection, migrations, historical seed fingerprints, backups and readiness |
| `tools/` | Application build and operator commands |
| `dist/` | Prebuilt server and browser assets. Use the project root for dependency installation, rebuilding and administration |
| `tests/` | Disposable HTTP fixtures, Node regression tests and Chromium browser flows |
| [Change log](CHANGELOG.md) | What changed and compatibility decisions |
| [Security report](docs/SECURITY.md) | Original findings, enforced role boundaries and residual risks |
| [Test report](docs/TESTING.md) | Reproduction commands, actual results, scope and release gates |

## Verification shortcuts

```sh
npm test
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
npm run test:onboarding
npm run test:browser
```

Run `npm run test:all` after installing the browser prerequisites for a full build and regression pass. The browser suite refreshes the after screenshots. The test harness creates temporary databases, random secrets, generated passwords and local email sinks. It never imports test records into the configured application database.

## Release boundary

This is designed for a single incubation network and a single Node service with private local storage. Money is in Indian rupees. Calendar deadlines use UTC dates. Meetings show the viewer's local time. Availability and commercial terms are supplied by participants. The service records requests and outcomes. Legal agreements and money transfers happen outside VIC.

Staging is the next deployment step. Live hosting, mail delivery, linked identity providers, representative load, real-data migration and human accessibility review remain launch checks.


## Updated release
Use Node 24.14 or later in the 24.x series. Rebuild from the project root with npm ci and npm run build. The public Programs and News pages now have pagination. Administrators receive signed-out help requests in Notifications. Guest messages use unverified reply addresses and expire after 90 days. Verify identity separately before any account change.

On Windows, provide a dedicated persistent NTFS directory outside temporary and public folders. In Properties > Security > Advanced, restrict the owner and access to the service account, SYSTEM and Administrators. Disable broad inherited access and grant the service account control of files and subfolders. Windows PowerShell must be available. Production checks these permissions at startup and refuses a shared directory. Linux permissions remain 0700 for the folder and 0600 for database files.
