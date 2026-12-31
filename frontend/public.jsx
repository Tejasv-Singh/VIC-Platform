import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Menu,
  Layers,
  Compass,
  BriefcaseBusiness,
  FlaskConical,
  Factory,
  ClipboardCheck,
} from "lucide-react";
import { api, Brand, Theme, Modal, Empty, date } from "./common";
import { roles } from "../src/forms";
const links = [
  ["about", "About"],
  ["ecosystem", "Network"],
  ["programs", "Programs"],
  ["products", "Platform"],
  ["blogs", "News"],
  ["contact", "Help"],
];
const people = [
  [Layers, "Set milestones, meet mentors and apply for funding."],
  [Compass, "Share your expertise, manage sessions and guide founders."],
  [
    BriefcaseBusiness,
    "Find startups by sector and stage. Track deals privately.",
  ],
  [FlaskConical, "Share technologies, record IP and discuss licensing."],
  [Factory, "Bring a challenge to researchers and startup teams."],
  [ClipboardCheck, "Declare conflicts and score assigned applications."],
];
function Structure() {
  const pt = (i, j, z = 0) =>
    [300 + (i - j) * 52, 292 + (i + j) * 27 - z].join(",");
  const block = (i, j, h, colors) => {
    const a = pt(i, j, h),
      b = pt(i + 1, j, h),
      c = pt(i + 1, j + 1, h),
      d = pt(i, j + 1, h);
    return (
      <g
        key={i + "-" + j}
        strokeLinejoin="round"
        strokeWidth=".85"
        stroke={colors[3]}
      >
        <polygon
          fill={colors[1]}
          points={[d, c, pt(i + 1, j + 1), pt(i, j + 1)].join(" ")}
        />
        <polygon
          fill={colors[2]}
          points={[b, c, pt(i + 1, j + 1), pt(i + 1, j)].join(" ")}
        />
        <polygon fill={colors[0]} points={[a, b, c, d].join(" ")} />
      </g>
    );
  };
  const red = ["#ff5248", "#ed2d2b", "#b61421", "#b61421"],
    paper = ["#fff", "#f3f3f1", "#d7d8d6", "#a4a6a6"],
    ink = ["#404145", "#28292d", "#16171b", "#15161a"];
  const rows = [
    [-1, -2, 42, paper],
    [0, -2, 100, paper],
    [-2, -1, 42, paper],
    [-1, -1, 96, paper],
    [1, -2, 236, red],
    [0, -1, 155, ink],
    [-2, 0, 36, paper],
    [2, -2, 84, paper],
    [-1, 0, 74, paper],
    [1, -1, 138, paper],
    [0, 0, 131, red],
    [-2, 1, 35, paper],
    [2, -1, 63, paper],
    [-1, 1, 84, ink],
    [1, 0, 78, paper],
    [0, 1, 79, red],
    [2, 0, 40, paper],
    [-1, 2, 30, paper],
    [1, 1, 42, paper],
    [0, 2, 32, red],
  ];
  return (
    <svg className="structure" viewBox="0 0 600 506" aria-hidden="true">
      <defs>
        <radialGradient id="soft">
          <stop offset="55%" stopColor="white" />
          <stop offset="100%" stopColor="black" />
        </radialGradient>
        <mask id="fade">
          <rect width="600" height="506" fill="url(#soft)" />
        </mask>
      </defs>
      <g stroke="currentColor" strokeWidth=".8" opacity=".24" mask="url(#fade)">
        {Array.from({ length: 25 }, (_, n) => (
          <path
            key={n}
            d={`M0 ${n * 27 - 191}l600 312M0 ${n * 27 + 121}l600 -312`}
          />
        ))}
      </g>
      <g
        stroke="currentColor"
        strokeWidth="1"
        opacity=".45"
        strokeDasharray="4 5"
        fill="none"
      >
        <path d="M92 320V154l208-108 208 108v193M300 46v402M196 154v264M404 100v269" />
      </g>
      {rows.sort((a, b) => a[0] + a[1] - b[0] - b[1]).map((x) => block(...x))}
      <g fill="none" stroke="currentColor" strokeWidth="1" opacity=".68">
        <path d="M66 224l65-38h61m263 64 64-34h52M315 357v81l51 27" />
        <circle cx="192" cy="186" r="3" />
        <circle cx="455" cy="250" r="3" />
        <circle cx="315" cy="357" r="3" />
      </g>
      <g
        fill="currentColor"
        fontSize="11"
        letterSpacing="2"
        fontFamily="monospace"
      >
        <text x="32" y="244">
          IDEA
        </text>
        <text x="521" y="204">
          SCALE
        </text>
        <text x="377" y="470">
          BUILD
        </text>
      </g>
      <path
        stroke="#ed2d2b"
        strokeWidth="2.4"
        d="M82 102h14m-7-7v14m384 291h14m-7-7v14M540 87h14m-7-7v14"
      />
    </svg>
  );
}
function People({ join }) {
  return (
    <section className="people">
      <div className="split">
        <h2>Find your place in VIC</h2>
        <a href={join}>
          Join the network <ArrowUpRight />
        </a>
      </div>
      <div className="rolegrid">
        {people.map(([Icon, description], i) => {
          const [key, name] = Object.entries(roles)[i];
          return (
            <a
              className="rolecard card"
              key={name}
              href={join === "/register" ? join + "?role=" + key : join}
            >
              <div className="split">
                <Icon />
                <ArrowUpRight />
              </div>
              <h3>{name}</h3>
              <p>{description}</p>
            </a>
          );
        })}
      </div>
    </section>
  );
}
function GuestHelp() {
  const [note, setNote] = useState(""),
    [pending, setPending] = useState(false),
    [sent, setSent] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setPending(true);
    try {
      await api("help", Object.fromEntries(new FormData(e.currentTarget)));
      setSent(true);
      setNote("Your request reached the administrator inbox.");
    } catch (err) {
      setNote(err.message);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="card stack">
      <h2>Contact the team without signing in</h2>
      <p>
        For account access or privacy requests, include a reply address. Only
        administrators receive your message. Requests stay in their inbox for up
        to 90 days. Never include passwords, codes or confidential documents.
      </p>
      {!sent && (
        <form className="stack" onSubmit={submit}>
          <label>
            Reply email
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
            />
          </label>
          <label>
            How can we help?
            <textarea name="message" required minLength={12} maxLength={1200} />
          </label>
          <button className="primary" disabled={pending}>
            Send request
          </button>
        </form>
      )}
      <p role="status">{note}</p>
    </section>
  );
}
export default function Public({ page, session }) {
  const { user } = session,
    [open, set] = useState(false),
    [info, load] = useState(null),
    join = user ? "/dashboard" : session.registration ? "/register" : "/login";
  const nav = links.map(([href, l]) => (
    <a
      key={l}
      aria-current={page === href ? "page" : undefined}
      href={"/" + href}
    >
      {l}
    </a>
  ));
  const pageNumber = Number(new URLSearchParams(location.search).get("page"));
  const number =
    Number.isSafeInteger(pageNumber) && pageNumber >= 1 && pageNumber <= 1000000
      ? pageNumber
      : 1;
  const title =
    (page === "privacy"
      ? "Privacy"
      : page === "terms"
        ? "Terms of use"
        : null) || links.find((x) => x[0] === page)?.[1];
  useEffect(() => {
    if (page) document.title = (title || "Page unavailable") + " · VIC";
    if (["programs", "blogs"].includes(page))
      api("public?page=" + number)
        .then(load)
        .catch(() => load({ error: true }));
  }, []);
  const start = (
    <a href={join} className="button primary">
      {user ? "Workspace" : session.registration ? "Get started" : "Sign in"}{" "}
      <ArrowRight />
    </a>
  );
  const listings = info?.[page === "blogs" ? "articles" : "programs"];
  return (
    <div className="site">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="sitehead">
        <div className="wrap split">
          <Brand />
          <nav>{nav}</nav>
          <div className="actions">
            <Theme />
            {!user && session.registration && (
              <a className="loginlink" href="/login">
                Sign in
              </a>
            )}
            {start}
            <button
              aria-label="Open navigation"
              className="icon mobile"
              onClick={() => set(true)}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>
      {open && (
        <Modal drawer title="Explore VIC" close={() => set(false)}>
          <nav className="stack">
            {nav}
            {!user && session.registration && <a href="/login">Sign in</a>}
            {start}
          </nav>
        </Modal>
      )}
      <main id="main" className="wrap">
        {!page ? (
          <>
            <section className="hero">
              <div>
                <div className="kicker">
                  <span />
                  Virtual Incubation Center
                </div>
                <h1>
                  From first idea
                  <br />
                  <em>to market.</em>
                </h1>
                <p>
                  Build your startup with mentors, investors and research
                  partners. Manage applications, meetings and milestones in one
                  workspace.
                </p>
                <div className="actions">
                  {start}
                  <a href="/programs" className="button">
                    Explore programs
                  </a>
                </div>
              </div>
              <Structure />
            </section>
            <People join={join} />
          </>
        ) : title ? (
          <section className="inside">
            <div className="kicker">
              <span />
              VIC / {title}
            </div>
            <h1>
              {
                {
                  about: "A home for early ventures.",
                  ecosystem: "Meet the network.",
                  products: "Your venture workspace.",
                  programs: "Open programs",
                  blogs: "News and resources",
                  contact: "How can we help?",
                  privacy: "Your information",
                  terms: "Using VIC",
                }[page]
              }
            </h1>
            {page === "privacy" ? (
              <div className="stack">
                <h2>Accounts and workspaces</h2>
                <p>
                  VIC uses your name, email, role and profile to verify access,
                  match collaborators and administer programs. Profiles and
                  startup details may be visible to other members. Sessions use
                  cookies. Theme preferences use optional browser storage.
                </p>
                <h2>Records and sharing</h2>
                <p>
                  Applications and documents are available to authorized team
                  members and reviewers. Share pitch decks only with intended
                  recipients. Account deletion removes sign-in details and
                  uploaded PDFs. Historical submissions, professional records
                  and audit history may remain.
                </p>
                <p>
                  Use Account settings to update or delete an account. For data
                  questions or corrections,{" "}
                  <a href="/contact">contact the incubation team</a>.
                </p>
              </div>
            ) : page === "terms" ? (
              <div className="stack">
                <h2>Participation</h2>
                <p>
                  Provide accurate information, keep credentials private and
                  upload only material you have permission to share. Respect
                  confidentiality and disclose conflicts of interest. Misuse may
                  lead to suspension.
                </p>
                <h2>Programs and decisions</h2>
                <p>
                  Eligibility and deadlines vary by program. Registration does
                  not guarantee selection or funding. Participants arrange
                  agreements and payments separately.{" "}
                  <a href="/contact">Report a concern</a>.
                </p>
              </div>
            ) : page === "about" ? (
              <div className="stack">
                <p>
                  The Virtual Incubation Center brings founders, mentors,
                  researchers, industry partners and investors together. The
                  incubation team administers the network and reviews requests
                  for access.
                </p>
                <h2>How selection works</h2>
                <p>
                  Founders verify their email and submit a company profile.
                  Staff review startups. Other public roles need staff approval.
                  Check each program for its eligibility criteria and closing
                  date before applying.
                </p>
                <div className="actions">
                  <a className="button" href="/programs">
                    See open programs
                  </a>
                  <a href="/contact">Contact the team</a>
                </div>
              </div>
            ) : page === "ecosystem" ? (
              <People join={join} />
            ) : ["blogs", "programs"].includes(page) ? (
              !info ? (
                <p>Loading…</p>
              ) : info.error ? (
                <p role="alert">Unable to load listings.</p>
              ) : listings.length ? (
                <>
                  {" "}
                  {listings.map((r) => (
                    <article className="card record" key={r.id}>
                      <small>
                        {r.deadline
                          ? "Apply by " + date(r.deadline)
                          : date(r.created_at)}
                      </small>
                      <h2>{r.name || r.title}</h2>
                      <p>{r.description}</p>
                      {r.deadline && (
                        <a
                          href={
                            user?.role === "startup_founder"
                              ? "/dashboard/programs?program=" + r.id
                              : join === "/register"
                                ? join + "?role=startup_founder&program=" + r.id
                                : join === "/login"
                                  ? "/login?program=" + r.id
                                  : join
                          }
                        >
                          {join === "/register"
                            ? "Register to apply"
                            : join === "/login"
                              ? "Sign in"
                              : "Open workspace"}{" "}
                          <ArrowRight />
                        </a>
                      )}
                    </article>
                  ))}
                  <div className="actions">
                    {number > 1 && (
                      <a className="button" href={"?page=" + (number - 1)}>
                        Previous page
                      </a>
                    )}
                    <span>Page {number}</span>
                    {info.more[page] && (
                      <a className="button" href={"?page=" + (number + 1)}>
                        Next page
                      </a>
                    )}
                  </div>
                </>
              ) : number > 1 ? (
                <a href={"/" + page}>Return to first page</a>
              ) : (
                <Empty
                  title={
                    page === "blogs"
                      ? "No updates published yet"
                      : "No open programs today"
                  }
                  hint="New listings will appear here when published."
                />
              )
            ) : page === "contact" ? (
              <>
                <GuestHelp />
                <p>
                  Members can submit private requests to the incubation team
                  from Support in their workspace.
                </p>
                <div className="actions">
                  <a href="/dashboard/services" className="button primary">
                    Member support
                  </a>
                  <a href="/forgot" className="button">
                    Reset password
                  </a>
                  <a href="/resend" className="button">
                    Verify email
                  </a>
                </div>
              </>
            ) : (
              <>
                <p>
                  VIC connects startup teams with people who can help test an
                  idea, develop a product and bring it to customers.
                </p>
                <div className="rolegrid">
                  {[
                    [
                      "01",
                      "Set a direction",
                      "Register a company, share a pitch deck with selected investors and track your milestones.",
                    ],
                    [
                      "02",
                      "Work together",
                      "Find relevant mentors, explore research and respond to industry challenges.",
                    ],
                    [
                      "03",
                      "Review progress",
                      "Apply for programs, follow funding decisions and learn from structured feedback.",
                    ],
                  ].map(([n, t, d]) => (
                    <article key={t} className="rolecard card">
                      <small>{n}</small>
                      <h2>{t}</h2>
                      <p>{d}</p>
                    </article>
                  ))}
                </div>
                {start}
              </>
            )}
          </section>
        ) : (
          <section className="inside">
            <div className="kicker">404</div>
            <h1>We couldn’t find that page.</h1>
            <a href="/" className="button">
              Back to VIC
            </a>
          </section>
        )}
      </main>
      <footer className="wrap split">
        <Brand small />
        <div className="actions">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms of use</a>
        </div>
        <nav>{nav}</nav>
      </footer>
    </div>
  );
}
