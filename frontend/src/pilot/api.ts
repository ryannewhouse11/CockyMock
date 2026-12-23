export type Account = {
  firstName: string;
  lastName: string;
  email: string;
  onboarded: boolean;
  teams: { id: string; name: string; role: "CAPTAIN" | "MEMBER" }[];
};
export type Source = {
  id: string;
  document: string;
  title: string;
  release: string;
  page: number;
  firstLine: number;
  series: string;
  numbering: string;
};
export type Mark = {
  id: string;
  start: number;
  end: number;
  note: string;
  quote: string;
  perspective: string;
  categories: string[];
  mine: boolean;
  byline: string;
  preceding: string | null;
  submitted: boolean;
  version: number;
  visibility: "PRIVATE" | "PENDING" | "TEAM" | "DECLINED";
};
export type Page = { source: Source; text: string; highlights: Mark[] };

export async function api<T>(path: string, data?: unknown): Promise<T> {
  let options: RequestInit = { cache: "no-store", credentials: "same-origin" };
  if (data !== undefined) {
    const csrf = await fetch("/api/v1/auth/csrf", options);
    if (!csrf.ok) throw new Error("Could not start a secure request. Reload and try again.");
    const { headerName, token } = await csrf.json();
    options = {
      ...options,
      method: "POST",
      headers:
        data instanceof FormData
          ? { [headerName]: token }
          : { "Content-Type": "application/json", [headerName]: token },
      body: data instanceof FormData ? data : JSON.stringify(data),
    };
  }
  const res = await fetch("/api/v1/" + path, options);
  if (!res.ok) {
    if (res.status === 403 && path === "auth/me") return null as T;
    if (res.status === 403 && path === "auth/redeem")
      throw new Error("This link has expired or was already used. Request a new one.");
    if (res.status === 403)
      throw new Error("Access denied. Reload to check your session and team permissions.");
    if (res.status === 409 && path.endsWith("/save"))
      throw new Error("Revision conflict. Compare the latest version before saving.");
    if (res.status === 409 && path.includes("/plan"))
      throw new Error("This item changed. Refresh and compare before saving again.");
    if (res.status === 409 && path.endsWith("/note"))
      throw new Error("This note changed. Reload before editing the latest version.");
    if (res.status === 409)
      throw new Error("That record already exists. Check your team or release name.");
    if (res.status === 400)
      throw new Error("Check your entries, including the email format and required fields.");
    throw new Error("Could not complete this request. Please try again.");
  }
  const text = await res.text();
  return text ? JSON.parse(text) : (undefined as T);
}
