import { old } from "../src/pages";
import { createRoot } from "react-dom/client";
import { useEffect, useState, lazy, Suspense, Component } from "react";
import { api, Loading, Brand } from "./common";
import "./style.css";
const Public = lazy(() => import("./public")),
  Auth = lazy(() => import("./auth")),
  Workspace = lazy(() => import("./workspace"));
let preference;
try {
  preference = localStorage.getItem("vic-theme");
  localStorage.removeItem("vic_token");
} catch {
  /* Storage is optional. */
}
document.documentElement.dataset.theme = ["dark", "light"].includes(preference)
  ? preference
  : matchMedia("(prefers-color-scheme:dark)").matches
    ? "dark"
    : "light";
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="empty">
        <Brand />
        <h1>That page could not load</h1>
        <a href="/" className="button">
          Return home
        </a>
      </main>
    ) : (
      this.props.children
    );
  }
}
function App() {
  const [session, setSession] = useState(null),
    [error, setError] = useState("");
  const refresh = () => api("auth/session").then(setSession);
  useEffect(() => {
    refresh().catch(() =>
      setError("VIC is temporarily unavailable. Please reload."),
    );
  }, []);
  const path = location.pathname.slice(1).replace(/\/$/, "");
  if (error)
    return (
      <div role="alert" className="empty">
        {error}
        <button onClick={() => location.reload()}>Reload</button>
      </div>
    );
  if (!session) return <Loading />;
  const auth = [
    "login",
    "register",
    "reset",
    "setup",
    "verify",
    "forgot",
    "resend",
  ].includes(path);
  const dashboard =
    path === "dashboard" ||
    path.startsWith("dashboard/") ||
    Object.hasOwn(old, path);
  if (dashboard && !session.user) {
    location.replace("/login");
    return <Loading />;
  }
  if (Object.hasOwn(old, path)) {
    location.replace("/dashboard/" + old[path]);
    return <Loading />;
  }
  return (
    <Suspense fallback={<Loading />}>
      {dashboard ? (
        <Workspace session={session} refresh={refresh} />
      ) : auth ? (
        <Auth mode={path} session={session} />
      ) : (
        <Public page={path} session={session} />
      )}
    </Suspense>
  );
}
createRoot(document.getElementById("root")).render(
  <Boundary>
    <App />
  </Boundary>,
);
