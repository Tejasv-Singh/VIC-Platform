# Test results and release decision

**VIC 5.0.0 · 31 December 2026**  
**Decision — suitable for controlled staging. Public production sign-off remains open.**

The updated app was installed, built and run on Linux with Node 24.24.0, npm 11.21.3, SQLite 3.54.1, Python Playwright 1.62.0, Chromium 158.0.8127.0 and axe-core 4.14.1. All test accounts, ventures, financial values and emails were synthetic. Tests used disposable databases and local mail files. No live account, external SMTP server or production volume was used.

## Recorded results

| Check | Result | Evidence |
| --- | --- | --- |
| Clean installation and build | Passed. A separate copy installed 99 packages and built the same distribution byte for byte. | [Clean install and build log](clean-install.txt) |
| Node regression suite | Passed 4 of 4. The shared scenario client completed 244 HTTP checks in the extended suite. | [Node log](test-run.txt) · [test source](../tests/release.test.js) |
| Production mode | Started the compiled server with production configuration on a test host, zero users and an isolated private path. Checked asset delivery, metadata, unknown-page status, headers and DB readiness. | [Production checks](../tests/release.test.js) |
| Browser, all eight roles | Passed 152 role and navigation combinations. No recorded console errors, page exceptions or horizontal overflow in the tested views. | [Browser results](browser-results.json) · [console summary](browser-run.txt) |
| Accessibility | 28 automated scans completed without a reported violation in the selected WCAG A/AA rule tags. | [Per-view axe results](browser-results.json) |
| Browser, fresh account lifecycle | Passed administrator setup and TOTP, founder signup, mailbox confirmation, mixed-case login, startup creation and review, report downloads, PDF byte comparison, recovery and sign-out. | [Onboarding log](onboarding-run.txt) · [flow](../tests/onboarding.py) |
| Recovery | Restart persisted company and grant data. A snapshot restored into a separate file retained records and document bytes, while clearing active sessions, tokens and mail. | [Storage tests](../tests/release.test.js) |
| Migration rehearsal | Passed against a synthetic database built from the original schema. Verified demo quarantine, normalized addresses, preserved venture ownership, repeated migration, backup creation, conflicting email rollback and refusal of an empty file. | [Migration fixture](../tests/release.test.js) |
| npm advisory check | Zero vulnerabilities reported for the locked dependencies at the time of the run. | [Audit output](npm-audit.json) |
| Visual evidence | 36 screenshots. All 18 comparison views opened both linked images at the correct width. | [Offline comparison gallery](screenshots/index.html) |

The 188 HTTP checks in the browser fixture are the common setup and workflow subset of the larger scenario. They should not be added to 244 as independent coverage. The extended suite also issues separate health, production-mode and provider checks and eight parallel registration attempts against an already-full event. These limited concurrency checks do not establish capacity.

## Roles and scenarios

| Role | Mobile navigation paths | Selected operations exercised |
| --- | ---: | --- |
| Founder | 29 | Registration, onboarding, company details, team, milestones, mentoring, grants and programs, PDF sharing and revocation, notification isolation and feedback |
| Mentor | 14 | Pending approval, availability, session confirmation, private notes, completion, feedback and direct messaging |
| Investor | 16 | Profile, sector and stage filtering, empty search results, saved startup, introduction, deal update, scheduling and document authorization |
| Researcher | 20 | Professional profile, project, technology, IP entry and response to an industry challenge |
| Industry partner | 18 | Publishing a challenge, technology transfer request, partnership request and proposal visibility through the workspace |
| Evaluator | 13 | Assigned queue, withheld pitch, conflict and recusal, six-part score and rejection of duplicate reviews |
| Institutional head | 21 | Startup approval, program and learning catalog, application status and denial of staff promotion and registration control |
| Administrator | 21 | Bootstrap and repeat refusal, email invitation, required TOTP, approval, role assignment, funding and event records, evaluation assignment, registration switch, content, activity and download of a report |

All six public roles went through registration and mailbox verification. The head was promoted from a verified account. The first administrator was invited from the CLI. All eight authenticated through the HTTP service, opened their own dashboard in isolated browser contexts and signed out through the mobile interface. Separate browser onboarding exercised form-based sign-in for the founder and administrator. The other browser contexts reused newly issued test session cookies.

Sign-in checks included weak credentials, wrong passwords, duplicates, uppercase addresses, pending accounts, single-use links, remembered sessions, server-side expiry, password change, optional member TOTP, login throttling, deactivation, reactivation and deletion. The TOTP fixture adjusts the previous time step in its own test database to avoid a 30-second wait. It uses actual authenticator codes. The independent onboarding flow uses the normal UI without editing the database.

## Responsive and accessibility scope

The overview for every role and the homepage were checked at **320, 360, 375, 390, 430, 768, 1024, 1366, 1440 and 1920 CSS pixels**. Checks compared document width with viewport width and inspected the horizontal bounds of visible main-content controls. The mobile drawer was opened and dismissed with Escape. Each navigation link was used at 320 px, including account settings. The tests also opened notifications and signed out. Public routes were checked at 320 px.

The gallery pairs 360 × 800 and 1440 × 980 screenshots of the original and updated homepage and dashboards. It shows how the old always-visible sidebar clipped the founder workspace. The new drawer leaves the full phone width available for content. Screenshots are viewport captures. The two test databases contain different records.

The automated accessibility rules covered the homepage at two widths, login, registration, and each dashboard in desktop light, mobile light and mobile dark modes. An initial scan found inconsistent text and accessible names on the logo and identity button. Their markup was corrected and the suite rerun. These scans are a partial check. Screen-reader operation, keyboard traversal of every dialog, zoom, non-Chromium browsers and physical-device testing still need human review.

## Reliability and performance

- The main minified JavaScript entry is 216,198 bytes. The shared chunk is 40,164 bytes and the stylesheet is 18,940 bytes. Public pages, authentication, workspace and records load separately. Fonts are served locally. These are file sizes. Network speed and real-user Core Web Vitals were not measured.
- Database readiness returned HTTP 503 when a disposable database path was temporarily unavailable and HTTP 200 when restored. The CLI refused restoration over an existing destination and rejected an incorrect APP_KEY. A duplicate-address rehearsal exposed an unclear SQLite error. The migration now checks every normalized address before the first update and gives an actionable error.
- Production mode used a syntactically valid HTTPS origin and inert mail configuration. Tests reached the local HTTP listener directly. Invalid secrets, insecure origin, missing mail settings, temporary storage and partial Google configuration were rejected. Google and Microsoft authorization URL creation and rejection of an unbound callback were tested offline. No live token exchange took place.
- The install log includes an npm advisory about the esbuild postinstall script. The installed binary ran and produced the expected assets. Recheck package policy and npm audit when changing the runtime.

## Repeat the tests

Run these commands from the extracted project root in a disposable development environment. Python can use a virtual environment. Linux production-mode tests create a temporary mode-700 directory under the current user's home, outside the project and temporary mount. The tests remove it when they finish.

```sh
npm ci
npm run build
npm test
python3 -m pip install -r tests/requirements.txt
python3 -m playwright install chromium
npm run test:onboarding
npm run test:browser
npm audit
```

If Chromium is already installed, set `CHROMIUM_PATH` to its absolute executable path. The recorded run used an explicitly supplied headless Chromium executable. The suites launch and stop local servers, generate ephemeral credentials and clean up private data. Browser testing overwrites `docs/browser-results.json` and `docs/screenshots/after/`. The original screenshots remain fixed. The attached console summaries record the release run.

## Remaining launch checks

1. Rehearse with a protected copy of the actual production database and document inventory. Compare row totals, ownership, published catalog entries, amounts and access grants before cutover.
2. Verify private storage through a complete Hostinger redeploy, proxy IP attribution, TLS, secure cookies, upload sizes, restarts, DNS and off-host backup restoration.
3. Verify real SMTP delivery and any enabled Google or Microsoft linking, sign-in, cancellation, unlinking and MFA paths in staging. Check reminder scheduling and monitor the mail queue.
4. Set retention, sensitive document review, device recovery and incident procedures. Complete an independent security review and an accessibility review on physical devices.
5. Measure peak simultaneous sign-ins, uploads, dashboard reads, exports and writes on the selected host. This version supports a single network on a single service. Large lists can be fetched into memory. Synchronous SQL, file payloads and one writer limit throughput. The service cannot promise a specific number of users without representative testing.

### Growth path

If measured limits require multiple service instances, move the persistence layer to a managed transactional server database such as PostgreSQL. First add server-side pagination and isolate the database interface. Port the transaction wrapper, date comparisons, parameterized queries, upserts, constraints and ID generation. Use private object storage for large documents and an independently scheduled worker with durable deduplication. Retain access checks on every download.

Rehearse on a snapshot with fixed IDs, rebuild sequences and compare foreign keys, checksums, amounts and permission outcomes. Run the same role and browser tests against the new backend. Freeze writes, import the final consistent snapshot, verify counts, switch traffic and preserve a rollback point. Reconcile any writes before reverting. This migration is an architectural path for future scale. The supplied migrations target SQLite only.

[Deployment guide](HOSTINGER.md) · [Security report](SECURITY.md) · [Project overview](../README.md)

