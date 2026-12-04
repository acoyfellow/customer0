const ENC = new TextEncoder();
const DEC = new TextDecoder();

const SESSION_COOKIE = "c0_session";
const OAUTH_TX_COOKIE = "c0_oauth_tx";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7;
const OAUTH_TX_TTL_SEC = 60 * 10;

const AUTHORIZE_URL = "https://dash.cloudflare.com/oauth2/auth";
const TOKEN_URL = "https://dash.cloudflare.com/oauth2/token";
const USER_API_URL = "https://api.cloudflare.com/client/v4/user";
const USERINFO_URL = "https://dash.cloudflare.com/oauth2/userinfo";
const DEFAULT_SCOPE = "user-details.read";

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).split("+").join("-").split("/").join("_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const clean = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  const pad = clean.length % 4 === 0 ? "" : "=".repeat(4 - (clean.length % 4));
  const bin = atob(clean + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function randomBase64Url(byteLen = 32) {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return toBase64Url(buf);
}

async function sha256Base64Url(text) {
  const digest = await crypto.subtle.digest("SHA-256", ENC.encode(text));
  return toBase64Url(new Uint8Array(digest));
}

function timingSafeEqualStr(a, b) {
  const sa = String(a || "");
  const sb = String(b || "");
  if (!sa || sa.length !== sb.length) return false;
  let diff = 0;
  for (let i = 0; i < sa.length; i++) diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  return diff === 0;
}

async function importHmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    ENC.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

async function signToken(payloadObj, secret) {
  const payload = toBase64Url(ENC.encode(JSON.stringify(payloadObj)));
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, ENC.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifyToken(token, secret) {
  if (!token || !secret || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!payload || !sig) return null;
  try {
    const key = await importHmacKey(secret);
    const expected = await crypto.subtle.sign("HMAC", key, ENC.encode(payload));
    const expectedStr = toBase64Url(new Uint8Array(expected));
    if (!timingSafeEqualStr(sig, expectedStr)) return null;
    const parsed = JSON.parse(DEC.decode(fromBase64Url(payload)));
    if (typeof parsed.exp === "number" && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const map = new Map();
  for (const part of String(cookieHeader || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name) map.set(name, val);
  }
  return map;
}

function buildCookie(name, value, { maxAge, path = "/", domain = "", secure = true } = {}) {
  const parts = [`${name}=${value}`, `Path=${path}`, "SameSite=Lax", "HttpOnly"];
  if (domain) parts.push(`Domain=${domain}`);
  if (typeof maxAge === "number") parts.push(`Max-Age=${maxAge}`);
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function cookieDomainForHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  if (host === "customer0.dev" || host.endsWith(".customer0.dev")) return ".customer0.dev";
  return "";
}

function validateNextUrl(rawNext, origin) {
  const fallback = `${origin}/`;
  const val = String(rawNext || "").trim();
  if (!val) return fallback;
  if (val.startsWith("/") && !val.startsWith(String.fromCharCode(47, 47))) return `${origin}${val}`;
  try {
    const u = new URL(val);
    const host = u.hostname.toLowerCase();
    if (u.protocol === "https:" && (host === "customer0.dev" || host.endsWith(".customer0.dev"))) {
      return u.toString();
    }
    if ((u.protocol === "http:" || u.protocol === "https:") && (host === "127.0.0.1" || host === "localhost")) {
      return u.toString();
    }
  } catch {}
  return fallback;
}

function sanitizeScope(rawScope) {
  const parts = String(rawScope || "")
    .trim()
    .split(/\s+/)
    .filter((s) => /^[a-z0-9_.:-]+$/i.test(s));
  if (!parts.length) return DEFAULT_SCOPE;
  if (!parts.includes("user-details.read")) parts.unshift("user-details.read");
  return [...new Set(parts)].join(" ");
}

function cleanDisplayName(src, email) {
  const rawName = String(src?.name || [src?.first_name, src?.last_name].filter(Boolean).join(" ") || "").trim();
  if (rawName) return rawName;
  const rawUser = String(src?.username || src?.preferred_username || "").trim();
  if (rawUser && !/^[0-9a-f]{24,}$/i.test(rawUser)) return rawUser;
  return email.split("@")[0];
}

function corsHeaders(request) {
  const origin = request.headers.get("origin") || "";
  if (!origin) return {};
  try {
    const u = new URL(origin);
    const h = u.hostname.toLowerCase();
    if (
      (u.protocol === "https:" && (h === "customer0.dev" || h.endsWith(".customer0.dev"))) ||
      h === "127.0.0.1" ||
      h === "localhost"
    ) {
      return {
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        vary: "Origin",
      };
    }
  } catch {}
  return {};
}

async function handleStart(request, env, url) {
  const clientId = String(env.CF_OAUTH_CLIENT_ID || "").trim();
  const clientSecret = String(env.CF_OAUTH_CLIENT_SECRET || "").trim();
  const sessionSecret = String(env.C0_SESSION_SECRET || "").trim();
  if (!clientId || !clientSecret || !sessionSecret) {
    return Response.json({ ok: false, error: "customer0 OAuth broker secrets not configured." }, { status: 503 });
  }
  const next = validateNextUrl(url.searchParams.get("next"), url.origin);
  const scope = sanitizeScope(url.searchParams.get("scope"));
  const state = randomBase64Url(24);
  const verifier = randomBase64Url(32);
  const challenge = await sha256Base64Url(verifier);
  const txToken = await signToken(
    { state, verifier, next, scope, exp: Date.now() + OAUTH_TX_TTL_SEC * 1000 },
    sessionSecret
  );
  const redirectUri = `${url.origin}/oauth/callback`;
  const authUrl = new URL(AUTHORIZE_URL);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("scope", scope);
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("code_challenge", challenge);
  authUrl.searchParams.set("code_challenge_method", "S256");

  const headers = new Headers();
  headers.set("location", authUrl.toString());
  headers.append(
    "set-cookie",
    buildCookie(OAUTH_TX_COOKIE, txToken, {
      maxAge: OAUTH_TX_TTL_SEC,
      path: "/oauth",
      secure: url.protocol === "https:",
    })
  );
  return new Response(null, { status: 302, headers });
}

async function handleCallback(request, env, url) {
  const errParam = url.searchParams.get("error") || "";
  if (errParam) {
    return Response.json(
      { ok: false, error: `Cloudflare OAuth error: ${errParam}`, description: url.searchParams.get("error_description") || "" },
      { status: 400 }
    );
  }
  const clientId = String(env.CF_OAUTH_CLIENT_ID || "").trim();
  const clientSecret = String(env.CF_OAUTH_CLIENT_SECRET || "").trim();
  const sessionSecret = String(env.C0_SESSION_SECRET || "").trim();
  if (!clientId || !clientSecret || !sessionSecret) {
    return Response.json({ ok: false, error: "customer0 OAuth broker secrets not configured." }, { status: 503 });
  }
  const code = url.searchParams.get("code") || "";
  const state = url.searchParams.get("state") || "";
  const cookies = parseCookies(request.headers.get("cookie") || "");
  const tx = await verifyToken(cookies.get(OAUTH_TX_COOKIE) || "", sessionSecret);
  if (!tx || !code || !state || !timingSafeEqualStr(tx.state, state)) {
    return Response.json({ ok: false, error: "Invalid or expired OAuth state. Please try signing in again." }, { status: 400 });
  }

  const tokenBody = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: `${url.origin}/oauth/callback`,
    code_verifier: tx.verifier,
  });

  const tokenRes = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
      authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
    },
    body: tokenBody.toString(),
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    return Response.json(
      { ok: false, error: "OAuth token exchange failed", status: tokenRes.status, detail: tokenData.error_description || tokenData.error || "" },
      { status: 502 }
    );
  }

  let sub = "";
  let email = "";
  let name = "";

  const userRes = await fetch(USER_API_URL, {
    headers: { authorization: `Bearer ${tokenData.access_token}`, accept: "application/json" },
  });
  const userJson = await userRes.json().catch(() => ({}));
  const src = userJson?.result && typeof userJson.result === "object" ? userJson.result : userJson;
  sub = String(src?.id || src?.sub || "");
  email = String(src?.email || "").trim().toLowerCase();
  if (email) name = cleanDisplayName(src, email);

  if (!email) {
    const uiRes = await fetch(USERINFO_URL, {
      headers: { authorization: `Bearer ${tokenData.access_token}`, accept: "application/json" },
    });
    const uiJson = await uiRes.json().catch(() => ({}));
    sub = sub || String(uiJson?.sub || "");
    email = String(uiJson?.email || "").trim().toLowerCase();
    if (email) name = cleanDisplayName(uiJson, email);
  }

  if (!email) {
    return Response.json({ ok: false, error: "Cloudflare OAuth did not return an email address." }, { status: 502 });
  }

  const now = Date.now();
  const grantedScopes = String(tokenData.scope || tx.scope || DEFAULT_SCOPE)
    .split(/\s+/)
    .filter(Boolean);
  const sessionToken = await signToken(
    {
      sub: sub || email,
      email,
      name: name || email.split("@")[0],
      provider: "cloudflare-oauth",
      scopes: grantedScopes,
      iat: now,
      exp: now + SESSION_TTL_SEC * 1000,
    },
    sessionSecret
  );

  const secure = url.protocol === "https:";
  const domain = cookieDomainForHost(url.hostname);
  const next = validateNextUrl(tx.next, url.origin);
  const headers = new Headers();
  headers.set("location", next);
  headers.append(
    "set-cookie",
    buildCookie(SESSION_COOKIE, sessionToken, { maxAge: SESSION_TTL_SEC, path: "/", domain, secure })
  );
  headers.append(
    "set-cookie",
    buildCookie(OAUTH_TX_COOKIE, "", { maxAge: 0, path: "/oauth", secure })
  );
  return new Response(null, { status: 302, headers });
}

async function handleMe(request, env) {
  const sessionSecret = String(env.C0_SESSION_SECRET || "").trim();
  const cookies = parseCookies(request.headers.get("cookie") || "");
  const payload = sessionSecret ? await verifyToken(cookies.get(SESSION_COOKIE) || "", sessionSecret) : null;
  const user =
    payload && payload.email
      ? {
          sub: String(payload.sub || payload.email),
          email: String(payload.email).toLowerCase(),
          name: String(payload.name || String(payload.email).split("@")[0]),
          provider: String(payload.provider || "cloudflare-oauth"),
          scopes: Array.isArray(payload.scopes) ? payload.scopes : [DEFAULT_SCOPE],
        }
      : null;
  return Response.json(
    { ok: true, authenticated: Boolean(user), user },
    { headers: { "cache-control": "no-store", ...corsHeaders(request) } }
  );
}

function handleLogout(request, url) {
  const secure = url.protocol === "https:";
  const domain = cookieDomainForHost(url.hostname);
  const headers = new Headers({ "cache-control": "no-store", ...corsHeaders(request) });
  headers.append("set-cookie", buildCookie(SESSION_COOKIE, "", { maxAge: 0, path: "/", domain, secure }));
  if (domain) {
    headers.append("set-cookie", buildCookie(SESSION_COOKIE, "", { maxAge: 0, path: "/", secure }));
  }
  headers.append("set-cookie", buildCookie(OAUTH_TX_COOKIE, "", { maxAge: 0, path: "/oauth", secure }));
  if (request.method === "POST") {
    return Response.json({ ok: true, signedOut: true }, { headers });
  }
  headers.set("location", validateNextUrl(url.searchParams.get("next"), url.origin));
  return new Response(null, { status: 302, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS" && url.pathname.startsWith("/oauth/")) {
      return new Response(null, {
        status: 204,
        headers: {
          ...corsHeaders(request),
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type",
        },
      });
    }
    if (url.pathname === "/oauth/start" && request.method === "GET") {
      return handleStart(request, env, url);
    }
    if (url.pathname === "/oauth/callback" && request.method === "GET") {
      return handleCallback(request, env, url);
    }
    if (url.pathname === "/oauth/me" && request.method === "GET") {
      return handleMe(request, env);
    }
    if (url.pathname === "/oauth/logout" && (request.method === "GET" || request.method === "POST")) {
      return handleLogout(request, url);
    }
    return env.ASSETS.fetch(request);
  },
};
