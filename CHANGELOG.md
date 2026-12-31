# Changes from the supplied VIC build to 5.0.0

## Architecture and compatibility

- Established editable React source, a reproducible esbuild build, local variable fonts, a shared form specification, SVG illustrations, dynamic chunks and hashed assets. The prior compiled client is preserved visually in the baseline gallery. It is excluded from the runtime.
- Retained Node, Express, VIC's eight roles and the supplied SQLite data model. Kept common entry filenames, legacy deep links and recognizable API groupings. Revised authentication and authorization contracts require the new client. Existing custom API consumers need to adopt same-origin cookies, request headers and the new field schemas.
- Replaced in-memory sql.js export and fallback storage with direct SQLite writes, transactions, WAL, integrity checks, private files, versioned upgrades, snapshot backups and restore-to-new-path tooling. The 34-table base is in `001.sql`. The additive schema and indexes are in `002.sql`. The migration runner handles normalization, quarantining legacy demo records and invalidating old credentials.
- Pinned package versions and lockfile. Startup validates the runtime environment, required keys, mail configuration and private directories. A fresh database starts empty. Added write-based readiness and graceful termination.

## Access and privacy

- Removed active demo accounts and sign-in shortcuts. Added operator-only first administrator invitation, normalized addresses, verification, recovery, approval, password quality checks, Argon2id, throttling, server-backed cookie sessions and sign-out.
- Added mandatory staff TOTP, optional member TOTP, Remember Me, password visibility and strength controls, profile editing, password change, deactivation and login anonymization on deletion.
- Added optional Google and Microsoft sign-in through explicit account linking. Added encrypted mail queue and authenticator material, single-use tokens, change auditing, cross-origin controls, stricter content headers and safe error responses.
- Replaced public document paths with private PDF bytes, checksums, owner controls and revocable per-investor access. Removed unrestricted access to other members' application, deal, support and assessment records.

## User experience

- Replaced the fixed mobile sidebar with a dismissible navigation drawer. Added responsive cards, an optional compact desktop rail, a workspace finder, keyboard focus styles, labeled controls, theme selection, skeletons, empty states, confirmation dialogs and retry states.
- Reworked the public pages, live program and news listings, authentication screens and dashboard. Added route-specific metadata, canonical URLs, sitemap, crawler directives, an unavailable-page view and HTTP 404 handling for unknown public paths.
- Added readable record lists, search, contextual filters, progressive display, CSV reporting, a 7/30-day activity chart with a text alternative and role-specific metrics. Metrics derive from database records. No production activity or investments are pre-populated.

## Workflows by role

| Role | Delivered workflow |
| --- | --- |
| Founder | Register and update one venture, manage a team, track five onboarding tasks, report operating figures, track milestones, share PDFs, apply to programs and grants, find mentors and investors and review feedback |
| Mentor | Set expertise and availability, confirm or decline requests, add meeting links and private completion notes, follow participating startups and receive feedback |
| Investor | Define preferences and ticket sizes, filter and save ventures, request introductions, access authorized PDFs and track proposed or invested amounts by stage |
| Researcher | Maintain profile, projects, IP and technologies, review transfer requests, propose solutions and pursue partnerships |
| Industry partner | Publish challenges and problem statements, discover ventures and researchers, license technology, manage proposals and respond to partnerships |
| Evaluator | Work from an assigned queue, declare conflicts, score six criteria, submit recommendations and review past evaluations |
| Institutional head | Review public-role members, manage ventures, applications, assignments, opportunities and published content, inspect reports and operational status |
| Administrator | Perform institutional functions, assign roles, manage staff access, control registration and inspect activity and delivery state |

All approved roles have member discovery, meeting requests, private messaging, events, resource links, learning progress, support, community posts, circles, account settings and notifications. Automated reminders cover eligible deadlines within three UTC days. Recommendations use disclosed sector, stage and expertise text matches. They do not predict investment performance.

## Quality and operations

- Added disposable local fixtures, regression and end-to-end flows, production startup checks, a legacy migration rehearsal, restoration proof, accessibility scans, and 36 comparison screenshots.
- Corrected accessible names, checked both spellings of the legacy closing-soon funding state and preflighted normalized address collisions before any user updates.
- Added deployment, backup, rollback and troubleshooting guidance. See [test scope](docs/TESTING.md) for unverified integrations and remaining limitations.

