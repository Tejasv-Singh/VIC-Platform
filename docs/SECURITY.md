# VIC security and data review

**Scope** · Static review of the supplied Node and Express project, packaged client, database schema and startup behavior, followed by implementation and local regression testing. This report describes the delivered code. External hosting, real mailboxes, identity tenants, production data and organizational procedures were outside the local test boundary.

## Findings and changes

| Priority | Observed problem in the supplied build | Control in this release | Verification |
| --- | --- | --- | --- |
| Critical | Startup seeded reusable accounts and public sign-in offered demo access including administrator access | Empty installation, no demo UI, operator invitation, historical demo quarantine, staff authenticator enrollment | Clean production boot with zero users, CLI bootstrap, repeat rejection, legacy migration and browser setup |
| Critical | Role requested at registration could confer privileged access | Six public roles only. Founder approval still requires mailbox verification. Five other public roles also require staff approval. Administrator and head roles require administrator assignment or initial bootstrap. | Direct staff signup denied, pending login denied, staff escalation restrictions tested |
| Critical | Signing had a fallback secret and access depended on browser-held bearer state | Independent mandatory keys, constrained JWT verification, HttpOnly cookies and revocable database sessions checked against current account state | Missing or duplicate keys rejected, test cookie attributes checked, expired and revoked sessions denied |
| High | Incomplete object ownership and role checks | Route-specific role allowlists, strict field validation, member views and ownership, recipient or assignment checks on private objects | Cross-founder changes, unauthorized grants and downloads, private notes, messages, application and evaluation boundaries tested |
| High | Default data could be temporary. Whole-database exports risked silent persistence failures. | Private local database, direct transactions, WAL with FULL synchronization, validation, snapshot and restore commands | Restart, backup and recovery, duplicate normalization rollback, key mismatch and temporary-path rejection |
| High | Public or path-based document handling | Private database bytes with owner checks, checksum and per-investor grants. Public uploads path unavailable. | Invalid file rejected, exact bytes compared, previously authorized access revoked, ungranted users and staff denied |
| High | Inconsistent email case and missing verification or recovery | Trimmed lowercase addresses, case-insensitive unique index, mailbox confirmation, recovery and one-use, expiring links | Mixed-case login, duplicate refusal, old session invalidation, replay refusal and complete mobile recovery |
| High | Permissive origins and incomplete response hardening | Same-origin mutation protocol, host-only cookies, Helmet, restrictive CSP, no embedding, no-referrer, request limits and safe API errors | Production header checks and rejection of incorrect origin, missing request marker and invalid content type |
| Medium | Health could misreport persistence | Health requires the expected schema, file presence and a transactional write | Simulated database path loss yielded 503. Restoring the path returned 200. |
| Medium | Client only shipped as compiled assets | Editable source, pinned dependencies, build script and regression suite replace reliance on patched bundles | Clean installation and deterministic build comparison |

## Authentication and recovery

- Passwords use Node Argon2id, 32 MiB memory, three iterations, one lane, a random 16-byte salt and a 32-byte result. Verification uses a timing-safe comparison. The server requires 15–128 characters, at least six distinct characters and rejects several predictable prefixes. Strength guidance in the form is advisory.
- Invitations and reset links expire after 30 minutes. Verification lasts 24 hours. Recovery links use random 256-bit values. The database stores token hashes, with encrypted metadata. The link fragment is cleared from the address bar by the client. Mail bodies stay encrypted while queued. The development mail sink contains usable links and must stay private.
- Password changes, resets and role reviews revoke sessions and outstanding user tokens. Recovery and role changes clear provider links. An authenticator remains required after password recovery. Sensitive operations require the current password and a fresh code when enrolled.
- JWTs use HS256 with explicit issuer and audience. Random session identifiers are stored as hashes. A verified token, active session row, active approved account and confirmed email are all required. Normal sessions last up to 12 hours, Remember Me up to 14 days and staff sessions up to 8 hours. Logout revokes the current session. The production cookie uses the `__Host-` prefix, Secure, HttpOnly, SameSite=Lax and Path=/.
- Staff must enroll an authenticator. Other members may opt in. Challenges last five minutes. Six-digit TOTP accepts a one-step clock window and tracks used steps. No reusable recovery code or remote MFA bypass is shipped. Establish an identity-checked operator recovery procedure before deployment.
- Login is limited to ten attempts per normalized mailbox per 15 minutes. The auth routes also limit per-IP attempts, including successful attempts. TOTP has a separate six-attempt window over five minutes. Business updates, uploads and messaging have additional limits. Verify proxy configuration and tune using staging traffic.
- Optional Google and single-tenant Microsoft identity flows use authorization codes, PKCE S256, a browser-bound state, nonce, expiry, remote signing keys, issuer, audience, algorithm and subject checks. A user explicitly links an external subject during an authenticated session. No automatic role or identity assignment from an email string. Only local start and invalid-state handling were exercised.

## Authorization boundaries

| Actor | Effective scope |
| --- | --- |
| Visitor | Public pages, published news and eligible programs, readiness and authentication entry points |
| Approved member | Their account, shared member directory, network content and own messages, support and meetings. The directory exposes approved names, roles, organization and biography. |
| Founder | Own startup and data room, team, milestones, requests, applications, returned evaluations and connected opportunities |
| Mentor | Own profile and assigned sessions, private notes and feedback. Active and graduated ventures are discoverable. |
| Investor | Published venture details, own saved ventures, connections and deals, explicitly shared PDFs |
| Researcher | Own projects, IP, technology listings and related transfer requests, own proposals and partnerships |
| Industry | Own challenges and incoming solutions, own commercial requests and collaborations |
| Evaluator | Assigned cases only. Basic case details allow conflict review. Application pitch and description are withheld before clearance. A recusal blocks scoring. |
| Head | Staff reports, reviews, publishing, assignment and public-role account decisions. Cannot promote members, change a role or manage staff accounts. |
| Administrator | Staff functions, role assignment and registration control. No public administrator enrollment or automatic staff right to download founder PDFs. |

Staff responsibilities span a single network. Do not put mutually isolated institutions on one instance without a tenant-aware schema, explicit membership model and additional row-level policies.

## Requests, documents and data lifecycle

- All API mutations require exact configured Origin, `X-VIC: 1` and an accepted content type. JSON is limited to 96 KiB. The API uses parameter binding and rejects unexpected input keys. Client markup renders member text as text. Published external links should still be moderated.
- New PDF uploads require the founder to own the startup. Limit is 8 MiB per file. Basic checks examine the header, end marker and several common active-content names. Downloads use an attachment response, checksum verification and a sandbox policy. The check is superficial. Add private antivirus scanning, quarantine, per-account quotas and retention controls before accepting untrusted sensitive uploads. Revocation cannot recall files already downloaded.
- Recovered legacy data keeps the original business rows. Fourteen known demo email fingerprints are recognized and 26 catalog title fingerprints are checked for exclusion. The historical catalog stays in storage. Review possible title matches. Existing credentials from the unverified registration flow require mailbox recovery after upgrade. Missing original PDF bytes cannot be reconstructed from metadata.
- The APP_KEY protects authenticator secrets, challenge metadata and queued messages using AES-256-GCM. It does not encrypt the entire database. Messages, startup records and PDF content remain readable to the storage operator. Use encrypted volumes and encrypted off-site backups with restricted access. Messaging is access-controlled and has no end-to-end encryption.
- Deactivation blocks access. Deletion disables login, removes provider links, sessions, queued mail, notifications, investor grants and newly stored uploaded PDFs and anonymizes the identity row. Business records, profile-specific fields, historical correspondence, audit entries and earlier backups may retain personal data. Define a retention and erasure process for those records.
- Audit records contain actions, actors, relevant identifiers and sometimes IP addresses. Production logs omit passwords, token values and raw request bodies. Protect reverse proxy logs as OAuth callbacks and upload metadata use query parameters. The audit table is local. Export to restricted immutable storage when required.

## Before release

Confirm real provider flows and delivery, patch support, managed-host isolation, persistent storage, backups, realistic concurrency and data retention. Run a separate security review before accepting live identity or investment documents. Recheck dependencies with `npm audit` before each deployment. A clean advisory result does not establish application security.

[Deployment and recovery](HOSTINGER.md) · [Test evidence](TESTING.md)

