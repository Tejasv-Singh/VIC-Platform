import { useState, useEffect, useRef } from "react";
import {
  Plus,
  ArrowRight,
  Download,
  LogOut,
  ArrowUpRight,
  Search,
} from "lucide-react";
import {
  api,
  Form,
  Empty,
  Loading,
  label,
  date,
  money,
  Badge,
  report,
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
  field,
  fields,
  profile,
  paths,
  catalog,
} from "../src/forms";
const creation = {
  startup: "Register startup",
  team: "Add team member",
  milestones: "Add milestone",
  projects: "New project",
  ip: "Add IP record",
  technologies: "List technology",
  problems: "Post challenge",
  funding: "New opportunity",
  programs: "Create program",
  events: "Create event",
  courses: "Create module",
  resources: "Add resource",
  articles: "Write article",
  services: "Request support",
  community: "Create post",
  circles: "Create circle",
  dataroom: "Upload document",
  meetings: "Schedule meeting",
  messages: "New message",
  partnerships: "Propose partnership",
};
const filters = {
  startups: ["sector", "stage"],
  mentors: ["industry"],
  investors: ["investment_stage"],
  deals: ["stage"],
  people: ["role"],
  members: ["role", "approval"],
  funding: ["sector", "status"],
  programs: ["status"],
  applications: ["kind", "status"],
  events: ["event_type"],
  courses: ["category"],
  resources: ["category"],
  technologies: ["category", "status"],
  problems: ["sector", "status"],
  sessions: ["status"],
  assignments: ["kind", "status"],
  services: ["status"],
  proposals: ["status"],
};
const hints = {
  members:
    "Check identity and role before approving access. Email ownership is confirmed by the member.",
  dataroom:
    "Upload a pitch deck or share individual PDFs with selected investors.",
  startup: "Manage company details and self-reported performance.",
  assignments: "Review assignments and declare conflicts before scoring.",
  technologies: "Browse technologies available for commercialization.",
  sessions: "Manage requests and follow up on completed sessions.",
  people: "Connect with verified members of the VIC network.",
  interests: "Follow investment introductions and respond to requests.",
  funding: "Discover funding sources and track requests in Applications.",
  messages: "Messages are visible only to participants.",
  deals: "Track your private investment pipeline.",
  applications: "Check submissions, funding requests and decisions.",
  meetings: "Meeting times use your local time zone.",
  team: "Team records describe your company. They do not grant platform access.",
  events: "Find workshops and reserve a place.",
  assessments: "Review scores and recommendations.",
  milestones: "Set targets and track completion.",
  services: "Request support from the incubation team.",
  audit: "The latest 500 recorded actions.",
  profile: "Help the right members find you.",
  programs: "Explore incubation opportunities and cohort deadlines.",
  notifications: "Recent updates from your workspace.",
  settings: "Manage your personal details and sign-in preferences.",
};
function Account({ user: u, session, refresh, edit, notify, show, logout }) {
  const secure =
    "password:password:Current_password" +
    (u.mfa ? " code:code:Current_authenticator_code" : "");
  const end = async (path, b) => {
    await api("auth/" + path, b);
    location.replace("/login");
  };
  function enroll() {
    edit(
      "Enable authenticator",
      secure,
      async (b) => {
        const data = await api("auth/otp/start", b);
        edit(
          "Confirm authenticator",
          "code:code:Six-digit_code",
          (b) => end("otp/enable", { ...b, challenge: data.challenge }),
          {
            button: "Enable and sign out",
            note: (
              <>
                Add this time-based key to your authenticator. Keep it private.
                <code>{data.secret}</code>
              </>
            ),
          },
        );
      },
      { button: "Get setup key" },
    );
  }
  return (
    <div className="panels">
      <article className="card stack">
        <h2>Personal information</h2>
        <p>
          {u.email} · {roles[u.role]}
        </p>
        <Form
          spec="settings"
          initial={u}
          submit={async (b) => {
            await api("auth/profile", b, "PUT");
            await refresh();
            notify("Profile updated");
          }}
        />
      </article>
      <div className="stack">
        <article className="card stack">
          <h2>Sign-in security</h2>
          <p>
            {u.mfa
              ? "Your authenticator is active."
              : "Add a second sign-in step with an authenticator app."}
          </p>
          <button
            onClick={() =>
              edit(
                "Change password",
                secure + " next:newpass:New_password",
                (b) => end("password", b),
                { button: "Change and sign out" },
              )
            }
          >
            Change password
          </button>
          {!u.mfa ? (
            <button onClick={enroll}>Enable authenticator</button>
          ) : (
            !staff.includes(u.role) && (
              <button
                onClick={() =>
                  edit(
                    "Disable authenticator",
                    secure,
                    (b) => end("otp/disable", b),
                    { button: "Disable and sign out" },
                  )
                }
              >
                Disable authenticator
              </button>
            )
          )}
          {session.providers.map((p) => {
            const connected = session.linked.includes(p),
              heading = (connected ? "Unlink " : "Link ") + label(p);
            return (
              <button
                key={p}
                onClick={() =>
                  edit(
                    heading,
                    secure,
                    async (b) => {
                      const result = await api(
                        "auth/oauth/" + (connected ? "unlink" : "link"),
                        { provider: p, ...b },
                      );
                      if (!connected) location.assign(result.url);
                      else {
                        show(null);
                        await refresh();
                        notify("Provider removed");
                      }
                    },
                    { button: heading },
                  )
                }
              >
                {heading}
              </button>
            );
          })}
          <button onClick={logout}>
            <LogOut />
            Sign out
          </button>
        </article>
        <article className="card stack">
          <h2>Account access</h2>
          <p>
            Deactivation requires a reviewer to restore access. Deletion removes
            sign-in, contact fields and uploaded PDFs. Historical submissions,
            professional records and audit history remain.
          </p>
          <div className="actions">
            {["deactivate", "delete"].map((action) => (
              <button
                key={action}
                className={action === "delete" ? "accent" : ""}
                onClick={() =>
                  edit(
                    label(action) + " account",
                    secure,
                    (b) => end("account", { ...b, action }),
                    {
                      button: label(action) + " account",
                      note:
                        action === "delete"
                          ? "Account deletion cannot be undone."
                          : "You will be signed out.",
                    },
                  )
                }
              >
                {label(action)}
              </button>
            ))}
          </div>
        </article>
      </div>
    </div>
  );
}
function Results({ items, filters = [], render, empty, extra, download }) {
  const [q, search] = useState(""),
    [selected, filter] = useState({}),
    [limit, more] = useState(20);
  const rows = items.filter(
    (r) =>
      Object.values(r).join(" ").toLowerCase().includes(q.toLowerCase()) &&
      Object.entries(selected).every(([k, v]) => !v || String(r[k]) === v),
  );
  return (
    <>
      <div className="toolbar">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Search this list"
            value={q}
            placeholder="Search this list"
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {filters.map((k) => (
          <select
            key={k}
            aria-label={"Filter by " + label(k)}
            value={selected[k] || ""}
            onChange={(e) => filter({ ...selected, [k]: e.target.value })}
          >
            <option value="">All · {label(k)}</option>
            {Array.from(
              new Set(items.map((r) => String(r[k] ?? "")).filter(Boolean)),
            ).map((v) => (
              <option value={v} key={v}>
                {roles[v] || label(v)}
              </option>
            ))}
          </select>
        ))}
        {extra}
        {download && rows.length > 0 && (
          <button onClick={() => report("records", rows)}>Export CSV</button>
        )}
      </div>
      {rows.length ? (
        <div className="stack">
          {rows.slice(0, limit).map((r, i) => (
            <article
              key={(r.kind || "") + ":" + (r.id ?? i)}
              className="card record"
            >
              {render(r)}
            </article>
          ))}
          {rows.length > limit && (
            <button onClick={() => more(limit + 20)}>Show more</button>
          )}
        </div>
      ) : items.length ? (
        <Empty
          title="No matches"
          hint="Change your search or clear a filter."
        />
      ) : (
        <Empty {...empty} />
      )}
    </>
  );
}
const facts = {
  startup:
    "sector stage founded_year team_size monthly_revenue total_funding customers",
  startups: "sector stage founder_name team_size",
  mentors: "expertise industry experience_years company availability rating",
  researchers:
    "department designation research_areas patents_count publications_count",
  investors:
    "investor_type investment_stage sectors_focus min_ticket max_ticket city",
  milestones: "target_date progress",
  members: "created_at",
  audit: "timestamp entity_id",
  sessions:
    "scheduled_at duration_mins platform notes feedback_rating feedback",
  meetings: "scheduled_at duration_mins",
  deals: "stage proposed_amount final_amount equity_percentage valuation notes",
  dataroom: "category file_size uploaded_at view_count",
  documents: "startup_name category file_size uploaded_at",
  programs:
    "program_type duration_months cohort_size benefits eligibility start_date end_date deadline",
  funding: "authority sector min_amount max_amount eligibility deadline",
  applications: "kind pitch amount_applied amount_approved submitted notes",
  events: "event_type start_date end_date location capacity registered_count",
  courses: "instructor category level duration_hours",
  resources: "category file_format",
  problems:
    "company_name problem_type sector deadline budget_range solutions_count",
  proposals: "applicant approach timeline budget_requested",
  ip: "ip_type application_number filing_date",
  technologies: "researcher category trl_level keywords use_cases valuation",
  transfers: "requester_name license_type",
  community: "created_at likes_count comments_count",
  circles: "member_count",
  services: "name priority service_type resolution_notes due_date",
  assignments: "kind sector stage pitch amount_applied evaluator conflict",
  assessments:
    "kind overall_score innovation_score market_score team_score technology_score revenue_score scalability_score remarks assessed_at",
  notifications: "created_at",
  messages: "created_at",
  system: "registration queue failed_mail",
};
const headings = {
  team: "position",
  members: "email",
  startups: "tagline",
  startup: "tagline",
  investors: "firm_name",
  mentors: "designation",
  researchers: "institution",
  people: "organization",
  proposals: "problem",
  sessions: "agenda",
  interests: "message",
  partnerships: "proposal",
  transfers: "terms",
  audit: "actor",
  assignments: "startup_name",
  meetings: "agenda",
  applications: "startup_name",
  assessments: "recommendation",
};
function Facts({ row, page }) {
  const cols = (facts[page] || "")
    .split(" ")
    .filter((k) => row[k] != null && row[k] !== "");
  if (!cols.length) return null;
  return (
    <dl>
      {cols.map((k) => (
        <div key={k}>
          <dt>
            {{ trl_level: "Readiness (TRL)", ip_type: "IP type" }[k] ||
              label(k)}
          </dt>
          <dd>
            {/^(min_amount|max_amount|min_ticket|max_ticket|amount_applied|amount_approved|valuation|monthly_revenue|total_funding|budget_requested|proposed_amount|final_amount)$/.test(
              k,
            )
              ? money(row[k])
              : /(date|_at|deadline|submitted|timestamp)$/.test(k)
                ? date(row[k])
                : String(row[k])}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export default function Section(ctx) {
  const {
    page: k,
    user: u,
    title,
    data,
    version,
    edit,
    confirm,
    mutate,
    notify,
    show,
    reload,
  } = ctx;
  const { startup: s } = data,
    management = staff.includes(u.role),
    founder = u.role === F;
  const [list, set] = useState(null),
    [err, error] = useState(""),
    [people, users] = useState([]),
    [pending, wait] = useState(false),
    [saved, toggle] = useState(false);
  const path =
    k === "milestones"
      ? "startups/" + s?.id + "/milestones"
      : k === "dataroom"
        ? "dataroom/" + s?.id
        : paths[k] || k;
  const lacks =
    founder && !s && ["team", "milestones", "dataroom", "ip"].includes(k);
  const canCreate =
    creation[k] &&
    (!catalog.includes(k) || management) &&
    (k !== "technologies" || u.role === R) &&
    (k !== "problems" || u.role === B) &&
    (k !== "startup" || !s);
  const noLoad = ["startup", "profile", "settings"].includes(k),
    auto = useRef(new URLSearchParams(location.search).get("create"));
  useEffect(() => {
    let live = true;
    error("");
    if (lacks || noLoad) return;
    const need =
      ["dataroom", "messages", "meetings", "partnerships"].includes(k) ||
      (management && ["applications", "startups"].includes(k));
    Promise.all([api(path), need ? api("people") : Promise.resolve([])])
      .then(([rows, persons]) => {
        if (live) {
          set(k === "dataroom" ? rows.documents : rows);
          users(persons);
        }
      })
      .catch((e) => {
        if (live) error(e.message);
      });
    return () => {
      live = false;
    };
  }, [version, path, lacks]);
  useEffect(() => {
    if (auto.current && canCreate && !lacks && (noLoad || list)) {
      auto.current = false;
      history.replaceState({}, "", location.pathname);
      create();
    }
  }, [list]);
  async function request(fn) {
    if (pending) return;
    wait(true);
    try {
      await fn();
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
    }
  }
  function action(title, route, spec, method = "POST", add = {}, options = {}) {
    edit(title, spec, (b) => mutate(route, { ...b, ...add }, method), {
      button: title,
      ...options,
    });
  }
  function assignment(row) {
    const choices = people.filter((m) => m.role === E);
    if (!choices.length) {
      notify("Approve an evaluator in Members first.");
      return;
    }
    action(
      "Assign evaluator",
      "assignments",
      "evaluation",
      "POST",
      { kind: row.kind || "startup", application_id: row.id },
      { people: choices },
    );
  }
  function create(row) {
    if (k === "dataroom") {
      edit(
        "Upload document",
        k,
        async ({ file, ...meta }) => {
          if (file.size > 8 * 1024 * 1024)
            throw Error("Choose a PDF under 8 MiB.");
          await mutate(
            path + "/documents?" + new URLSearchParams(meta),
            file,
            "POST",
            "Document uploaded",
          );
        },
        {
          button: "Upload PDF",
          note: "Documents stay private until you grant access.",
        },
      );
      return;
    }
    const targets = people.filter(
      (m) =>
        k !== "partnerships" ||
        (u.role === B ? [F, R].includes(m.role) : m.role === B),
    );
    if (
      ["messages", "meetings", "partnerships"].includes(k) &&
      !targets.length
    ) {
      notify("No eligible members are available yet.");
      return;
    }
    action(
      row ? "Edit " + title.toLowerCase() : creation[k],
      path + (row ? "/" + row.id : ""),
      k,
      row ? "PUT" : "POST",
      {},
      {
        initial: row || {},
        people: targets,
        note:
          k === "startup"
            ? "Changes to public details return your startup to review."
            : "",
        button: row ? "Save changes" : creation[k],
      },
    );
  }
  async function comments(r) {
    const route = "community/posts/" + r.id + "/comments",
      comments = await api(route);
    show({
      title: "Discussion",
      content: (
        <div className="stack">
          {comments.length ? (
            comments.map((c) => (
              <p key={c.id}>
                <b>{c.name}</b>
                <br />
                {c.content}
              </p>
            ))
          ) : (
            <p>Be the first to respond.</p>
          )}
          <Form
            spec="content:area:Comment"
            button="Post comment"
            submit={(b) => mutate(route, b)}
          />
        </div>
      ),
    });
  }
  function actions(r) {
    const controls = [],
      n = r.id;
    const btn = (txt, fn) =>
      controls.push(
        <button key={txt} disabled={pending} onClick={() => request(fn)}>
          {txt}
        </button>,
      );
    const ask = (txt, route, b = {}, method = "PUT", note = "") =>
      btn(txt, () => confirm(txt, () => mutate(route, b, method), note));
    const act = (txt, ...args) => btn(txt, () => action(txt, ...args));
    const link = (txt, url) => {
      if (/^https:\/\/[^\s]+$/i.test(url || ""))
        controls.push(
          <a key={txt} href={url} target="_blank" rel="noreferrer">
            {txt}
            <ArrowUpRight />
          </a>,
        );
    };
    const contact = (id, role) => {
      if (!id || u.id === id) return;
      act("Message", "messages", "body:area:Private_message", "POST", {
        recipient: id,
      });
      act("Meet", "meetings", fields("meetings").slice(1), "POST", {
        guest: id,
      });
      if (
        (u.role === B && [F, R].includes(role)) ||
        ([F, R].includes(u.role) && role === B)
      )
        act("Partner", "partnerships", "proposal:area", "POST", {
          recipient: id,
        });
    };
    if (
      (management && catalog.includes(k)) ||
      ["startup", "projects", "ip"].includes(k) ||
      (["technologies", "problems"].includes(k) && r.user_id === u.id)
    )
      btn("Edit", () => create(r));
    if (
      ["people", "startups", "mentors", "investors", "researchers"].includes(k)
    )
      contact(
        k === "people" ? n : r.user_id,
        k === "startups" ? F : k === "researchers" ? R : r.role,
      );
    link("Website", r.website);
    link("LinkedIn", r.linkedin_url);
    if (k === "team") ask("Remove member", "team/" + n, {}, "DELETE", r.name);
    if (k === "milestones")
      act(
        "Update progress",
        "startups/milestones/" + n,
        "progress:progress",
        "PUT",
        {},
        { initial: r },
      );
    if (k === "mentors" && r.is_available && s)
      act("Book session", "mentors/" + n + "/book", "sessions");
    if (k === "sessions") {
      const route = "mentors/sessions/" + n;
      if (r.status === "Pending" && u.role === M) {
        act("Confirm time", route + "/status", "meeting_link?:url", "PUT", {
          status: "Confirmed",
        });
        ask("Decline", route + "/status", { status: "Declined" });
      }
      if (r.status === "Confirmed") {
        link("Join meeting", r.meeting_link);
        if (u.role === M)
          act(
            "Complete session",
            route + "/status",
            "notes?:area:Private_mentor_notes",
            "PUT",
            { status: "Completed" },
          );
      }
      if (["Pending", "Confirmed"].includes(r.status))
        ask("Cancel session", route + "/status", { status: "Cancelled" });
      if (r.status === "Completed" && founder && !r.feedback_rating)
        act("Give feedback", route + "/feedback", "feedback", "PUT");
    }
    if (k === "meetings") {
      if (r.status === "Pending" && r.guest === u.id) {
        ask("Accept meeting", "meetings/" + n, { status: "Confirmed" });
        ask("Decline", "meetings/" + n, { status: "Declined" });
      }
      if (["Pending", "Confirmed"].includes(r.status))
        ask("Cancel meeting", "meetings/" + n, { status: "Cancelled" });
      if (r.status === "Confirmed") link("Join meeting", r.meeting_link);
    }
    if (k === "startups" && management) {
      act(
        "Review startup",
        "startups/" + n + "/status",
        "startup_status",
        "PUT",
      );
      btn("Assign evaluator", () => assignment(r));
    }
    if (k === "startups" && u.role === I) {
      btn(r.saved ? "Unsave" : "Save", () =>
        mutate("investors/saved/" + n, { saved: !r.saved }, "PUT"),
      );
      act("Add deal", "investors/deals", fields("deals").slice(1), "POST", {
        startup_id: n,
      });
    }
    if ((k === "startups" && u.role === I) || (k === "investors" && s))
      act(
        "Express interest",
        "investors/" + n + "/connect",
        "message:area:Introduction",
      );
    if (
      k === "interests" &&
      r.status === "Pending" &&
      (r.initiated_by || r.founder) !== u.id
    )
      act("Respond", "investors/interests/" + n, "decision", "PUT");
    if (k === "deals")
      act(
        "Update deal",
        "investors/deals/" + n,
        "dealUpdate",
        "PUT",
        {},
        { initial: r },
      );
    if (["documents", "dataroom"].includes(k)) {
      if (r.checksum)
        controls.push(
          <a
            key="file"
            className="button"
            href={"/api/documents/" + n + "/download"}
            download
          >
            <Download />
            PDF
          </a>,
        );
      if (k === "dataroom") {
        const targets = people.filter(
          (m) => m.role === I && !r.grants.some((g) => g.id === m.id),
        );
        if (r.checksum && targets.length)
          act(
            "Share document",
            "documents/" + n + "/access",
            "investor_id:person:Investor",
            "PUT",
            { grant: true },
            { people: targets },
          );
        for (const g of r.grants)
          ask("Revoke · " + g.name, "documents/" + n + "/access", {
            grant: false,
            investor_id: g.id,
          });
        ask(
          "Delete document",
          "dataroom/documents/" + n,
          {},
          "DELETE",
          "This removes the file and all sharing permissions.",
        );
      }
    }
    if (k === "funding") link("Official page", r.application_url);
    if (
      ["funding", "programs"].includes(k) &&
      s &&
      ["Open", "Closing Soon", "Closing soon", "Active"].includes(r.status) &&
      (!r.deadline || r.deadline >= new Date().toISOString().slice(0, 10))
    ) {
      const fund = k === "funding";
      act(
        "Apply",
        fund ? "funding/apply" : "programs/" + n + "/apply",
        fund
          ? "pitch:area:Your_plan amount_applied:money"
          : "pitch:area:Your_plan",
        "POST",
        fund ? { scheme_id: n } : {},
        { note: r.name, button: "Submit application" },
      );
    }
    if (k === "applications" && management) {
      const fund = r.kind === "funding";
      btn("Assign evaluator", () => assignment(r));
      act(
        "Record decision",
        (fund ? "funding/applications/" : "programs/enrollments/") + n,
        fund ? "fund_status" : "program_status",
        "PUT",
      );
    }
    if (k === "assignments" && u.role === E) {
      if (r.status === "Assigned") {
        ask(
          "Declare no conflict",
          "assignments/" + n + "/conflict",
          { conflict: false },
          "PUT",
          "I have no conflict of interest and can review this application independently.",
        );
        act(
          "Declare conflict",
          "assignments/" + n + "/conflict",
          "reason:area:Reason_for_recusal",
          "PUT",
          { conflict: true },
        );
      }
      if (r.status === "Cleared")
        act(
          "Evaluate",
          "assessments",
          "assessment",
          "POST",
          { assignment_id: n },
          {
            button: "Submit evaluation",
            note: "Innovation and team carry 20% each. Other criteria carry 15% each. The founder will see your scores and feedback. Submit once.",
          },
        );
    }
    if (k === "technologies" && (s || u.role === B) && r.status === "Available")
      act("Request transfer", "technologies/" + n + "/license", "transfers");
    if (k === "transfers" && u.role === R && r.status === "Negotiating")
      act("Respond", "transfers/" + n, "decision", "PUT");
    if (
      k === "problems" &&
      (s || u.role === R) &&
      r.status === "Open" &&
      r.deadline >= new Date().toISOString().slice(0, 10)
    )
      act("Send proposal", "problems/" + n + "/solutions", "proposals");
    if (k === "proposals" && u.role === B)
      act(
        "Review proposal",
        "problems/solutions/" + n + "/status",
        "proposal_status",
        "PUT",
      );
    if (k === "partnerships" && r.recipient === u.id && r.status === "Pending")
      act("Respond", "partnerships/" + n, "decision", "PUT");
    if (k === "services" && management)
      act("Update request", "services/" + n, "service_status", "PUT");
    if (
      k === "members" &&
      u.id !== n &&
      (u.role === A || !staff.includes(r.role))
    ) {
      const route = "admin/users/" + n + "/status";
      if (r.verified) {
        if (u.role === A)
          act(
            "Review access",
            route,
            [
              field("role", "select", "Approved role", {
                items: Object.entries(roles),
              }),
            ],
            "PUT",
            { action: "approved" },
            {
              initial: r,
              button: "Approve access",
              note: "Verify the person and position first. This ends their active sessions.",
            },
          );
        else if (r.approval !== "approved")
          ask("Approve", route, { action: "approved" });
      }
      if (r.approval === "approved")
        ask(
          "Deactivate",
          route,
          { action: "disabled" },
          "PUT",
          "Revoke this member’s access?",
        );
      if (r.approval === "pending")
        ask(
          "Reject",
          route,
          { action: "rejected" },
          "PUT",
          "Decline this request?",
        );
    }
    if (k === "community") {
      btn("Toggle like", () => mutate("community/posts/" + n + "/like", {}));
      btn("Discussion", () => comments(r));
      if (r.user_id === u.id || management)
        ask(
          "Delete post",
          "community/posts/" + n,
          {},
          "DELETE",
          "Comments will also be removed.",
        );
    }
    if (k === "circles") {
      if (!r.joined)
        ask("Join circle", "community/circles/" + n + "/join", {}, "POST");
      else
        btn("View members", async () => {
          const rows = await api("community/circles/" + n + "/members");
          show({
            title: r.name,
            content: rows.map((m) => (
              <div className="row" key={m.id}>
                {m.name}
                <Badge>{roles[m.role]}</Badge>
              </div>
            )),
          });
        });
    }
    if (k === "events") {
      if (r.joined)
        ask("Cancel registration", "events/" + n + "/register", {}, "DELETE");
      else if (
        r.status === "Upcoming" &&
        new Date(r.start_date) > new Date() &&
        r.registered_count < r.capacity
      )
        ask("Register", "events/" + n + "/register", {}, "POST", r.title);
    }
    if (k === "courses") {
      if (r.joined)
        act(
          "Open module",
          "courses/" + n + "/progress",
          "progress:progress:Progress_(%)",
          "PUT",
          {},
          {
            initial: r,
            note: <p className="preserve">{r.lesson || r.description}</p>,
            button: "Save progress",
          },
        );
      else ask("Enroll", "courses/" + n + "/enroll", {}, "POST", r.title);
    }
    if (k === "resources" && r.file_url)
      btn("Open resource", async () => {
        const { url } = await api("resources/" + n + "/download", {});
        location.assign(url);
      });
    if (k === "messages" && r.sender !== u.id)
      act("Reply", "messages", "body:area:Message", "POST", {
        recipient: r.sender,
      });
    if (k === "notifications" && !r.is_read)
      btn("Mark read", () =>
        mutate("auth/notifications/" + n + "/read", {}, "PUT"),
      );
    return controls.length ? <div className="actions">{controls}</div> : null;
  }
  function render(r) {
    const heading =
      k === "messages"
        ? u.id === r.sender
          ? "To " + r.to_name
          : "From " + r.from_name
        : k === "partnerships"
          ? r.partner + " & " + r.applicant
          : k === "meetings"
            ? r.sender + " & " + r.recipient
            : k === "sessions"
              ? founder
                ? r.mentor_name
                : r.startup_name
              : k === "interests"
                ? founder
                  ? r.investor_name
                  : r.startup_name
                : k === "audit"
                  ? r.action
                  : k === "assignments"
                    ? r.title || "Startup review"
                    : r.title || r.name || r.startup_name;
    const text =
      r[headings[k]] ||
      r.content ||
      r.body ||
      r.description ||
      r.bio ||
      (k === "notifications" && r.message);
    return (
      <>
        <div className="split">
          <h2>{heading}</h2>
          <div className="actions">
            {r.match > 0 && <Badge>Profile match</Badge>}
            {r.role && <Badge>{roles[r.role]}</Badge>}
            <Badge>{r.status || r.approval || r.post_type}</Badge>
            {k === "members" && (
              <Badge>{r.verified ? "Email verified" : "Unverified"}</Badge>
            )}
            {k === "mentors" && (
              <Badge>{r.is_available ? "Available" : "Away"}</Badge>
            )}
            {k === "articles" && (
              <Badge>{r.published ? "Published" : "Draft"}</Badge>
            )}
            {k === "notifications" && !r.is_read && <Badge>Unread</Badge>}
            {r.saved && <Badge>Saved</Badge>}
          </div>
        </div>
        {text && <p>{text}</p>}
        {["startup", "startups", "assignments"].includes(k) &&
          r.description &&
          text !== r.description && <p>{r.description}</p>}
        {r.bio && r.bio !== text && <p>{r.bio}</p>}
        {k === "dataroom" && !r.checksum && (
          <p>Legacy metadata only. Upload the original PDF to share it.</p>
        )}
        {k === "dataroom" && r.checksum && (
          <small>
            {r.grants.length
              ? "Shared with " + r.grants.map((g) => g.name).join(", ")
              : "Private"}
          </small>
        )}
        {["milestones", "courses"].includes(k) && (
          <progress value={r.progress} max="100" aria-label="Progress" />
        )}
        <Facts row={r} page={k} />
        {actions(r)}
      </>
    );
  }
  const group = profile[u.role];
  const heading = (
    <div className="heading split">
      <div>
        <h1>{title}</h1>
        {hints[k] && <p>{hints[k]}</p>}
      </div>
      {canCreate && !lacks && (
        <button className="primary" onClick={() => create()}>
          <Plus />
          {creation[k]}
        </button>
      )}
    </div>
  );
  if (lacks)
    return (
      <>
        {heading}
        <Empty
          title="Register your company first"
          hint={
            <a href="/dashboard/startup">
              Go to My startup <ArrowRight />
            </a>
          }
        />
      </>
    );
  if (k === "settings")
    return (
      <>
        {heading}
        <Account {...ctx} />
      </>
    );
  if (k === "profile")
    return (
      <>
        {heading}
        <article className="card narrow">
          <Form
            initial={data.profile}
            spec={group}
            submit={(b) => mutate(group + "/profile", b, "PUT")}
          />
        </article>
      </>
    );
  if (k === "startup")
    return (
      <>
        {heading}
        {s ? (
          <article className="card record">{render(s)}</article>
        ) : (
          <Empty
            title="Add your first startup"
            hint="Register a venture to unlock milestones, documents and applications."
          />
        )}
      </>
    );
  if (err)
    return (
      <>
        {heading}
        <div className="error" role="alert">
          {err}
          <button onClick={reload}>Try again</button>
        </div>
      </>
    );
  if (!list) return <Loading />;
  if (k === "system")
    return (
      <>
        {heading}
        <article className="card narrow stack">
          <h2>Registration and delivery</h2>
          <Facts row={list} page={k} />
          {u.role === A && (
            <Form
              initial={list}
              spec="registration:open,closed"
              submit={(b) => mutate("admin/settings", b, "PUT")}
            />
          )}
        </article>
      </>
    );
  const showSaved = k === "startups" && u.role === I;
  return (
    <>
      {heading}
      {founder &&
        !s &&
        [
          "programs",
          "funding",
          "mentors",
          "investors",
          "technologies",
          "problems",
        ].includes(k) && (
          <p className="hint">
            <a href="/dashboard/startup">Register your startup</a> to submit
            requests.
          </p>
        )}
      <Results
        items={
          saved
            ? list.filter((x) => x.saved)
            : k === "programs" &&
                new URLSearchParams(location.search).has("program")
              ? [...list].sort((a, b) => {
                  const id = Number(
                    new URLSearchParams(location.search).get("program"),
                  );
                  return Number(b.id === id) - Number(a.id === id);
                })
              : list
        }
        filters={filters[k]}
        render={render}
        download={
          management ||
          [
            "applications",
            "deals",
            "assignments",
            "assessments",
            "milestones",
          ].includes(k)
        }
        extra={
          showSaved && (
            <label className="check">
              <input
                type="checkbox"
                checked={saved}
                onChange={(e) => toggle(e.target.checked)}
              />
              Saved only
            </label>
          )
        }
        empty={{
          title: saved
            ? "No saved startups"
            : "No " + title.toLowerCase() + " yet",
          hint: canCreate
            ? "Use “" + creation[k] + "” to get started."
            : "New records available to you will appear here.",
        }}
      />
    </>
  );
}
