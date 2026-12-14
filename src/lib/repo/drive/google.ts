const SCOPES = ["https://www.googleapis.com/auth/drive.file", "https://www.googleapis.com/auth/drive.appdata"].join(" ");
const TOKEN_KEY = "kutumb:google-token";
const ACCOUNT_KEY = "kutumb:google-account";

export interface RememberedAccount {
  name: string;
  email: string;
}

export function rememberedAccount(): RememberedAccount | null {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY) ?? "null");
  } catch {
    return null;
  }
}

export function rememberAccount(account: RememberedAccount | null) {
  try {
    if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ name: account.name, email: account.email }));
    else localStorage.removeItem(ACCOUNT_KEY);
  } catch {}
}

export const googleConfig = {
  clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "",
  apiKey: process.env.NEXT_PUBLIC_GOOGLE_API_KEY ?? "",
  appId: process.env.NEXT_PUBLIC_GOOGLE_APP_ID ?? "",
};

export const isGoogleConfigured = () => Boolean(googleConfig.clientId);

const scripts = new Map<string, Promise<void>>();
function loadScript(src: string) {
  if (!scripts.has(src)) {
    scripts.set(
      src,
      new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = src;
        el.async = true;
        el.onload = () => resolve();
        el.onerror = () => {
          scripts.delete(src);
          reject(new Error("Couldn’t reach Google. Check your connection and try again."));
        };
        document.head.appendChild(el);
      }),
    );
  }
  return scripts.get(src)!;
}

interface StoredToken {
  value: string;
  expires: number;
}

function readToken(): StoredToken | null {
  try {
    const token = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? "null") as StoredToken | null;
    return token && token.expires > Date.now() + 60_000 ? token : null;
  } catch {
    return null;
  }
}

function writeToken(token: StoredToken | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
    else localStorage.removeItem(TOKEN_KEY);
  } catch {}
}

export class GoogleSession {
  private token = readToken();
  private client: google.accounts.oauth2.TokenClient | null = null;
  private pending: { resolve(t: string): void; reject(e: Error): void } | null = null;
  private inflight: Promise<string> | null = null;

  get signedIn() {
    return !!this.token;
  }

  private async ensureClient() {
    if (this.client) return this.client;
    await loadScript("https://accounts.google.com/gsi/client");
    this.client = google.accounts.oauth2.initTokenClient({
      client_id: googleConfig.clientId,
      scope: SCOPES,
      callback: (res) => {
        const waiting = this.pending;
        this.pending = null;
        if (res.error || !res.access_token) {
          waiting?.reject(new Error(res.error_description || "Google sign-in was cancelled."));
          return;
        }
        this.token = { value: res.access_token, expires: Date.now() + res.expires_in * 1000 };
        writeToken(this.token);
        waiting?.resolve(res.access_token);
      },
      error_callback: (err) => {
        const waiting = this.pending;
        this.pending = null;
        const message =
          err.type === "popup_closed"
            ? "Google sign-in was closed before it finished."
            : err.type === "popup_failed_to_open"
              ? "Your Google session ended and the browser blocked the sign-in window. Tap Try again to continue."
              : "Google sign-in didn’t work. Try again.";
        waiting?.reject(new Error(message));
      },
    });
    return this.client;
  }

  /** Opens Google sign-in. A new call (a button press) replaces one that is stuck waiting on a popup. */
  signIn(prompt = "select_account", hint: string | null = rememberedAccount()?.email ?? null) {
    this.pending?.reject(new Error("Sign-in was restarted."));
    this.pending = null;
    const attempt: Promise<string> = this.ensureClient()
      .then(
        (client) =>
          new Promise<string>((resolve, reject) => {
            this.pending = { resolve, reject };
            client.requestAccessToken({ prompt, ...(hint ? { login_hint: hint } : {}) });
          }),
      )
      .finally(() => {
        if (this.inflight === attempt) this.inflight = null;
      });
    this.inflight = attempt;
    return attempt;
  }

  getToken = async (refresh = false) => {
    if (this.token && !refresh && this.token.expires > Date.now() + 60_000) return this.token.value;
    // parallel Drive calls with an expired token all wait on the same popup
    return this.inflight ?? this.signIn("");
  };

  signOut() {
    if (this.token && typeof google !== "undefined") google.accounts.oauth2.revoke(this.token.value);
    this.token = null;
    writeToken(null);
    rememberAccount(null);
  }
}

export async function pickSharedFiles(token: string, fileIds: string[] = []): Promise<string[]> {
  await loadScript("https://apis.google.com/js/api.js");
  await new Promise<void>((resolve) => gapi.load("picker", resolve));
  return new Promise((resolve) => {
    const shared = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes("application/json").setOwnedByMe(false);
    const mine = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes("application/json").setOwnedByMe(true);
    if (fileIds.length) shared.setFileIds(fileIds.join(","));
    const picker = new google.picker.PickerBuilder()
      .addView(shared)
      .addView(mine)
      .setTitle("Pick your family branch files")
      .setOAuthToken(token)
      .setDeveloperKey(googleConfig.apiKey)
      .setAppId(googleConfig.appId)
      .enableFeature(google.picker.Feature.MULTISELECT_ENABLED)
      .setCallback((data) => {
        if (data.action === google.picker.Action.PICKED) resolve((data.docs ?? []).map((d) => d.id));
        if (data.action === google.picker.Action.CANCEL) resolve([]);
      })
      .build();
    picker.setVisible(true);
  });
}
