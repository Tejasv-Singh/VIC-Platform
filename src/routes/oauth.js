"use strict";
const { parseCookie } = require("cookie"),
  { createHash } = require("node:crypto");
const {
  cfg: { origin, providers, prod },
  z,
  permit,
  parse,
  random,
  get,
  run,
  rate,
  audit,
  by,
} = require("../core");
const {
  token,
  read,
  current,
  options,
  begin,
  enabled,
  recheck,
} = require("../middleware/auth");
const provider = z.enum(["google", "microsoft"]),
  cookie = prod ? "__Host-vic-oauth" : "vic_oauth";
const ms =
  "https://login.microsoftonline.com/" + process.env.MICROSOFT_TENANT_ID;
const endpoints = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    exchange: "https://oauth2.googleapis.com/token",
    keys: "https://www.googleapis.com/oauth2/v3/certs",
    issuer: "https://accounts.google.com",
  },
  microsoft: {
    authorize: ms + "/oauth2/v2.0/authorize",
    exchange: ms + "/oauth2/v2.0/token",
    keys: ms + "/discovery/v2.0/keys",
    issuer: ms + "/v2.0",
  },
};
const callback = (p) => origin + "/api/auth/oauth/" + p + "/callback",
  jwks = {};
module.exports = (router, route, secure) => {
  function start(p, req, res, uid) {
    permit(providers[p]);
    const verifier = random(),
      nonce = random();
    const state = token(uid, "oauth", 5, { p, verifier, nonce, sid: req.sid });
    res.cookie(cookie, state, { ...options, maxAge: 300000 });
    const params = new URLSearchParams({
      client_id: providers[p].client_id,
      redirect_uri: callback(p),
      response_type: "code",
      scope: "openid profile email",
      nonce,
      state,
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    return { url: endpoints[p].authorize + "?" + params };
  }
  route(
    "/oauth/link",
    { provider, ...secure },
    async (b, req, res) => {
      await recheck(req);
      return start(b.provider, req, res, req.user.id);
    },
    true,
  );
  route("/oauth/start", { provider }, (b, req, res) =>
    start(b.provider, req, res, null),
  );
  route(
    "/oauth/unlink",
    { provider, ...secure },
    async (b, req) => {
      await recheck(req);
      run(
        "DELETE FROM identities WHERE user_id=? AND provider=?",
        req.user.id,
        b.provider,
      );
      audit(req.user.id, "Sign-in provider removed");
    },
    true,
  );
  router.get("/oauth/:provider/callback", async (req, res) => {
    try {
      rate("oauth", req.ip, 30);
      const p = parse(provider, req.params.provider),
        ep = endpoints[p];
      const { state, code } = parse(
        z.object({
          state: z.string().length(43),
          code: z.string().min(1).max(8192),
        }),
        req.query,
      );
      permit(
        providers[p] && state === parseCookie(req.headers.cookie || "")[cookie],
      );
      res.clearCookie(cookie, options);
      const { u, data } = read(state, "oauth", true);
      permit(data.p === p);
      const response = await fetch(ep.exchange, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(12000),
        body: new URLSearchParams({
          ...providers[p],
          grant_type: "authorization_code",
          code,
          redirect_uri: callback(p),
          code_verifier: data.verifier,
        }),
      });
      permit(response.ok);
      const { jwtVerify, createRemoteJWKSet } = await import("jose");
      jwks[p] ??= createRemoteJWKSet(new URL(ep.keys));
      const { payload } = await jwtVerify(
        (await response.json()).id_token,
        jwks[p],
        {
          algorithms: ["RS256"],
          issuer: ep.issuer,
          audience: providers[p].client_id,
          requiredClaims: ["exp", "iat", "sub", "nonce"],
        },
      );
      permit(
        payload.nonce === data.nonce &&
          (!payload.azp || payload.azp === providers[p].client_id),
      );
      if (u) {
        permit(current(req)?.id === u.id && req.sid === data.sid);
        run("INSERT INTO identities VALUES(?,?,?)", p, payload.sub, u.id);
        audit(u.id, "Sign-in provider linked");
        return res.redirect("/dashboard/settings");
      }
      const id = get(
        "SELECT user_id FROM identities WHERE provider=? AND subject=?",
        p,
        payload.sub,
      );
      permit(id);
      const user = by("users", id.user_id);
      permit(
        enabled(user) &&
          (!require("../core").staff.includes(user.role) || user.otp),
      );
      const result = begin(req, res, user, false);
      res.redirect(
        result.challenge
          ? "/login#challenge=" + result.challenge
          : "/dashboard",
      );
    } catch {
      res.redirect("/login#provider-error");
    }
  });
};
