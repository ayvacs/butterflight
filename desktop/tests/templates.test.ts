import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { DOCUMENT_TEMPLATES } from "../src/templateCatalog.ts";

test("all 6 document templates exist in public/templates and are non-empty", () => {
    assert.equal(DOCUMENT_TEMPLATES.length, 6);

    const expectedIds = [
        "daily-journal",
        "meeting-notes",
        "blog-post",
        "essay",
        "project-plan",
        "creative-writing",
    ];
    assert.deepEqual(
        DOCUMENT_TEMPLATES.map((t) => t.id),
        expectedIds,
    );

    for (const template of DOCUMENT_TEMPLATES) {
        const filePath = path.resolve(
            import.meta.dirname,
            "..",
            "public",
            "templates",
            template.file,
        );
        const content = readFileSync(filePath, "utf8");
        assert.ok(content.trim().length > 0, `${template.file} should not be empty`);
        assert.ok(
            content.startsWith("# "),
            `${template.file} should start with a Markdown H1 heading`,
        );
    }
});
