import assert from "node:assert/strict";
import test from "node:test";
import { CodeNode } from "@lexical/code-core";
import { TRANSFORMERS, $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { createEditor } from "lexical";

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
    $convertFromMarkdownString(markdown, TRANSFORMERS, undefined, { shouldPreserveNewLines: true });
  }, { discrete: true });

  const savedMarkdown = editor.getEditorState().read(() => $convertToMarkdownString(
    TRANSFORMERS,
    undefined,
    { shouldPreserveNewLines: true },
  ));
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
    $convertFromMarkdownString(markdown, TRANSFORMERS, undefined, {
      shouldPreserveNewLines: true,
    });
  }, { discrete: true });

  const savedMarkdown = editor.getEditorState().read(() =>
    $convertToMarkdownString(TRANSFORMERS, undefined, {
      shouldPreserveNewLines: true,
    }),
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
