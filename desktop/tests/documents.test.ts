import assert from "node:assert/strict";
import test from "node:test";
import {
    getErrorMessage,
    loadDocumentsFromEntries,
    parseManifest,
} from "../src/documents.ts";

test("loadDocumentsFromEntries skips unreadable files without failing the library", async () => {
    const manifest = parseManifest({
        manifestVersion: 1,
        documents: [
            {
                id: "first",
                title: "First Note",
                file: "first.md",
                updatedAt: "2026-12-20T10:00:00Z",
                contentFormatVersion: 2,
            },
            {
                id: "missing",
                title: "Missing Note",
                file: "missing.md",
                updatedAt: "2026-12-21T10:00:00Z",
                contentFormatVersion: 2,
            },
            {
                id: "third",
                title: "Third Note",
                file: "third.md",
                updatedAt: "2026-12-22T10:00:00Z",
                contentFormatVersion: 2,
            },
        ],
    });

    const files: Record<string, string> = {
        "first.md": "Hello world",
        "third.md": "Still readable",
    };

    const { documents, skippedTitles } = await loadDocumentsFromEntries(
        manifest.documents,
        async (file) => {
            if (!(file in files)) {
                throw new Error(`ENOENT: ${file}`);
            }
            return files[file];
        },
    );

    assert.deepEqual(
        documents.map((doc) => doc.id),
        ["first", "third"],
    );
    assert.deepEqual(skippedTitles, ["Missing Note"]);
});

test("getErrorMessage extracts messages from Error, string, and object rejections", () => {
    assert.equal(
        getErrorMessage(new Error("Boom"), "Fallback"),
        "Boom",
    );
    assert.equal(
        getErrorMessage("Permission denied", "Fallback"),
        "Permission denied",
    );
    assert.equal(
        getErrorMessage({ message: "IPC failed" }, "Fallback"),
        "IPC failed",
    );
    assert.equal(getErrorMessage("   ", "Fallback"), "Fallback");
    assert.equal(getErrorMessage(null, "Fallback"), "Fallback");
});
