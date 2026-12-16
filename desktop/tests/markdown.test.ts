import assert from "node:assert/strict";
import test from "node:test";
import { CodeNode } from "@lexical/code-core";
import { TRANSFORMERS, $convertFromMarkdownString, $convertToMarkdownString } from "@lexical/markdown";
import { LinkNode } from "@lexical/link";
import { ListItemNode, ListNode } from "@lexical/list";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { createEditor } from "lexical";

test("imports and exports Markdown headings without flattening document content", () => {
  const markdown = "# Morning pages\n\nA **bold** thought.\n\n## Small observations";
  const editor = createEditor({
    namespace: "markdown-test",
    nodes: [HeadingNode, QuoteNode, LinkNode, CodeNode, ListNode, ListItemNode],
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
