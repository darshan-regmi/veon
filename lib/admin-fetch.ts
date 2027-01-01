import { auth } from "./firebase";

/** fetch() for the admin-only API routes: sends the signed-in user's ID token. */
export async function adminFetch(url: string, init: RequestInit = {}) {
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(url, { ...init, headers });
}
