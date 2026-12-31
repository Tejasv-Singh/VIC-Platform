import { useState, useEffect, useRef, useId } from "react";
import { X, Eye, EyeOff, Inbox, Moon, Sun, ArrowRight } from "lucide-react";
import { fields, choices, roles } from "../src/forms";
export const money = (n) =>
  "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const date = (s) =>
  s
    ? new Date(s.includes(" ") ? s.replace(" ", "T") + "Z" : s).toLocaleString(
        "en-IN",
        {
          day: "numeric",
          month: "short",
          ...(s.length > 10
            ? { hour: "numeric", minute: "2-digit" }
            : { year: "numeric", timeZone: "UTC" }),
        },
      )
    : "";
export const label = (s) =>
  s.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
export async function api(
  path,
  body,
  method = body === undefined ? "GET" : "POST",
) {
  const pdf = body instanceof File;
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "X-VIC": "1",
      ...(body !== undefined
        ? { "Content-Type": pdf ? "application/pdf" : "application/json" }
        : {}),
    },
    body: pdf ? body : JSON.stringify(body),
    credentials: "same-origin",
  });
  const json = await res.json().catch(() => ({}));
  if (
    res.status === 401 &&
    location.pathname.startsWith("/dashboard") &&
    !path.startsWith("auth/")
  )
    location.replace("/login#expired");
  if (!res.ok || !json.success)
    throw Error(json.error || "The server did not respond. Please try again.");
  return json.data;
}
export function Brand({ small = false }) {
  return (
    <a href="/" className="brand" title="VIC home">
      <img width="34" height="31" src="/logo.svg" alt="" />
      VIC
      {!small && (
        <span>
          Virtual Incubation
          <br />
          Center
        </span>
      )}
    </a>
  );
}
export function Theme() {
  const [dark, set] = useState(
      document.documentElement.dataset.theme === "dark",
    ),
    Icon = dark ? Sun : Moon;
  return (
    <button
      className="icon"
      aria-label={dark ? "Use light mode" : "Use dark mode"}
      onClick={() => {
        const v = dark ? "light" : "dark";
        document.documentElement.dataset.theme = v;
        try {
          localStorage.setItem("vic-theme", v);
        } catch {
          /* Keep the in-memory choice. */
        }
        set(!dark);
      }}
    >
      <Icon />
    </button>
  );
}
export function Loading() {
  return (
    <div role="status" className="loading" aria-label="Loading">
      <i />
      <i />
      <i />
    </div>
  );
}
export function Empty({
  title = "Nothing here yet",
  hint = "New entries will appear here.",
}) {
  return (
    <div className="empty">
      <Inbox />
      <strong>{title}</strong>
      <p>{hint}</p>
    </div>
  );
}
export function Modal({ title, children, close, drawer = false }) {
  const ref = useRef(),
    key = useId();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-labelledby={key}
      ref={ref}
      className={drawer ? "drawer" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modalbody">
        <div className="split modalhead">
          <h2 id={key}>{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Close"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Password({ name, title, type }) {
  const [visible, show] = useState(false),
    [val, set] = useState(""),
    fresh = type === "newpass";
  const grade =
    val.length < 8
      ? 1
      : val.length < 15 || new Set(val).size < 6
        ? 2
        : val.length < 20
          ? 3
          : 4;
  return (
    <div>
      <label htmlFor={"pw" + name}>{title}</label>
      <div className="pw">
        <input
          id={"pw" + name}
          name={name}
          required
          type={visible ? "text" : "password"}
          minLength={fresh ? 15 : 1}
          maxLength={fresh ? 128 : 256}
          value={val}
          onChange={(e) => set(e.target.value)}
          autoComplete={fresh ? "new-password" : "current-password"}
        />
        <button
          type="button"
          className="icon"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => show(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </div>
      {fresh && (
        <small>
          <meter
            min="0"
            max="4"
            value={val ? grade : 0}
            aria-label="Password strength"
          />{" "}
          {val ? ["", "Short", "Weak", "Good", "Strong"][grade] + " · " : ""}Use
          15–128 characters and a mix of words.
        </small>
      )}
    </div>
  );
}
const num = {
  id: [1],
  integer: [0],
  rating: [1, 5],
  percent: [0, 100, 0.01],
  progress: [0, 100],
  score: [0, 10],
  minutes: [15, 180],
  trl: [1, 9],
  year: [1800, new Date().getFullYear()],
  money: [0, 1e14, 0.01],
};
function Input({ item, initial, people }) {
  const { type, title, name, optional } = item,
    defaultValue =
      initial[name] ?? (type === "minutes" ? 45 : type === "progress" ? 0 : "");
  const props = { name, required: !optional, defaultValue };
  if (["password", "newpass"].includes(type)) return <Password {...item} />;
  if (type === "checkbox")
    return (
      <label className="check">
        <input name={name} type="checkbox" defaultChecked={!!defaultValue} />
        {title}
      </label>
    );
  let options = item.items;
  if (type === "person")
    options = people.map((x) => [x.id, x.name + " · " + roles[x.role]]);
  if (type.includes(",")) options = choices(type).map((v) => [v, v]);
  if (num[type]) {
    const [min, max, step = 1] = num[type];
    Object.assign(props, { min, max, step });
  }
  if (type === "datetime-local" && defaultValue) {
    const d = new Date(defaultValue);
    if (!isNaN(d))
      props.defaultValue = new Date(+d - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
  }
  if (type === "code")
    Object.assign(props, {
      inputMode: "numeric",
      pattern: "[0-9]{6}",
      autoComplete: "one-time-code",
    });
  if (type === "file") {
    delete props.defaultValue;
    props.accept = "application/pdf";
  }
  return (
    <label>
      {title}
      {type === "money"
        ? " (₹)"
        : type === "score"
          ? " (0–10)"
          : type === "url"
            ? " (HTTPS)"
            : ""}
      {optional && <small> (optional)</small>}
      {type === "area" ? (
        <textarea rows="4" {...props} />
      ) : options ? (
        <select {...props}>
          <option value="">Select an option</option>
          {options.map(([key, value]) => (
            <option value={key} key={key}>
              {value}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={num[type] ? "number" : type === "code" ? "text" : type}
          {...props}
        />
      )}
    </label>
  );
}
export function Form({
  spec = [],
  initial = {},
  people = [],
  submit,
  children,
  button = "Save changes",
  danger = false,
}) {
  const [busy, set] = useState(false),
    [err, error] = useState(""),
    items = typeof spec === "string" ? fields(spec) : spec;
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget),
          obj = {};
        set(true);
        error("");
        try {
          for (const f of items) {
            let v = data.get(f.name);
            if (f.type === "checkbox") v = !!v;
            else if (!v && f.optional) continue;
            else if (num[f.type] || f.type === "person") v = Number(v);
            else if (f.type === "datetime-local") v = new Date(v).toISOString();
            obj[f.name] = v;
          }
          await submit(obj);
        } catch (x) {
          error(x.message);
        } finally {
          set(false);
        }
      }}
    >
      {items.map((f) => (
        <Input key={f.name} item={f} initial={initial} people={people} />
      ))}
      {children}
      {err && (
        <div role="alert" className="error">
          {err}
        </div>
      )}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Please wait…" : button}
        {!busy && <ArrowRight />}
      </button>
    </form>
  );
}
export function report(name, rows) {
  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^\s*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const csv = [keys.map(label), ...rows.map((r) => keys.map((h) => r[h]))]
    .map((row) => row.map(cell).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "VIC-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function Badge({ children }) {
  return (
    !!children && (
      <span
        className={
          "badge " +
          (/^(Active|Approved|approved|Available|Cleared|Completed|Accepted|Open|Confirmed|Enrolled|Published)$/.test(
            children,
          )
            ? "green"
            : "")
        }
      >
        {children}
      </span>
    )
  );
}
