import assert from "node:assert/strict";
import test from "node:test";
import {
    formatWordDelta,
    getSnapshotsToPrune,
    sanitizeDocumentId,
    shouldCreateSnapshot,
    sortSnapshotsNewestFirst,
    type DocumentSnapshot,
} from "../src/history.ts";

function makeSnapshot(
    id: string,
    savedAt: string,
    overrides: Partial<DocumentSnapshot> = {},
): DocumentSnapshot {
    return {
        id,
        documentId: "morning-pages",
        title: "Morning pages",
        content: "Hello world",
        savedAt,
        wordCount: 2,
        reason: "save",
        ...overrides,
    };
}

test("sanitizeDocumentId rejects path traversal and empty values", () => {
    assert.equal(sanitizeDocumentId(" morning-pages "), "morning-pages");
    assert.throws(() => sanitizeDocumentId(""));
    assert.throws(() => sanitizeDocumentId(".."));
    assert.throws(() => sanitizeDocumentId("../secret"));
    assert.throws(() => sanitizeDocumentId("a\\b"));
});

test("shouldCreateSnapshot skips identical title and content", () => {
    const latest = makeSnapshot("1", "2026-12-23T10:00:00Z");

    assert.equal(
        shouldCreateSnapshot(latest, "Morning pages", "Hello world"),
        false,
    );
    assert.equal(
        shouldCreateSnapshot(latest, "Morning pages v2", "Hello world"),
        true,
    );
    assert.equal(
        shouldCreateSnapshot(latest, "Morning pages", "Updated content"),
        true,
    );
    assert.equal(shouldCreateSnapshot(null, "Morning pages", "Hello"), true);
});

test("sortSnapshotsNewestFirst orders descending and getSnapshotsToPrune trims oldest", () => {
    const s1 = makeSnapshot("1", "2026-12-23T10:00:00Z");
    const s2 = makeSnapshot("2", "2026-12-23T12:00:00Z");
    const s3 = makeSnapshot("3", "2026-12-23T11:00:00Z");

    const sorted = sortSnapshotsNewestFirst([s1, s2, s3]);
    assert.deepEqual(
        sorted.map((s) => s.id),
        ["2", "3", "1"],
    );

    const pruned = getSnapshotsToPrune(sorted, 2);
    assert.deepEqual(
        pruned.map((s) => s.id),
        ["1"],
    );
});

test("formatWordDelta formats positive, negative, zero, and initial deltas", () => {
    assert.equal(formatWordDelta(10, null), "Initial snapshot");
    assert.equal(formatWordDelta(10, 10), "No word change");
    assert.equal(formatWordDelta(11, 10), "+1 word");
    assert.equal(formatWordDelta(15, 10), "+5 words");
    assert.equal(formatWordDelta(9, 10), "-1 word");
    assert.equal(formatWordDelta(4, 10), "-6 words");
});
