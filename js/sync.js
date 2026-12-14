// ---------- Accounts and cloud sync (Week 4) ----------
// Optional sign-in with Amazon Cognito (hosted page, code flow with PKCE, no client secret),
// then progress is saved to DynamoDB through API Gateway so it follows you to other devices.
// Signed out, the app works exactly as before (localStorage only).
//
// Fill these in from the `sam deploy` outputs (see infra/README.md). Empty = not connected yet.
const SYNC = {
  authDomain: "https://saa-tracker-kahmed1.auth.us-east-2.amazoncognito.com",   // AuthDomain output, e.g. https://saa-tracker-kahmed1.auth.us-west-2.amazoncognito.com
  clientId: "56odqc70c6i0gb4al7lerh51kp",     // UserPoolClientId output
  endpoint: "https://aacm2ne0sg.execute-api.us-east-2.amazonaws.com/progress"      // SyncEndpoint output, ends in /progress
};

const AUTH_KEY = "saa-tracker-auth";   // { idToken, refreshToken, expiresAt, email }
const META_KEY = "saa-tracker-sync";   // { localChangedAt, lastSyncedAt }
const REDIRECT_URI = location.origin + location.pathname;

const syncReady = () => Boolean(SYNC.authDomain && SYNC.clientId && SYNC.endpoint);

function readJson(key) {
  try { return JSON.parse(localStorage.getItem(key)) || null; } catch (e) { return null; }
}
function writeJson(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (e) { /* storage blocked */ }
}
const meta = () => readJson(META_KEY) || { localChangedAt: 0, lastSyncedAt: 0 };

// ---- PKCE helpers ----
function randomString(bytes) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return base64Url(a);
}
function base64Url(bytes) {
  let s = "";
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function challengeFor(verifier) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(hash));
}
function emailFrom(idToken) {
  try {
    const payload = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)).email || "";
  } catch (e) { return ""; }
}

// ---- Sign in / out ----
async function signIn() {
  const verifier = randomString(48);
  const csrf = randomString(16);
  sessionStorage.setItem("saa-pkce", JSON.stringify({ verifier, csrf }));
  const params = new URLSearchParams({
    response_type: "code",
    client_id: SYNC.clientId,
    redirect_uri: REDIRECT_URI,
    scope: "openid email",
    state: csrf,
    code_challenge: await challengeFor(verifier),
    code_challenge_method: "S256"
  });
  location.href = SYNC.authDomain + "/oauth2/authorize?" + params;
}

function signOut() {
  writeJson(AUTH_KEY, null);
  const m = meta(); m.lastSyncedAt = 0; writeJson(META_KEY, m);
  location.href = SYNC.authDomain + "/logout?" + new URLSearchParams({ client_id: SYNC.clientId, logout_uri: REDIRECT_URI });
}

async function tokenRequest(fields) {
  const res = await fetch(SYNC.authDomain + "/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(Object.assign({ client_id: SYNC.clientId }, fields))
  });
  if (!res.ok) throw new Error("token request failed: " + res.status);
  return res.json();
}

function saveTokens(t, oldRefresh) {
  const auth = {
    idToken: t.id_token,
    refreshToken: t.refresh_token || oldRefresh,
    expiresAt: Date.now() + (t.expires_in || 3600) * 1000,
    email: emailFrom(t.id_token)
  };
  writeJson(AUTH_KEY, auth);
  return auth;
}

// Back from the hosted sign-in page with ?code=...
async function finishSignIn() {
  const url = new URL(location.href);
  const code = url.searchParams.get("code");
  if (!code) return false;
  const saved = JSON.parse(sessionStorage.getItem("saa-pkce") || "null");
  sessionStorage.removeItem("saa-pkce");
  history.replaceState(null, "", REDIRECT_URI + location.hash); // hide the code from the address bar
  if (!saved || url.searchParams.get("state") !== saved.csrf) throw new Error("sign-in state did not match");
  const t = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: REDIRECT_URI, code_verifier: saved.verifier });
  saveTokens(t);
  return true;
}

// Returns a valid ID token, refreshing it if it is about to expire. null = signed out.
async function idToken() {
  const auth = readJson(AUTH_KEY);
  if (!auth) return null;
  if (auth.expiresAt - Date.now() > 60 * 1000) return auth.idToken;
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: auth.refreshToken });
    return saveTokens(t, auth.refreshToken).idToken;
  } catch (e) {
    writeJson(AUTH_KEY, null); // refresh token expired or revoked
    return null;
  }
}

// ---- Talking to the progress API ----
async function api(method, body) {
  const token = await idToken();
  if (!token) throw new Error("signed out");
  return fetch(SYNC.endpoint, {
    method,
    headers: Object.assign({ authorization: "Bearer " + token }, body ? { "content-type": "application/json" } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
}

let pushTimer = null;
let syncing = false;

async function push() {
  const changedAt = meta().localChangedAt || Date.now();
  const res = await api("PUT", { state, updatedAt: changedAt });
  if (!res.ok) throw new Error("save failed: " + res.status);
  const m = meta(); m.lastSyncedAt = changedAt; writeJson(META_KEY, m);
}

// On sign-in or "Sync now": newest copy wins. Cloud is taken only if it changed
// after this device last synced and this device has nothing newer of its own.
async function syncNow() {
  if (syncing) return;
  syncing = true;
  setSyncStatus("Syncing...");
  try {
    const res = await api("GET");
    const m = meta();
    if (res.status === 404) {
      await push();
    } else if (res.ok) {
      const cloud = await res.json();
      const localNewer = m.localChangedAt > (m.lastSyncedAt || 0);
      if (cloud.updatedAt > (m.lastSyncedAt || 0) && (!localNewer || cloud.updatedAt > m.localChangedAt)) {
        state = Object.assign(defaultState(), cloud.state);
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
        writeJson(META_KEY, { localChangedAt: cloud.updatedAt, lastSyncedAt: cloud.updatedAt });
        init();
      } else if (localNewer) {
        await push();
      }
    } else {
      throw new Error("load failed: " + res.status);
    }
    setSyncStatus("Synced " + new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ".");
  } catch (e) {
    setSyncStatus(e.message === "signed out" ? "" : "Could not sync. Your progress is still saved in this browser.");
  } finally {
    syncing = false;
    renderAccount();
  }
}

// Called by saveState() in storage.js after every local save.
function onStateSaved() {
  const m = meta(); m.localChangedAt = Date.now(); writeJson(META_KEY, m);
  if (!syncReady() || !readJson(AUTH_KEY)) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    push().then(() => setSyncStatus("Saved to the cloud."))
      .catch(() => setSyncStatus("Saved in this browser. Will sync next time."));
  }, 4000); // batch quick changes; the API allows about 1 request a second
}

// ---- UI in the Cargo view ----
function setSyncStatus(text) {
  const el = document.getElementById("syncStatus");
  if (el) el.textContent = text;
}

function renderAccount() {
  const box = document.getElementById("account");
  if (!box) return;
  const auth = readJson(AUTH_KEY);
  if (!syncReady()) {
    box.innerHTML = `<p class="hint">Cloud sync with an account is not connected yet. Coming soon.</p>`;
    return;
  }
  if (!auth) {
    box.innerHTML = `
      <p class="hint">Sign in to keep your progress in sync across devices. Optional: the app works without an account.</p>
      <div class="row"><button id="signInBtn">Sign in or create account</button></div>`;
    document.getElementById("signInBtn").addEventListener("click", signIn);
  } else {
    box.innerHTML = `
      <p class="hint">Signed in as <strong></strong>. Progress syncs automatically.</p>
      <div class="row"><button id="syncBtn">Sync now</button><button id="signOutBtn">Sign out</button></div>`;
    box.querySelector("strong").textContent = auth.email || "your account";
    document.getElementById("syncBtn").addEventListener("click", syncNow);
    document.getElementById("signOutBtn").addEventListener("click", signOut);
  }
}

(function setupSync() {
  const section = document.getElementById("view-settings");
  if (!section) return;
  const box = document.createElement("div");
  box.innerHTML = `<hr><h2>Your account</h2><div id="account"></div><p id="syncStatus" class="hint" aria-live="polite"></p>`;
  section.appendChild(box);
  renderAccount();
  if (!syncReady()) return;
  finishSignIn()
    .then(() => { renderAccount(); if (readJson(AUTH_KEY)) syncNow(); })
    .catch(() => { setSyncStatus("Sign-in did not finish. Try again."); renderAccount(); });
})();
