import assert from "node:assert/strict";
import test from "node:test";
import {
    deriveTitleFromImport,
    exportToHtml,
    exportToPlainText,
    getExportFilename,
    isImportableFileName,
} from "../src/importExport.ts";

test("isImportableFileName accepts markdown and text files case-insensitively", () => {
    assert.equal(isImportableFileName("notes.md"), true);
    assert.equal(isImportableFileName("draft.MARKDOWN"), true);
    assert.equal(isImportableFileName("journal.txt"), true);
    assert.equal(isImportableFileName("image.png"), false);
    assert.equal(isImportableFileName("archive.zip"), false);
});

test("deriveTitleFromImport prefers first H1 heading and falls back to filename", () => {
    assert.equal(
        deriveTitleFromImport("rough-notes.md", "\n# Morning Reflections\n\nBody"),
        "Morning Reflections",
    );
    assert.equal(
        deriveTitleFromImport("my_draft-notes.txt", "Just plain text."),
        "my draft notes",
    );
});

test("getExportFilename slugifies titles cleanly", () => {
    assert.equal(
        getExportFilename("Morning Pages: Day 1!", "md"),
        "morning-pages-day-1.md",
    );
    assert.equal(getExportFilename("   ", ".html"), "untitled-document.html");
});

test("exportToHtml escapes HTML and renders Markdown blocks", () => {
    const html = exportToHtml("My <Draft>", "Hello **world**.\n\n- Item 1");
    assert.ok(html.includes("<title>My &lt;Draft&gt;</title>"));
    assert.ok(html.includes("<p>Hello <strong>world</strong>.</p>"));
    assert.ok(html.includes("<ul><li>Item 1</li></ul>"));
});

test("exportToPlainText strips Markdown formatting", () => {
    const txt = exportToPlainText("Draft", "# Heading\n\nHello **world**.");
    assert.equal(txt, "Draft\n\nHeading\n\nHello world.\n");
});
