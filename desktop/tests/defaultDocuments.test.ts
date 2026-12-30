import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { DEFAULT_DOCUMENTS } from "../src/defaultDocumentsCatalog.ts";
import { importDefaultDocumentsIfNeeded } from "../src/defaultDocuments.ts";

test("all default example documents exist in public/examples and are non-empty", () => {
    assert.ok(DEFAULT_DOCUMENTS.length >= 3);

    const ids = new Set<string>();
    for (const doc of DEFAULT_DOCUMENTS) {
        assert.ok(!ids.has(doc.id), `Duplicate default document id: ${doc.id}`);
        ids.add(doc.id);

        const filePath = path.resolve(
            import.meta.dirname,
            "..",
            "public",
            "examples",
            doc.file,
        );
        const content = readFileSync(filePath, "utf8");
        assert.ok(content.trim().length > 0, `${doc.file} should not be empty`);
        assert.ok(
            content.startsWith("# "),
            `${doc.file} should start with a Markdown H1 heading`,
        );
    }
});

test("importDefaultDocumentsIfNeeded imports all examples on fresh install", async () => {
    let folderCreated = false;
    const saved: Array<{ title: string; content: string }> = [];

    const imported = await importDefaultDocumentsIfNeeded({
        userFolderExists: async () => false,
        ensureUserFolder: async () => {
            folderCreated = true;
        },
        fetchMarkdown: async (doc) => `# ${doc.title}\n\nExample content for ${doc.id}.`,
        save: async (title, content) => {
            saved.push({ title, content });
            return `${title.toLowerCase()}-1`;
        },
    });

    assert.equal(imported, true);
    assert.equal(folderCreated, true);
    assert.equal(saved.length, DEFAULT_DOCUMENTS.length);
    assert.deepEqual(
        saved.map((item) => item.title),
        DEFAULT_DOCUMENTS.map((doc) => doc.title),
    );
});

test("importDefaultDocumentsIfNeeded skips import when user folder already exists", async () => {
    let fetched = false;
    let folderCreated = false;
    let savedCount = 0;

    const imported = await importDefaultDocumentsIfNeeded({
        userFolderExists: async () => true,
        ensureUserFolder: async () => {
            folderCreated = true;
        },
        fetchMarkdown: async () => {
            fetched = true;
            return "# Should not be fetched";
        },
        save: async () => {
            savedCount += 1;
            return "id";
        },
    });

    assert.equal(imported, false);
    assert.equal(fetched, false);
    assert.equal(folderCreated, false);
    assert.equal(savedCount, 0);
});

test("importDefaultDocumentsIfNeeded does not create user folder if fetching fails", async () => {
    let folderCreated = false;
    let savedCount = 0;

    await assert.rejects(
        () =>
            importDefaultDocumentsIfNeeded({
                userFolderExists: async () => false,
                ensureUserFolder: async () => {
                    folderCreated = true;
                },
                fetchMarkdown: async () => {
                    throw new Error("Fetch failed");
                },
                save: async () => {
                    savedCount += 1;
                    return "id";
                },
            }),
        /Fetch failed/,
    );

    assert.equal(folderCreated, false);
    assert.equal(savedCount, 0);
});
