import { useEffect, useState, lazy, Suspense, useRef } from "react";
import {
  LayoutDashboard,
  Building2,
  Users,
  Flag,
  FolderLock,
  CalendarDays,
  HandCoins,
  GraduationCap,
  BookOpen,
  Handshake,
  FlaskConical,
  FileCheck,
  FileText,
  MessagesSquare,
  Search,
  ContactRound,
  Settings,
  Target,
  Newspaper,
  Layers,
  Shield,
  ClipboardList,
  Bell,
  LifeBuoy,
  Network,
  LogOut,
  Menu,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Check,
  Download,
  PanelLeft,
  Clock,
  Activity,
  CalendarCheck,
  MessageSquare,
  FileBadge,
  Landmark,
} from "lucide-react";
import {
  Brand,
  Theme,
  api,
  Loading,
  Empty,
  Modal,
  Form,
  report,
  date,
  money,
  label,
} from "./common";
import {
  roles,
  F,
  M,
  I,
  R,
  B,
  E,
  A,
  H,
  staff,
  menus,
  common,
} from "../src/forms";
const Section = lazy(() => import("./sections"));
const pages = {
  overview: ["Overview", LayoutDashboard],
  startup: ["My startup", Building2],
  team: ["Team", Users],
  milestones: ["Milestones", Flag],
  dataroom: ["Data room", FolderLock],
  profile: ["Professional profile", ContactRound],
  mentors: ["Find a mentor", Users],
  sessions: ["Mentor sessions", CalendarCheck],
  investors: ["Investors", Landmark],
  interests: ["Introductions", Handshake],
  startups: ["Startups", Building2],
  deals: ["Deal pipeline", Layers],
  documents: ["Shared documents", FolderLock],
  researchers: ["Researchers", FlaskConical],
  projects: ["My projects", ClipboardList],
  ip: ["IP records", FileBadge],
  technologies: ["Technology market", FlaskConical],
  transfers: ["Transfer requests", ArrowUpRight],
  problems: ["Challenges", Target],
  proposals: ["Proposals", FileText],
  partnerships: ["Partnerships", Handshake],
  programs: ["Programs", GraduationCap],
  funding: ["Funding", HandCoins],
  applications: ["Applications", FileText],
  assignments: ["Review queue", ClipboardList],
  assessments: ["Evaluations", FileCheck],
  members: ["Members", Users],
  audit: ["Activity log", Activity],
  system: ["System settings", Shield],
  articles: ["News", Newspaper],
  people: ["Directory", ContactRound],
  meetings: ["Meetings", CalendarDays],
  messages: ["Messages", MessageSquare],
  community: ["Community", MessagesSquare],
  circles: ["Circles", Network],
  courses: ["Learning", GraduationCap],
  events: ["Events", CalendarDays],
  resources: ["Resources", BookOpen],
  services: ["Support", LifeBuoy],
  notifications: ["Notifications", Bell],
  settings: ["Account settings", Settings],
};
const action = {
  [F]: ["milestones", "Add milestone"],
  [M]: ["sessions", "View requests"],
  [I]: ["startups", "Find startups"],
  [R]: ["projects", "New project"],
  [B]: ["problems", "Post challenge"],
  [E]: ["assignments", "Review queue"],
  [H]: ["applications", "Applications"],
  [A]: ["members", "Manage members"],
};
const description = {
  startup_founder: "Track your venture, applications and upcoming milestones.",
  mentor: "Manage mentoring requests and follow up with founders.",
  investor: "Review your saved startups, introductions and deal pipeline.",
  researcher: "Track your projects and opportunities for technology transfer.",
  industry: "Manage challenges, proposals and research partnerships.",
  evaluator: "Review assigned applications and track your decisions.",
  institutional_head: "Monitor incubation activity and coordinate reviews.",
  admin: "Manage member access and monitor platform activity.",
};
const href = (id) => "/dashboard" + (id === "overview" ? "" : "/" + id);
function Chart({ series, global }) {
  const [days, range] = useState(7),
    [selected, select] = useState(null);
  const points = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() - (days - i - 1) * 86400000),
      day = d.toISOString().slice(0, 10);
    return {
      day,
      total: series.find((r) => r.day === day)?.total || 0,
      short: d.toLocaleDateString("en-GB", {
        timeZone: "UTC",
        ...(days === 7
          ? { weekday: "short" }
          : { day: "numeric", month: "short" }),
      }),
    };
  });
  const max = Math.max(
      4,
      Math.ceil(Math.max(...points.map((r) => r.total)) / 4) * 4,
    ),
    total = points.reduce((x, r) => x + r.total, 0);
  const xy = points.map(({ total }, i) => [
    32 + (i * 516) / (days - 1),
    156 - (total / max) * 136,
  ]);
  const d = "M" + xy.map((pair) => pair.join(",")).join(" L"),
    show = selected ?? days - 1;
  return (
    <article className="card chart">
      <div className="split">
        <h2>{global ? "Network activity" : "Your activity"}</h2>
        <select
          aria-label="Activity period"
          value={days}
          onChange={(e) => {
            select(null);
            range(+e.target.value);
          }}
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
      </div>
      <div className="volume">
        <strong>{total}</strong> recorded actions
      </div>
      <svg
        viewBox="0 0 574 185"
        role="img"
        aria-label={"Daily recorded actions over " + days + " days"}
        onMouseLeave={() => select(null)}
      >
        <defs>
          <linearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#ee312d" stopOpacity=".18" />
            <stop offset="1" stopColor="#ee312d" stopOpacity=".01" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <text x="0" y={160 - i * 34}>
              {(i * max) / 4}
            </text>
            <path
              d={`M32 ${156 - i * 34}h516`}
              stroke="currentColor"
              opacity=".18"
              strokeDasharray="4 4"
            />
          </g>
        ))}
        <path d={d + " L548 156 L32 156Z"} fill="url(#shade)" />
        <path
          d={d}
          stroke="#e93232"
          fill="none"
          strokeLinejoin="round"
          strokeWidth="3"
        />
        {xy.map(([x, y], i) => (
          <g key={i}>
            {(days === 7 || i % 6 === 0 || i === days - 1) && (
              <text x={x} y={181} textAnchor="middle">
                {points[i].short}
              </text>
            )}
            <circle
              cx={x}
              cy={y}
              r={show === i ? 5 : days === 7 ? 3 : 1}
              fill="#ea3232"
            />
            <rect
              x={x - 258 / (days - 1)}
              y="0"
              width={516 / (days - 1)}
              height="160"
              fill="transparent"
              onMouseEnter={() => select(i)}
              onClick={() => select(i)}
            />
          </g>
        ))}
      </svg>
      <div className="split">
        <small>
          {date(points[show].day)} UTC · {points[show].total} actions
        </small>
        <button className="textbtn" onClick={() => report("activity", points)}>
          CSV <Download />
        </button>
      </div>
      <details>
        <summary>Daily values</summary>
        {points.map((r) => (
          <p key={r.day}>
            {date(r.day)} · {r.total}
          </p>
        ))}
      </details>
    </article>
  );
}
function readable(s) {
  const verbs = { POST: "Added", PUT: "Updated", DELETE: "Removed" },
    [method, path] = s.split(" ");
  if (!Object.hasOwn(verbs, method)) return s;
  return (
    verbs[method] +
    " " +
    path
      .split("/")
      .filter((x) => x && !x.startsWith(":"))
      .join(" · ")
      .replaceAll("-", " ")
  );
}
function Overview({ user, data, go }) {
  const { metrics, series, notifications, startup, tasks, recent, breakdown } =
    data;
  const isStaff = staff.includes(user.role),
    [target, cta] =
      user.role === F && !startup
        ? ["startup", "Register startup"]
        : action[user.role];
  return (
    <>
      <div className="heading split">
        <div>
          <h1>Welcome back, {user.name.split(" ")[0]}</h1>
          <p>{description[user.role]}</p>
        </div>
        <button
          className="primary"
          onClick={() => go(target, [F, R, B].includes(user.role))}
        >
          {[F, B, R].includes(user.role) ? <Plus /> : <ArrowRight />}
          {cta}
        </button>
      </div>
      <div className="metrics">
        {metrics.map(({ label, value, to }) => {
          const Icon = pages[to][1];
          return (
            <button key={label} className="card metric" onClick={() => go(to)}>
              <span className="metricicon">
                <Icon />
              </span>
              <span>{label}</span>
              <strong>{value}</strong>
              <ArrowUpRight className="out" />
            </button>
          );
        })}
      </div>
      <div className="panels">
        <div className="stack">
          <Chart series={series} global={isStaff} />
          {startup && (
            <article className="card">
              <div className="split">
                <h2>Venture performance</h2>
                <a href={href("startup")}>
                  {startup.name} <ArrowRight />
                </a>
              </div>
              <div className="figures">
                {[
                  ["Monthly revenue", money(startup.monthly_revenue)],
                  ["Funding raised", money(startup.total_funding)],
                  ["Customers", startup.customers],
                ].map(([t, v]) => (
                  <div key={t}>
                    <small>{t}</small>
                    <h3>{v}</h3>
                  </div>
                ))}
              </div>
              <small>Reported on the startup profile</small>
            </article>
          )}
          {breakdown.length > 0 && (
            <article className="card">
              <h2>{isStaff ? "Startups by sector" : "Portfolio by stage"}</h2>
              {breakdown.map((b) => (
                <div className="row" key={b.label}>
                  <span>{b.label || "Other"}</span>
                  <b>
                    {b.value}
                    {!isStaff ? " · " + money(b.amount) : ""}
                  </b>
                </div>
              ))}
            </article>
          )}
          <article className="card">
            <div className="split">
              <h2>Recent activity</h2>
              {isStaff && (
                <a href={href("audit")}>
                  View log <ArrowRight />
                </a>
              )}
            </div>
            {recent.length ? (
              recent.map((a, i) => (
                <div className="row" key={i}>
                  <Clock />
                  <div className="grow">
                    {readable(a.action)}
                    {isStaff && <small>{a.name}</small>}
                  </div>
                  <small>{date(a.timestamp)}</small>
                </div>
              ))
            ) : (
              <Empty />
            )}
          </article>
        </div>
        <div className="stack">
          {tasks.length > 0 ? (
            <article className="card">
              <div className="split">
                <h2>Startup checklist</h2>
                <b className="accent">
                  {tasks.filter((t) => t.done).length} / 5
                </b>
              </div>
              <progress
                aria-label="Startup checklist"
                value={tasks.filter((t) => t.done).length}
                max="5"
              />
              {tasks.map((t) => (
                <a className="row jump" key={t.title} href={href(t.to)}>
                  <span className={t.done ? "tick done" : "tick"}>
                    {t.done && <Check />}
                  </span>
                  <span className="grow">{t.title}</span>
                  <ChevronRight />
                </a>
              ))}
            </article>
          ) : (
            <article className="card">
              <h2>Quick actions</h2>
              {[
                ...new Set([
                  ...menus[user.role].split(" ").slice(0, 3),
                  "meetings",
                  "messages",
                ]),
              ].map((k) => {
                const [title, Icon] = pages[k];
                return (
                  <a className="row jump" key={k} href={href(k)}>
                    <Icon />
                    <span className="grow">{title}</span>
                    <ChevronRight />
                  </a>
                );
              })}
            </article>
          )}
          <article className="card">
            <div className="split">
              <h2>Notifications</h2>
              <a href={href("notifications")}>
                View all <ArrowRight />
              </a>
            </div>
            {notifications.length ? (
              notifications.map((n) => (
                <a className="row" href={href("notifications")} key={n.id}>
                  <span className="dot" />
                  <span className="grow">
                    {n.title}
                    <small>{n.message}</small>
                  </span>
                </a>
              ))
            ) : (
              <Empty
                title="You’re up to date"
                hint="New requests and updates appear here."
              />
            )}
          </article>
        </div>
      </div>
    </>
  );
}
export default function Workspace({ session, refresh }) {
  const { user } = session;
  const [drawer, open] = useState(false),
    [compact, collapse] = useState(false),
    [modal, show] = useState(null),
    [toast, setToast] = useState(""),
    [error, setError] = useState(""),
    [data, setData] = useState(null),
    [version, bump] = useState(0),
    [search, setSearch] = useState("");
  const [page, setPage] = useState(
      location.pathname.split("/")[2] || "overview",
    ),
    timer = useRef();
  const groups = [
    ["Workspace", "overview " + menus[user.role]],
    ["Network", common],
  ];
  const allowed = [
    ...groups.flatMap((x) => x[1].split(" ")),
    "settings",
    "notifications",
  ];
  const can = allowed.includes(page),
    title = can ? pages[page][0] : "Unavailable";
  const notify = (t) => {
    setToast(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 4000);
  };
  const go = (id, create = false) => {
    history.pushState({}, "", href(id) + (create ? "?create=1" : ""));
    setPage(id);
    open(false);
    setSearch("");
    show(null);
    window.scrollTo(0, 0);
  };
  useEffect(() => {
    document.title = title + " · VIC";
    const back = () => {
      setPage(location.pathname.split("/")[2] || "overview");
      show(null);
      open(false);
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [page]);
  useEffect(() => {
    let live = true;
    api("dashboard")
      .then((x) => {
        if (live) {
          setData(x);
          setError("");
        }
      })
      .catch((e) => setError(e.message));
    return () => {
      live = false;
    };
  }, [version]);
  const reload = () => bump((v) => v + 1);
  async function mutate(
    path,
    body = {},
    method = "POST",
    message = "Changes saved",
  ) {
    const r = await api(path, body, method);
    show(null);
    notify(message);
    reload();
    return r;
  }
  const edit = (title, spec, submit, extra = {}) =>
    show({ title, spec, submit, ...extra });
  const confirm = (title, fn, note = "") =>
    edit(title, [], fn, { button: title, note });
  const logout = () =>
    api("auth/logout", {})
      .then(() => location.replace("/login"))
      .catch((e) => notify(e.message));
  function link(k) {
    const [name, Icon] = pages[k];
    return (
      <a
        href={href(k)}
        key={k}
        title={name}
        aria-label={name}
        aria-current={page === k ? "page" : undefined}
        onClick={(e) => {
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            go(k);
          }
        }}
      >
        <Icon />
        <span>{name}</span>
      </a>
    );
  }
  const navigation = (
    <>
      <div className="navtop">
        <Brand small />
        <button
          aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
          className="icon"
          onClick={() => collapse(!compact)}
        >
          <PanelLeft />
        </button>
      </div>
      <nav className="sidenav" aria-label="Workspace">
        {groups.map(([heading, ids]) => (
          <div key={heading}>
            <h3>{heading}</h3>
            {ids.split(" ").map(link)}
          </div>
        ))}
      </nav>
      <div className="navend">
        {link("settings")}
        <button
          className="logout"
          title="Sign out"
          aria-label="Sign out"
          onClick={logout}
        >
          <LogOut />
          <span>Sign out</span>
        </button>
      </div>
    </>
  );
  const ctx = {
    user,
    session,
    refresh,
    go,
    page,
    data,
    edit,
    confirm,
    mutate,
    show,
    notify,
    reload,
    version,
    title,
    logout,
  };
  return (
    <div className={"workspace " + (compact ? "compact" : "")}>
      <a href="#main" className="skip">
        Skip to content
      </a>
      <aside className="sidebar">{navigation}</aside>
      {drawer && (
        <Modal drawer title="Navigation" close={() => open(false)}>
          {navigation}
        </Modal>
      )}
      <div className="workarea">
        <header className="topbar">
          <button
            className="icon mobile"
            aria-label="Open navigation"
            aria-expanded={drawer}
            onClick={() => open(true)}
          >
            <Menu />
          </button>
          <div className="breadcrumb">
            <span>
              {roles[user.role]} <ChevronRight />
            </span>
            {title}
          </div>
          <div className="actions">
            <button
              className="icon"
              aria-label="Find a page"
              onClick={() => show({ title: "Find a page", finder: true })}
            >
              <Search />
            </button>
            <Theme />
            <button
              aria-label="Notifications"
              className="icon bell"
              onClick={() => go("notifications")}
            >
              <Bell />
              {data?.notifications.length > 0 && <i />}
            </button>
            <button
              className="identity"
              title="Account settings"
              onClick={() => go("settings")}
            >
              <span className="sr-only">Account settings for {user.name} </span>
              <span className="avatar">
                {user.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((x) => x[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span>
                {user.name}
                <small>{roles[user.role]}</small>
              </span>
            </button>
          </div>
        </header>
        <main className="content" id="main">
          {error ? (
            <div className="error" role="alert">
              {error}
              <button onClick={reload}>Reload</button>
            </div>
          ) : !data ? (
            <Loading />
          ) : !can ? (
            <Empty
              title="This page isn’t available"
              hint={<a href="/dashboard">Return to overview</a>}
            />
          ) : page === "overview" ? (
            <Overview {...ctx} />
          ) : (
            <Suspense fallback={<Loading />}>
              <Section key={page} {...ctx} />
            </Suspense>
          )}
        </main>
      </div>
      {modal && (
        <Modal title={modal.title} close={() => show(null)}>
          {modal.finder ? (
            <div className="finder stack">
              <label>
                Search your workspace
                <input
                  type="search"
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              {allowed
                .filter((k) =>
                  pages[k][0].toLowerCase().includes(search.toLowerCase()),
                )
                .map(link)}
            </div>
          ) : (
            modal.content || (
              <>
                {modal.note && <div className="hint">{modal.note}</div>}
                <Form key={modal.title} {...modal} />
              </>
            )
          )}
        </Modal>
      )}
      <div role="status" aria-live="polite" className={toast ? "toast" : "sr"}>
        {toast}
      </div>
    </div>
  );
}
