export type TokenSource = (refresh?: boolean) => Promise<string>;

export class DriveError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";

const FRIENDLY: Record<number, string> = {
  401: "Your Google session ended. Sign in again.",
  403: "Google Drive didn’t allow that. You may not have access to this branch.",
  404: "That branch file isn’t in your Google Drive anymore.",
  429: "Google Drive is busy. Try again in a moment.",
};

export class DriveClient {
  constructor(
    private token: TokenSource,
    private fetcher: typeof fetch = (...args) => fetch(...args),
  ) {}

  async request<T>(url: string, init: RequestInit = {}, retried = false): Promise<T> {
    const token = await this.token(retried);
    const res = await this.fetcher(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
    if (res.status === 401 && !retried) return this.request(url, init, true);
    if (!res.ok) throw new DriveError(FRIENDLY[res.status] ?? `Google Drive returned an error (${res.status}).`, res.status);
    if (res.status === 204) return undefined as T;
    const type = res.headers.get("content-type") ?? "";
    return (type.includes("json") ? res.json() : res.text()) as Promise<T>;
  }

  get<T>(path: string, params: Record<string, string> = {}) {
    return this.request<T>(`${API}${path}?${new URLSearchParams(params)}`);
  }

  send<T>(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown, params: Record<string, string> = {}) {
    return this.request<T>(`${API}${path}?${new URLSearchParams(params)}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  upload<T>(fileId: string, content: unknown) {
    return this.request<T>(`${UPLOAD}/files/${fileId}?uploadType=media&fields=id,version`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(content),
    });
  }
}
