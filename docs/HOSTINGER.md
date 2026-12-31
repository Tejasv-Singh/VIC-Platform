# Hostinger deployment and recovery

**Target** · One Node.js 24.x web app on a dedicated HTTPS origin. VIC needs Node ≥24.14.0 and <25. The tested runtime was 24.24.0. The application serves both React and the API. The recommended entry file is `src/server.js`.

## 1. Check the hosting environment

1. Start on a staging domain with no real users. Confirm that hPanel offers a Node.js web app and that its actual runtime meets the version requirement. Check this from the same environment that runs the service.

   ```sh
   node -e "console.log(process.version,process.versions.sqlite,typeof require('node:crypto').argon2,typeof require('node:sqlite').DatabaseSync)"
   ```

   The last two values must be `function`. Install with npm. Keep the lockfile.

2. Confirm that the application and operator shell can both read and write a **private persistent local directory** as the application user, with file locking, outside the web root, release tree and temporary directories. Confirm the available memory for concurrent password checks, disk quota for PDF data, WAL and snapshots, and outbound mail and HTTPS access. The plan must permit one-off administrator, migration and backup commands.
3. Use one Node instance on a single host. The application uses synchronized SQLite writes and an in-process mail worker. A network share, disposable container disk or multiple independent replicas are unsuitable. When the managed plan cannot satisfy these requirements, use a Hostinger VPS with a dedicated service account, persistent local volume, a process supervisor and TLS reverse proxy. A change to PostgreSQL requires an application port.
4. Record the deployment and rollback owner. Keep the old deployment and an independent, verified backup available. Never upload a live database into the code package.

## 2. Create the data location and secrets

From an operator session as the service user, create an unused folder. This example uses a directory under the service account's home folder.

```sh
umask 077
mkdir -p "$HOME/vic-private"
chmod 700 "$HOME/vic-private"
printf '%s\n' "$HOME/vic-private/vic.db"
openssl rand -hex 32
openssl rand -hex 32
```

Use the expanded absolute path printed by the first command that prints a value. Enter each independent random value in a separate protected environment field. Prevent terminal history, CI output and support screenshots from revealing the values. Preserve an encrypted copy of the settings separately from the database.

| Variable | Production value and purpose |
| --- | --- |
| `NODE_ENV` | `production` |
| `APP_ORIGIN` | One canonical HTTPS origin, for example `https://vic.example.org`. No subpath or trailing slash. Redirect other hosts at the proxy. |
| `PORT` | Let the host supply its assigned port. The default is 3000. Limit backend access to the trusted ingress. |
| `JWT_SECRET` | First independent 64-character hex value. Rotation ends existing signed sessions. |
| `APP_KEY` | Second independent 64-character hex value. Keep this stable for the life of the database, including all restores. It protects authenticator secrets and queued messages. A mismatched key stops startup. |
| `DB_PATH` | Absolute private filename printed above. Use separate paths and keys for production and staging. |
| `TRUST_PROXY_HOPS` | Default 0. Set 1 or 2 only after confirming the exact trusted proxy chain, header replacement and that requests cannot reach the app by a shorter path. A wrong value can combine unrelated login limits or defeat IP attribution. |
| `SMTP_HOST`, `SMTP_PORT` | Authenticated provider host and port 465 for implicit TLS or 587/2525 with STARTTLS. Confirm outbound access and certificate validation. |
| `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Dedicated SMTP credential and a plain verified sender mailbox. Configure SPF, DKIM and DMARC with the provider. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional OAuth web client. Supply both or omit both. |
| `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` | Optional single-tenant web application. Use the tenant UUID, application ID and secret value. |

A production process checks the configuration at startup. It does not prove mail delivery or validate provider credentials until those services are used. In hPanel use the runtime environment fields. A separate SSH login may not inherit these values. Provide the same secrets to the operator commands from a private environment file outside the deployment or a secret manager. For example, `node --env-file="$HOME/vic-private/runtime.env" tools/storage.js migrate` uses a private file with mode 600. Check that shell variables do not override it.

## 3. Existing data or fresh installation

**Fresh installation** — Choose a new persistent file. Initialization runs automatically at first startup. The operator may run `npm run migrate` first. Fresh installs contain zero accounts and zero catalog entries. Bootstrap once as described below.

**Existing installation** — The supplied archive contained no production records. Obtain the real live SQLite database or a consistent SQLite export and any private uploads from the running site. If the original service used temporary storage, preserve its data before a restart or redeploy.

1. Freeze old writes and capture a consistent SQLite backup. For a running SQLite service use a supported backup mechanism. For an old in-memory sql.js deployment first confirm its final export is current. Keep the original files and any sidecar files untouched. A copy of just the main file from an active WAL database can omit committed writes.
2. Preserve an independent, encrypted copy off the application host. Restore a working copy into an isolated private folder. Disable external delivery during rehearsal by using a dedicated staging mailbox sink. Capture counts of users, startups, applications, evaluations and file references before and after the change.
3. Point the new process at the **working copy** and run `npm run migrate` before accepting traffic. Initialization verifies the database, creates a private `before-upgrade-*.db` snapshot on upgrades, preflights normalized email uniqueness and runs both migrations in one transaction when required. Avoid applying the SQL files manually. If there is an address conflict, reconcile the identities on a separate copy, then repeat the rehearsal. Preserve the source records.
4. Existing known demo users are disabled. Known seeded catalog rows are hidden through a separate index. Review matching historical titles before republishing legitimate entries. Non-demo users must recover access through their mailbox. Previous unverified passwords are invalidated. Privileged accounts are pending until reviewed again. Bootstrap a new administrator using an unused, controlled address.
5. Previous document metadata is retained. Upload and verify the actual PDFs through the owner's private data room and issue new grants. Review historical profiles, links, course content, dates and programs with missing deadlines before publication.
6. Confirm record counts, business totals and a selection of real relationships on the copy. Repeat the validated steps on a fresh final snapshot during the cutover window. Never open one database with both releases.

## 4. Deploy the code

1. In hPanel, open **Websites → Add website → Web app** and choose a Node application on the staging domain. Upload the project ZIP with `package.json` at its root, or import a private repository. Keep the whole project together.
2. Select Express or a custom backend configuration if automatic detection chooses a static frontend. Select Node 24.x and npm. The normal install command is `npm ci`. Use `npm run build` for the build, `src/server.js` as the entry file and `npm start` if a start command is requested. The root `app.js` is an equivalent entry. Keep static output mode off. The app reads `dist/public` itself. Set all required runtime variables before starting it.
3. Deploy. Check the process logs and `GET /api/health`. A successful response has `status=ok` and `database=ready`. A missing database path after startup or a failed write probe yields HTTP 503. The health route exercises a small write, so use a modest polling interval. Configure the host to bypass caching for `/api/*` and HTML. Hashed assets may be cached long term.
4. Confirm the public HTTPS domain and proxy pass the expected Origin and cookies. Allow a request body slightly larger than 8 MiB at the proxy. VIC limits each uploaded file to 8 MiB. Data room files are stored in the database. No public uploads directory is required.
5. Use the same deployment for CLI operations. A current managed release may be under `/home/<user>/domains/<domain>/hbuilds/current/nodejs`. Use the actual project root shown by the host. Releases can be replaced on redeploy. Never put data under `hbuilds`, `public_html`, `dist` or temporary storage.

## 5. Activate the first administrator

From the installed project root with the production environment loaded, set `ADMIN_EMAIL` to an unused mailbox controlled by the authorized operator. Run this command once.

```sh
npm run bootstrap
```

The CLI queues a single-use setup invitation valid for 30 minutes. It refuses to add a second active approved administrator. Confirm receipt, open the link, set a unique passphrase, then sign in and enroll the time-based authenticator. An expired invitation can be reissued through Forgot password for that mailbox. No default password is created. Remove the one-off variable from the shell afterwards.

For operational resilience, have a second authorized operator create and verify their own account. After independent identity checks, use **Members → Review access** to approve the correct role. Staff must complete TOTP enrollment. Keep secure recovery arrangements for lost devices. A password reset does not disable TOTP.

## 6. Configure external sign-in

Use web client registrations at the identity providers. Replace the sample origin with the exact origin configured above.

- Google redirect URI is `https://vic.example.org/api/auth/oauth/google/callback`.
- Microsoft redirect URI is `https://vic.example.org/api/auth/oauth/microsoft/callback`.

Configure the matching credentials, consent and permitted accounts. The authorization flow requests `openid profile email`. Members first register, verify email and receive role approval. In **Account settings**, link a provider with the current password and authenticator code if enabled. Test sign-out, subsequent provider sign-in, denial for unlinked accounts and unlinking. Provider links are cleared on password recovery or role change. No user is granted a role based solely on an external email claim.

## 7. Back up, restore and roll back

Use the same production environment and service user. Schedule daily snapshots and another before each migration. The command below runs online, prints the private path and checks the copy's integrity and foreign keys. Allow free space for a full additional database.

```sh
npm --silent run backup
```

Use a host scheduler or VPS timer to call the command in the project root, with the same environment. Transfer verified snapshots to encrypted, access-controlled storage outside the machine. Monitor the exit status, age, available disk and off-host transfer. Set retention to the institution's policy. Snapshots include private documents, access data and messages. Test recovery on a separate private host regularly.

To restore, point the command at a **new** destination. Load the original APP_KEY. Use a verified snapshot from the backup command. Replace the example filename first.

```sh
DB_PATH="$HOME/vic-private/recovered.db" npm run restore -- "$HOME/vic-private/verified-snapshot.db"
```

The tool refuses an existing destination, verifies integrity, creates a separate database, applies any supported schema upgrade and clears sessions, one-time tokens and pending mail. Reissue outstanding verification or recovery links if needed. Validate record counts and selected PDF downloads before switching the deployed DB_PATH. Keep the previous database unchanged until sign-off. A code rollback alone cannot undo a migration. Restore a matching pre-upgrade database and code version together after reconciling any intervening writes. Do not reopen an insecure legacy service to public traffic.

## 8. Troubleshooting and release checks

| Symptom | Action |
| --- | --- |
| Configuration error or startup loop | Check the patch version, complete secrets, SMTP details, exact origin, directory mode and actual service user. Resolve the first error in the process log. |
| Login returns 403 | Verify HTTPS origin and host, mailbox confirmation, role approval, status and proxy handling. Use the same hostname for browser and API. |
| Many members get 429 | Check proxy hops and client IP attribution. Login attempts are throttled by mailbox and source IP. |
| No email | Check queue and failed counts in System settings, worker uptime, port access, provider logs, sender authorization and spam filtering. Fix delivery, then request a new link. |
| Data missing after restart | Stop writes and verify the expanded absolute DB_PATH, deployment mount and account. Restore the correct snapshot to a new file before reopening. |
| Blank page, 403 at root or missing assets | Confirm backend mode, private app entry, successful build, matching deployment assets and host routing. Rebuild and redeploy the same revision. |
| Upload fails | Check provider request size, storage quota, PDF format and owner permissions. Explicitly grant access to each investor. |
| Slow responses or SQLITE_BUSY | Check for multiple processes, long requests, shared filesystems and disk pressure. Measure load and move to a server database if contention persists. |

Before opening registration, test DNS and TLS, application restart and redeploy with persisted records, a real invitation, a password reset, any configured provider, an owner-approved PDF download and revocation, a backup recovery and a representative load run. Check the platform clock and mail worker uptime. Background reminders run hourly while the worker is active and on startup.

## Operator references

- [Hostinger deployment and build layout](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/)
- [Hostinger Node runtime selection](https://www.hostinger.com/support/how-to-select-the-node-js-version-for-your-application/)
- [SQLite WAL requirements and concurrency](https://sqlite.org/wal.html)
- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/reference)
- [Microsoft authorization code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow)

