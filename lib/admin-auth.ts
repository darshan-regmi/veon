/**
 * Admin check for API routes, with no service account and no firebase-admin.
 *
 * The caller's Firebase ID token is forwarded to the Firestore REST API to read
 * users/{uid}. Firestore verifies the token's signature and expiry and applies
 * firestore.rules, so the claims decoded here are only trusted once that read
 * succeeds.
 *
 * Returns null for an admin, otherwise the response to send back.
 */
export async function requireAdmin(request: Request): Promise<Response | null> {
  const refuse = (status: number, error: string) =>
    Response.json({ error }, { status });

  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return refuse(500, "Server is not configured");

  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return refuse(401, "Sign in required");

  let claims;
  try {
    claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  } catch {
    return refuse(401, "Invalid token");
  }
  // Rules out other Google credentials, which Firestore also accepts.
  if (
    claims?.iss !== `https://securetoken.google.com/${projectId}` ||
    claims.aud !== projectId ||
    typeof claims.sub !== "string" ||
    !/^[\w-]+$/.test(claims.sub)
  ) {
    return refuse(401, "Invalid token");
  }

  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${claims.sub}`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );
  if (res.status === 401) return refuse(401, "Invalid token");
  if (res.status === 403 || res.status === 404) return refuse(403, "Admins only");
  if (!res.ok) return refuse(502, "Could not check permissions");

  const doc: { fields?: { role?: { stringValue?: string } } } = await res.json();
  return doc.fields?.role?.stringValue === "admin" ? null : refuse(403, "Admins only");
}
