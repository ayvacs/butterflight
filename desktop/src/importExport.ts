const IMPORTABLE_EXTENSIONS = [".md", ".markdown", ".txt"];

type MarkdownBlock =
    | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
    | { type: "paragraph"; text: string }
    | { type: "blockquote"; text: string }
    | { type: "hr" }
    | { type: "list"; ordered: boolean; items: string[] }
    | { type: "code"; text: string };

/**
 * Return true if the filename has a supported Markdown or plain-text extension.
 */
export function isImportableFileName(filename: string): boolean {
    const lower = filename.trim().toLowerCase();
    return IMPORTABLE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Derive a clean document title from an imported file's first Markdown H1
 * heading, falling back to the formatted filename without extension.
 */
export function deriveTitleFromImport(filename: string, content: string): string {
    const lines = content.replace(/\r\n?/g, "\n").split("\n");
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed === "") {
            continue;
        }
        const h1Match = trimmed.match(/^#\s+(.+)$/);
        if (h1Match) {
            return h1Match[1].trim();
        }
        break;
    }

    const base = filename
        .trim()
        .replace(/\.(md|markdown|txt)$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();

    return base || "Untitled document";
}

/**
 * Build a safe download filename from a document title and extension.
 */
export function getExportFilename(title: string, extension: string): string {
    const slug =
        title
            .trim()
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "untitled-document";

    const cleanExt = extension.replace(/^\./, "");
    return `${slug}.${cleanExt}`;
}

function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
    const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
    const blocks: MarkdownBlock[] = [];
    let i = 0;

    while (i < lines.length) {
        const trimmed = lines[i].trim();

        if (trimmed === "") {
            i += 1;
            continue;
        }

        const fenceMatch = trimmed.match(/^(`{3,})/);
        if (fenceMatch) {
            const fence = fenceMatch[1];
            const codeLines: string[] = [];
            i += 1;
            while (i < lines.length && !lines[i].trim().startsWith(fence)) {
                codeLines.push(lines[i]);
                i += 1;
            }
            if (i < lines.length) {
                i += 1;
            }
            blocks.push({ type: "code", text: codeLines.join("\n") });
            continue;
        }

        if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
            blocks.push({ type: "hr" });
            i += 1;
            continue;
        }

        const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
        if (headingMatch) {
            blocks.push({
                type: "heading",
                level: headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6,
                text: headingMatch[2].trim(),
            });
            i += 1;
            continue;
        }

        if (trimmed.startsWith("> ")) {
            const quoteLines: string[] = [];
            while (i < lines.length && lines[i].trim().startsWith("> ")) {
                quoteLines.push(lines[i].trim().slice(2));
                i += 1;
            }
            blocks.push({ type: "blockquote", text: quoteLines.join(" ") });
            continue;
        }

        const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
        const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
        if (ulMatch || olMatch) {
            const ordered = Boolean(olMatch);
            const items: string[] = [];
            while (i < lines.length) {
                const current = lines[i].trim();
                const match = ordered
                    ? current.match(/^\d+\.\s+(.+)$/)
                    : current.match(/^[-*]\s+(.+)$/);
                if (!match) {
                    break;
                }
                items.push(match[1]);
                i += 1;
            }
            blocks.push({ type: "list", ordered, items });
            continue;
        }

        const paragraphLines: string[] = [trimmed];
        i += 1;
        while (i < lines.length) {
            const next = lines[i].trim();
            if (
                next === "" ||
                /^#{1,6}\s+/.test(next) ||
                /^`{3,}/.test(next) ||
                /^> /.test(next) ||
                /^[-*]\s+/.test(next) ||
                /^\d+\.\s+/.test(next) ||
                /^(-{3,}|\*{3,}|_{3,})$/.test(next)
            ) {
                break;
            }
            paragraphLines.push(next);
            i += 1;
        }
        blocks.push({ type: "paragraph", text: paragraphLines.join(" ") });
    }

    return blocks;
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function renderInlineHtml(text: string): string {
    return escapeHtml(text)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
        .replace(/\*([^*]+)\*/g, "<em>$1</em>")
        .replace(/~~([^~]+)~~/g, "<del>$1</del>")
        .replace(
            /\[([^\]]+)\]\(([^)]+)\)/g,
            '<a href="$2" rel="noopener noreferrer">$1</a>',
        );
}

function renderBlockHtml(block: MarkdownBlock): string {
    switch (block.type) {
        case "heading":
            return `<h${block.level}>${renderInlineHtml(block.text)}</h${block.level}>`;
        case "paragraph":
            return `<p>${renderInlineHtml(block.text)}</p>`;
        case "blockquote":
            return `<blockquote>${renderInlineHtml(block.text)}</blockquote>`;
        case "hr":
            return "<hr />";
        case "code":
            return `<pre><code>${escapeHtml(block.text)}</code></pre>`;
        case "list": {
            const tag = block.ordered ? "ol" : "ul";
            const items = block.items
                .map((item) => `<li>${renderInlineHtml(item)}</li>`)
                .join("");
            return `<${tag}>${items}</${tag}>`;
        }
    }
}

/**
 * Convert a Butterflight title and Markdown body into a standalone HTML5 document.
 */
export function exportToHtml(title: string, content: string): string {
    const cleanTitle = title.trim() || "Untitled document";
    const blocks = parseMarkdownBlocks(content);
    const bodyHtml = blocks.map(renderBlockHtml).join("\n        ");

    return `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(cleanTitle)}</title>
    <style>
        body {
            max-width: 720px;
            margin: 48px auto;
            padding: 0 24px;
            color: #292a35;
            font: 17px/1.75 Georgia, "Times New Roman", serif;
        }
        h1, h2, h3, h4, h5, h6 { line-height: 1.25; margin-top: 1.6em; }
        blockquote {
            margin: 18px 0;
            padding: 4px 0 4px 18px;
            border-left: 3px solid #d7d0e9;
            color: #65636f;
        }
        pre {
            padding: 14px;
            border-radius: 8px;
            background: #f5f3f8;
            overflow-x: auto;
            font: 14px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        code {
            padding: 0.1em 0.3em;
            border-radius: 4px;
            background: #f1eff4;
            font: 0.88em ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        pre code { padding: 0; background: transparent; }
        hr { height: 1px; margin: 24px 0; border: 0; background: #d9d5df; }
    </style>
</head>
<body>
    <article>
        <h1>${escapeHtml(cleanTitle)}</h1>
        ${bodyHtml}
    </article>
</body>
</html>
`;
}

/**
 * Convert a Butterflight title and Markdown body into clean plain text.
 */
export function exportToPlainText(title: string, content: string): string {
    const cleanTitle = title.trim() || "Untitled document";
    const stripped = content
        .replace(/\r\n?/g, "\n")
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[`*_~>]/g, "")
        .trim();

    return stripped ? `${cleanTitle}\n\n${stripped}\n` : `${cleanTitle}\n`;
}

/**
 * Trigger a client-side file download in the desktop webview or browser.
 */
export function triggerFileDownload(
    filename: string,
    content: string,
    mimeType: string,
): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
