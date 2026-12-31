// Shared, presentation-only form definitions. The API independently validates every field.
const F = "startup_founder",
  M = "mentor",
  I = "investor",
  R = "researcher",
  B = "industry",
  E = "evaluator",
  H = "institutional_head",
  A = "admin";
const roles = {
  [F]: "Startup founder",
  [M]: "Mentor",
  [I]: "Investor",
  [R]: "Researcher",
  [B]: "Industry partner",
  [E]: "Evaluator",
  [H]: "Institutional head",
  [A]: "Administrator",
};
const staff = [H, A],
  profile = { [M]: "mentors", [I]: "investors", [R]: "researchers" };
const catalog = [
  "programs",
  "funding",
  "events",
  "courses",
  "articles",
  "resources",
];
const admin =
  "members startups applications assignments assessments programs funding articles audit system";
const menus = {
  [F]: "startup team milestones dataroom programs funding applications assessments mentors sessions investors interests ip technologies transfers problems proposals partnerships",
  [M]: "sessions profile startups",
  [I]: "startups deals interests documents profile",
  [R]: "projects technologies ip transfers problems proposals partnerships profile startups",
  [B]: "problems proposals partnerships startups researchers technologies transfers",
  [E]: "assignments assessments",
  [A]: admin,
  [H]: admin,
};
const common =
  "meetings messages people community circles events courses resources services";
const paths = {
  startup: "startups",
  funding: "funding/schemes",
  members: "admin/users",
  audit: "admin/audit-logs",
  system: "admin/settings",
  community: "community/posts",
  circles: "community/circles",
  sessions: "mentors/my/sessions",
  deals: "investors/my/deals",
  interests: "investors/my/interests",
  ip: "technologies/my/ip",
  notifications: "auth/notifications",
};
function field(key, type = "text", title, options = {}) {
  const optional = key.endsWith("?"),
    name = key.replace("?", "");
  return {
    name,
    type,
    title:
      title || name.replaceAll("_", " ").replace(/^./, (s) => s.toUpperCase()),
    optional,
    ...options,
  };
}
const build = (s) =>
  s.split(" ").map((v) => {
    const [key, t, title] = v.split(":");
    return field(key, t, title?.replaceAll("_", " "));
  });
const forms = {
  startup:
    "name sector stage:Idea,Prototype,MVP,Early-Revenue,Growth,Scale tagline? description?:area website?:url founded_year?:year team_size?:integer monthly_revenue?:money total_funding?:money customers?:integer",
  team: "name position",
  milestones: "title description?:area target_date:date progress:progress",
  mentors:
    "expertise industry? experience_years?:integer company? designation? bio?:area is_available:checkbox:Available_for_sessions availability?:text:Hours_and_time_zone linkedin_url?:url",
  investors:
    "firm_name investor_type? investment_stage sectors_focus min_ticket:money max_ticket:money city? bio?:area website?:url",
  researchers:
    "institution department? designation? research_areas patents_count?:integer publications_count?:integer bio?:area",
  sessions:
    "scheduled_at:datetime-local duration_mins:minutes platform? agenda:area",
  meetings:
    "guest:person scheduled_at:datetime-local duration_mins:minutes agenda:area meeting_link?:url",
  deals:
    "startup_id:id proposed_amount:money equity_percentage?:percent valuation?:money notes?:area",
  dealUpdate:
    "stage:Discovery,Diligence,Negotiation,Invested,Passed final_amount?:money notes?:area",
  projects:
    "title description:area status:Planning,In-progress,Completed,Seeking-partners",
  ip: "title ip_type application_number? filing_date?:date status description?:area",
  technologies:
    "title category description:area keywords? trl_level:trl:Readiness_level_(1–9) use_cases?:area valuation?:money status:Available,In-development,Licensed",
  transfers: "license_type terms:area",
  problems:
    "company_name problem_type:Innovation-challenge,Problem-statement title sector description:area budget_range? deadline:date status:Open,Closed",
  proposals:
    "title description:area approach?:area timeline? budget_requested?:money",
  partnerships: "recipient:person proposal:area",
  funding:
    "name authority sector? scheme_type? description:area min_amount:money max_amount:money deadline:date eligibility?:area application_url?:url status:Open,Closing-soon,Closed",
  programs:
    "name program_type description:area duration_months:id cohort_size:id benefits?:area eligibility?:area deadline:date start_date:date end_date?:date status:Active,Closed",
  events:
    "title event_type description:area start_date:datetime-local end_date?:datetime-local location capacity:id status:Upcoming,Cancelled,Completed",
  courses:
    "title description:area category level duration_hours:id instructor lesson:area",
  resources: "name description:area category file_format file_url:url",
  articles:
    "title description:area:Article published:checkbox:Publish_on_the_home_site",
  services: "title service_type description:area priority:Low,Medium,High",
  messages: "recipient:person body:area:Private_message",
  community: "post_type:Update,Opportunity,Question,Insight content:area",
  circles: "name description:area",
  dataroom:
    "title category:Pitch-deck,Financial,Legal,Team,Other file:file:Static_PDF_(up_to_8_MiB)",
  assessment:
    "innovation_score:score market_score:score team_score:score technology_score:score revenue_score:score scalability_score:score recommendation:Recommend,Revise,Decline remarks:area:Feedback_for_founder",
  settings:
    "name phone? organization? bio?:area:Member_biography mail_enabled:checkbox:Send_email_updates",
  decision: "status:Accepted,Declined",
  feedback: "feedback_rating:rating feedback:area",
  evaluation: "evaluator_id:person",
  startup_status:
    "status:Under-review,Active,Rejected,Graduated,Suspended notes?:area",
  program_status: "status:Under-review,Enrolled,Rejected,Completed",
  fund_status:
    "status:Under-review,Approved,Rejected amount_approved?:money notes?:area",
  service_status:
    "status:Open,In-progress,Completed resolution_notes:area due_date?:date",
  proposal_status: "status:Shortlisted,Accepted,Declined",
};
const fields = (key) => build(forms[key] || key);
const choices = (t) => t.split(",").map((x) => x.replaceAll("-", " "));
module.exports = {
  F,
  M,
  I,
  R,
  B,
  E,
  H,
  A,
  roles,
  staff,
  profile,
  catalog,
  menus,
  common,
  paths,
  forms,
  field,
  fields,
  choices,
};
