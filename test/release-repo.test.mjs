import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedRepo } from "../lib/release-repo.ts";

test("only the site owner's repos are allowed", () => {
  assert.ok(isAllowedRepo("darshan-regmi/veil"));
  for (const repo of [
    "facebook/react",
    "darshan-regmi-x/veil",
    "darshan-regmi/..",
    "darshan-regmi/.",
    "darshan-regmi/veil/extra",
    "darshan-regmi/",
    "darshan-regmi",
  ]) {
    assert.equal(isAllowedRepo(repo), false, repo);
  }
});
