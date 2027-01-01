// Run with `pnpm run test:rules` (starts the Firestore emulator).
import { readFileSync } from "node:fs";
import { after, before, beforeEach, test } from "node:test";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

let env;
const anon = () => env.unauthenticatedContext().firestore();
const as = (uid) => env.authenticatedContext(uid).firestore();
const profile = { email: "a@example.com", role: "user", createdAt: new Date() };

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-veon",
    firestore: { rules: readFileSync(process.env.RULES ?? "firestore.rules", "utf8") },
  });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/boss"), { ...profile, role: "admin" });
    await setDoc(doc(db, "users/bob"), profile);
    for (const c of ["apps", "books"]) {
      await setDoc(doc(db, c, "one"), { slug: "one", downloads: 5, featured: true, createdAt: new Date() });
      await setDoc(doc(db, c, "nocount"), { slug: "nocount" });
    }
  });
});

test("sign-up creates only a plain user, once, for yourself", async () => {
  const mine = doc(as("eve"), "users/eve");
  await assertSucceeds(getDoc(mine)); // Google sign-in checks existence first
  await assertFails(setDoc(mine, { ...profile, role: "admin" }));
  await assertFails(setDoc(mine, { ...profile, extra: 1 }));
  await assertFails(setDoc(doc(as("eve"), "users/other"), profile));
  await assertFails(setDoc(doc(anon(), "users/eve"), profile));
  await assertSucceeds(setDoc(mine, { ...profile, displayName: null, photoURL: null }));
  await assertFails(updateDoc(mine, { role: "admin" }));
  await assertFails(deleteDoc(mine));
});

test("user docs are private except to admins", async () => {
  await assertSucceeds(getDoc(doc(as("bob"), "users/bob")));
  await assertFails(getDoc(doc(as("bob"), "users/boss")));
  await assertFails(getDocs(collection(as("bob"), "users")));
  await assertSucceeds(getDocs(collection(as("boss"), "users")));
});

for (const c of ["apps", "books"]) {
  test(`${c}: public reads and the app's queries`, async () => {
    const col = collection(anon(), c);
    await assertSucceeds(getDocs(col));
    await assertSucceeds(getDocs(query(col, where("slug", "==", "one"))));
    await assertSucceeds(getDocs(query(col, orderBy("createdAt", "desc"))));
    await assertSucceeds(getDoc(doc(anon(), c, "one")));
  });

  test(`${c}: visitors can only add one download`, async () => {
    for (const db of [anon(), as("bob")]) {
      const ref = doc(db, c, "one");
      await assertSucceeds(updateDoc(ref, { downloads: increment(1) }));
      await assertFails(updateDoc(ref, { downloads: increment(2) }));
      await assertFails(updateDoc(ref, { downloads: increment(-1) }));
      await assertFails(updateDoc(ref, { downloads: increment(1), slug: "x" }));
      await assertFails(updateDoc(ref, { slug: "x" }));
      await assertFails(deleteDoc(ref));
      await assertFails(addDoc(collection(db, c), { slug: "x" }));
    }
    await assertSucceeds(updateDoc(doc(anon(), c, "nocount"), { downloads: increment(1) }));
  });

  test(`${c}: admins can create, edit and delete`, async () => {
    await assertSucceeds(addDoc(collection(as("boss"), c), { slug: "new", downloads: 0 }));
    await assertSucceeds(updateDoc(doc(as("boss"), c, "one"), { slug: "renamed" }));
    await assertSucceeds(deleteDoc(doc(as("boss"), c, "one")));
  });
}

test("anything else is closed", async () => {
  await assertFails(getDoc(doc(as("boss"), "secrets/x")));
});
