import assert from "node:assert/strict";
import test from "node:test";
import { parseManifest } from "../src/documents.ts";

test("migrates an unversioned manifest and retains extension fields", () => {
  const parsed = parseManifest({
    owner: "writer",
    documents: [
      {
        id: "draft",
        title: "Draft",
        file: "draft.md",
        updatedAt: "2026-12-14T12:00:00Z",
        color: "mint",
      },
    ],
  });

  assert.equal(parsed.manifestVersion, 1);
  assert.equal(parsed.owner, "writer");
  assert.equal(parsed.documents[0].contentFormatVersion, 1);
  assert.equal(parsed.documents[0].color, "mint");
});

test("preserves extension fields in a supported versioned manifest", () => {
  const parsed = parseManifest({
    manifestVersion: 1,
    preferences: { sort: "title" },
    documents: [
      {
        id: "draft",
        title: "Draft",
        file: "draft.md",
        updatedAt: "2026-12-14T12:00:00Z",
        contentFormatVersion: 2,
        tags: ["notes"],
      },
    ],
  });

  assert.deepEqual(parsed.preferences, { sort: "title" });
  assert.deepEqual(parsed.documents[0].tags, ["notes"]);
});

test("rejects a future manifest version without parsing or rewriting its contents", () => {
  assert.throws(
    () => parseManifest({ manifestVersion: 2, documents: "future schema" }),
    /supports up to version 1/,
  );
});

test("rejects malformed manifest versions instead of treating them as legacy", () => {
  assert.throws(
    () => parseManifest({ manifestVersion: null, documents: [] }),
    /manifestVersion.*non-negative integer/,
  );
});
