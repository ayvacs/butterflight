import assert from "node:assert/strict";
import test from "node:test";
import { CodeNode } from "@lexical/code-core";
import { TRANSFORMERS, $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { $getRoot, createEditor } from "lexical";
import { createExcerpt } from "../src/documents.ts";

test("imports and exports Markdown headings without flattening document content", () => {
  const markdown = "# Morning pages\n\nA **bold** thought.\n\n## Small observations";
  const editor = createEditor({
    namespace: "markdown-test",
    nodes: [HeadingNode, QuoteNode, LinkNode, CodeNode, ListNode, ListItemNode, HorizontalRuleNode],
    onError(error) {
      throw error;
    },
  });

  editor.update(() => {
    $convertFromMarkdownString(markdown, TRANSFORMERS);
  }, { discrete: true });

  const savedMarkdown = editor.getEditorState().read(() => $convertToMarkdownString(TRANSFORMERS));
  assert.match(savedMarkdown, /^# Morning pages/m);
  assert.match(savedMarkdown, /\*\*bold\*\*/);
  assert.match(savedMarkdown, /^## Small observations/m);
});

test("imports and exports rich inline and block Markdown features", () => {
  const markdown = [
    "> A quoted thought.",
    "",
    "- First item",
    "- Second item",
    "",
    "1. One",
    "2. Two",
    "",
    "~~Struck~~, `code`, [a link](https://example.com)",
    "",
    "---",
    "",
    "```ts",
    "const answer = 42;",
    "```",
  ].join("\n");
  const editor = createEditor({
    namespace: "rich-markdown-test",
    nodes: [HeadingNode, QuoteNode, LinkNode, CodeNode, ListNode, ListItemNode, HorizontalRuleNode],
    onError(error) {
      throw error;
    },
  });

  editor.update(() => {
    $convertFromMarkdownString(markdown, TRANSFORMERS);
  }, { discrete: true });

  const savedMarkdown = editor.getEditorState().read(() =>
    $convertToMarkdownString(TRANSFORMERS),
  );

  assert.match(savedMarkdown, /^> A quoted thought\./m);
  assert.match(savedMarkdown, /^- First item/m);
  assert.match(savedMarkdown, /^1\. One/m);
  assert.match(savedMarkdown, /~~Struck~~/);
  assert.match(savedMarkdown, /`code`/);
  assert.match(savedMarkdown, /\[a link\]\(https:\/\/example\.com\)/);
  assert.match(savedMarkdown, /^---$/m);
  assert.match(savedMarkdown, /```ts/m);
});

test("treats double newlines as two paragraphs with no blank line between them", () => {
  const markdown = "First paragraph.\n\nSecond paragraph.";
  const editor = createEditor({
    namespace: "paragraph-spacing-test",
    nodes: [HeadingNode, QuoteNode, LinkNode, CodeNode, ListNode, ListItemNode, HorizontalRuleNode],
    onError(error) {
      throw error;
    },
  });

  editor.update(() => {
    $convertFromMarkdownString(markdown, TRANSFORMERS);
  }, { discrete: true });

  const paragraphs = editor.getEditorState().read(() =>
    $getRoot().getChildren().map((node) => ({
      type: node.getType(),
      text: node.getTextContent(),
    })),
  );

  assert.deepEqual(paragraphs, [
    { type: "paragraph", text: "First paragraph." },
    { type: "paragraph", text: "Second paragraph." },
  ]);

  const savedMarkdown = editor.getEditorState().read(() =>
    $convertToMarkdownString(TRANSFORMERS),
  );
  assert.equal(savedMarkdown, markdown);
});

test("createExcerpt strips block and inline Markdown without corrupting prose", () => {
  const markdown = [
    "# Morning pages ##",
    "",
    "> > A **bold** and *italic* and ***both*** note.",
    "",
    "- One",
    "+ Two",
    "1. Three",
    "- [x] Done",
    "",
    "---",
    "",
    "~~Struck~~, ==highlighted==, `code_var`, [Wiki](https://en.wikipedia.org/wiki/Markdown_(markup)), ![Photo](https://example.com/a_(1).png)",
    "",
    "```ts",
    "const answer = 2 * 3;",
    "```",
  ].join("\n");

  const excerpt = createExcerpt(markdown);
  assert.equal(
    excerpt,
    "Morning pages A bold and italic and both note. One Two Three Done Struck, highlighted, code_var, Wiki, Photo const answer = 2 * 3;",
  );
});

test("createExcerpt strips mid-word and multi-word highlight markers", () => {
  const markdown =
    "Small o==bservations== ==The library doors make a soft double-thunk when they close.==";
  assert.equal(
    createExcerpt(markdown),
    "Small observations The library doors make a soft double-thunk when they close.",
  );
});

test("createExcerpt preserves literal symbols and escaped characters in prose", () => {
  const markdown = "Use snake_case_var when 2 * 3 = 6, x > y, ~10ms, and \\*literal\\*.";
  assert.equal(
    createExcerpt(markdown),
    "Use snake_case_var when 2 * 3 = 6, x > y, ~10ms, and *literal*.",
  );
});

test("createExcerpt returns Empty document when only formatting markers exist", () => {
  assert.equal(createExcerpt("# \n\n---\n\n> "), "Empty document");
});
