import assert from "node:assert/strict";
import test from "node:test";
import {
  getDocumentCountLabel,
  getResultsCountLabel,
  getVisibleDocuments,
} from "../src/library.ts";
import type { SavedDocument } from "../src/documents.ts";

const documents: SavedDocument[] = [
  {
    id: "zeta",
    title: "zeta",
    searchText: "A quiet morning",
    excerpt: "",
    updatedAt: "",
    updatedAtTimestamp: 10,
    wordCount: 0,
    color: "lavender",
  },
  {
    id: "alpha",
    title: "Alpha",
    searchText: "Other thoughts",
    excerpt: "",
    updatedAt: "",
    updatedAtTimestamp: 20,
    wordCount: 0,
    color: "peach",
  },
];

test("searches titles and full text without changing the source order", () => {
  const sourceIds = documents.map(({ id }) => id);

  assert.deepEqual(
    getVisibleDocuments(documents, " MORNING ", "recent").map(({ id }) => id),
    ["zeta"],
  );
  assert.deepEqual(
    getVisibleDocuments(documents, "ALPHA", "recent").map(({ id }) => id),
    ["alpha"],
  );
  assert.deepEqual(
    getVisibleDocuments(documents, "", "recent").map(({ id }) => id),
    ["alpha", "zeta"],
  );
  assert.deepEqual(documents.map(({ id }) => id), sourceIds);
});

test("sorts by title without case sensitivity", () => {
  assert.deepEqual(
    getVisibleDocuments(documents, "", "title").map(({ id }) => id),
    ["alpha", "zeta"],
  );
});

test("formats singular, plural, loading, and error labels", () => {
  assert.equal(getDocumentCountLabel(1, false, false), "1 document in your library");
  assert.equal(getDocumentCountLabel(2, false, false), "2 documents in your library");
  assert.equal(getDocumentCountLabel(0, true, false), "Loading documents...");
  assert.equal(getDocumentCountLabel(0, false, true), "Unable to load documents");
  assert.equal(getResultsCountLabel(1, " query "), "1 match for “query”");
  assert.equal(getResultsCountLabel(2, ""), "Showing 2 documents");
});
