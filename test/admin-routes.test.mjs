import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";

// Lets node load the route files, which use Next's import aliases.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      specifier = new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href;
    } else if (specifier === "next/server") specifier = "next/server.js";
    return next(specifier, context);
  },
});

process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = "demo-veon";
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";

const { POST } = await import("../app/api/upload-url/route.ts");
const { GET } = await import("../app/api/github/release/route.ts");
const { isAllowedUploadPath } = await import("../lib/upload-path.ts");

const jwt = (claims) =>
  `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.y`;
const claims = {
  iss: "https://securetoken.google.com/demo-veon",
  aud: "demo-veon",
  sub: "user1",
};

// What Firestore answers when asked for users/user1.
let firestore;
let calls;
beforeEach(() => (calls = []));
globalThis.fetch = async (input) => {
  const url = String(input.url ?? input);
  calls.push(url);
  if (url.startsWith("https://firestore.googleapis.com/")) {
    return Response.json(firestore.body ?? {}, { status: firestore.status });
  }
  if (url.startsWith("https://example.supabase.co/")) {
    return Response.json({ url: "/object/upload/sign/Veon/a?token=signed" });
  }
  return Response.json({ tag_name: "v1" });
};
const role = (value) => ({
  status: 200,
  body: { fields: { role: { stringValue: value } } },
});

const routes = {
  upload: (headers) =>
    POST(
      new Request("http://test/api/upload-url", {
        method: "POST",
        headers,
        body: JSON.stringify({ path: "apps/1/icon_a.png" }),
      })
    ),
  release: (headers) => {
    const url = new URL("http://test/api/github/release?repo=darshan-regmi/veil");
    return GET(Object.assign(new Request(url, { headers }), { nextUrl: url }));
  },
};
const bearer = (token) => ({ authorization: `Bearer ${token}` });

const refusals = [
  ["no token", {}, role("admin"), 401],
  ["not a JWT", bearer("garbage"), role("admin"), 401],
  ["other project", bearer(jwt({ ...claims, aud: "other" })), role("admin"), 401],
  ["other issuer", bearer(jwt({ ...claims, iss: "x" })), role("admin"), 401],
  ["path in sub", bearer(jwt({ ...claims, sub: "a/../b" })), role("admin"), 401],
  ["rejected by Firestore", bearer(jwt(claims)), { status: 401 }, 401],
  ["rules deny", bearer(jwt(claims)), { status: 403 }, 403],
  ["no profile", bearer(jwt(claims)), { status: 404 }, 403],
  ["non-admin", bearer(jwt(claims)), role("user"), 403],
  ["Firestore down", bearer(jwt(claims)), { status: 500 }, 502],
];

for (const [route, call] of Object.entries(routes)) {
  for (const [name, headers, answer, status] of refusals) {
    test(`${route} refuses: ${name}`, async () => {
      firestore = answer;
      assert.equal((await call(headers)).status, status);
      // Neither Supabase nor GitHub was reached.
      assert.ok(calls.every((u) => u.startsWith("https://firestore.")), `${calls}`);
    });
  }

  test(`${route} accepts an admin`, async () => {
    firestore = role("admin");
    const res = await call(bearer(jwt(claims)));
    assert.equal(res.status, 200);
    if (route === "upload") assert.deepEqual(await res.json(), { token: "signed" });
  });
}

test("only the app's upload paths are allowed", () => {
  for (const path of [
    "apps/1700000000000/icon_My Logo.PNG",
    "apps/AbC123_1700000000000/screenshots/0_a.jpg",
    "books/1/cover_a.webp",
    "books/1/pdf_My Book (2).pdf",
  ]) {
    assert.ok(isAllowedUploadPath(path), path);
  }
  for (const path of [
    "icon_a.png",
    "apps/1/other_a.png",
    "apps/1/icon_a.html",
    "apps/../icon_a.png",
    "apps/1/icon_a/../../x.png",
    "apps/1/icon_a.html?.png",
    "apps/1/icon_%2e.png",
    "books/1/pdf_a.exe",
    "other/1/icon_a.png",
    "/apps/1/icon_a.png",
    undefined,
  ]) {
    assert.equal(isAllowedUploadPath(path), false, String(path));
  }
});
