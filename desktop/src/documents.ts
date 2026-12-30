import {
    BaseDirectory,
    exists,
    mkdir,
    readTextFile,
    writeTextFile,
} from "@tauri-apps/plugin-fs";
import { ensureDefaultDocuments } from "./defaultDocuments.ts";

type DocumentColor = "lavender" | "peach" | "sage" | "blue";
type ContentFormatVersion = 1 | 2;

export type SavedDocument = {
    id: string;
    title: string;
    searchText: string;
    excerpt: string;
    updatedAt: string;
    updatedAtTimestamp: number;
    wordCount: number;
    color: DocumentColor;
};

export type OpenDocument = SavedDocument & {
    content: string;
    file: string;
};

type ManifestEntry = Record<string, unknown> & {
    id: string;
    title: string;
    file: string;
    updatedAt: string;
    contentFormatVersion: ContentFormatVersion;
};

type Manifest = Record<string, unknown> & {
    manifestVersion: number;
    documents: ManifestEntry[];
};

const documentColors: DocumentColor[] = ["lavender", "peach", "sage", "blue"];
const manifestPath = ".butterflight/manifest.json";
const currentManifestVersion = 1;

// Manifest extensions are allowed, so only require a plain object here.
// Check whether parsed JSON is a non-array object.
function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Validate one manifest document and apply defaults for older entries.
function parseManifestEntry(value: unknown, index: number): ManifestEntry {
    if (!isRecord(value)) {
        throw new Error(`Document ${index + 1} in manifest.json must be an object.`);
    }

    const { id, title, file, updatedAt } = value;
    // Older libraries omit this field and use the original content format.
    const contentFormatVersion = Object.prototype.hasOwnProperty.call(
        value,
        "contentFormatVersion",
    )
        ? value.contentFormatVersion
        : 1;

    if (
        typeof id !== "string" ||
        id.trim() === "" ||
        typeof title !== "string" ||
        title.trim() === "" ||
        typeof file !== "string" ||
        file.trim() === "" ||
        typeof updatedAt !== "string" ||
        Number.isNaN(Date.parse(updatedAt)) ||
        (contentFormatVersion !== 1 && contentFormatVersion !== 2)
    ) {
        throw new Error(
            `Document ${index + 1} in manifest.json must have a non-empty id, title, filename, and valid updatedAt date.`,
        );
    }

    const filename = file.trim();
    if (
        filename === "." ||
        filename === ".." ||
        filename.includes("/") ||
        filename.includes("\\")
    ) {
        throw new Error(
            `Document ${index + 1} in manifest.json must use a filename directly inside the docs folder.`,
        );
    }

    return {
        ...value,
        id: id.trim(),
        title: title.trim(),
        file: filename,
        updatedAt,
        contentFormatVersion,
    };
}

// Validate a library manifest while retaining supported extension fields.
export function parseManifest(value: unknown): Manifest {
    if (!isRecord(value)) {
        throw new Error("manifest.json must contain a JSON object.");
    }

    const manifestVersion = Object.prototype.hasOwnProperty.call(
        value,
        "manifestVersion",
    )
        ? value.manifestVersion
        : 0;
    if (
        typeof manifestVersion !== "number" ||
        !Number.isInteger(manifestVersion) ||
        manifestVersion < 0
    ) {
        throw new Error('manifest.json "manifestVersion" must be a non-negative integer.');
    }
    // Never rewrite a library whose schema this app does not understand.
    if (manifestVersion > currentManifestVersion) {
        throw new Error(
            `This library uses manifest version ${manifestVersion}, but this version of Butterflight supports up to version ${currentManifestVersion}. Update Butterflight to open or save these documents.`,
        );
    }
    if (!Array.isArray(value.documents)) {
        throw new Error('manifest.json must contain a "documents" array.');
    }

    const entries = value.documents.map((item, index) =>
        parseManifestEntry(item, index),
    );

    const ids = new Set<string>();
    for (const entry of entries) {
        if (ids.has(entry.id)) {
            throw new Error(`Duplicate document id "${entry.id}" in manifest.json.`);
        }
        ids.add(entry.id);
    }

    return {
        ...value,
        manifestVersion: currentManifestVersion,
        documents: entries,
    };
}

// Strip inline Markdown syntax while preserving literal punctuation in prose.
function stripInlineMarkdown(line: string): string {
    // Protect inline code spans and backslash escapes so they are not treated as formatting.
    const codeSpans: string[] = [];
    const escapes: string[] = [];
    let text = line
        .replace(/(`+)([\s\S]*?)\1/g, (_match, _ticks, code: string) => {
            const token = `\u0000CODE${codeSpans.length}\u0000`;
            codeSpans.push(code);
            return token;
        })
        .replace(/\\([\\`*_{}[\]()#+\-.!~>=|])/g, (_match, escaped: string) => {
            const token = `\u0000ESC${escapes.length}\u0000`;
            escapes.push(escaped);
            return token;
        });

    text = text
        // Images and links (supporting one level of balanced parentheses in URLs).
        .replace(
            /!\[([^\]]*)\]\((?:[^()\s]+|\([^)]*\))*(?:\s+["'][^"']*["'])?\)/g,
            "$1",
        )
        .replace(/!\[([^\]]*)\]\[[^\]]*\]/g, "$1")
        .replace(
            /\[([^\]]+)\]\((?:[^()\s]+|\([^)]*\))*(?:\s+["'][^"']*["'])?\)/g,
            "$1",
        )
        .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
        .replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/gi, "$1")
        // Bold, italic, highlight, and strikethrough.
        .replace(/\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*/g, "$1")
        .replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g, "$1")
        .replace(/\*(?=\S)(.+?)(?<=\S)\*/g, "$1")
        .replace(
            /(^|[^\p{L}\p{N}_])(___|__|_)(?=\S)(.+?)(?<=\S)\2(?=$|[^\p{L}\p{N}_])/gu,
            "$1$3",
        )
        .replace(/==(?=\S)(.+?)(?<=\S)==/g, "$1")
        .replace(/~~(?=\S)(.+?)(?<=\S)~~/g, "$1");

    return text
        .replace(/\u0000ESC(\d+)\u0000/g, (_match, index: string) => {
            return escapes[Number(index)] ?? "";
        })
        .replace(/\u0000CODE(\d+)\u0000/g, (_match, index: string) => {
            return codeSpans[Number(index)] ?? "";
        });
}

// Build a short plain-text preview from Markdown content.
export function createExcerpt(content: string): string {
    const normalized = content
        .replace(/\r\n?/g, "\n")
        .replace(/<!--[\s\S]*?-->/g, " ");
    const lines = normalized.split("\n");
    const parts: string[] = [];
    let codeFence: { char: string; length: number } | null = null;

    for (const rawLine of lines) {
        if (codeFence) {
            const closeMatch = rawLine.match(/^\s*(`{3,}|~{3,})\s*$/);
            if (
                closeMatch &&
                closeMatch[1][0] === codeFence.char &&
                closeMatch[1].length >= codeFence.length
            ) {
                codeFence = null;
            } else {
                const trimmed = rawLine.trim();
                if (trimmed) {
                    parts.push(trimmed);
                }
            }
            continue;
        }

        const openMatch = rawLine.match(/^\s*(`{3,}|~{3,})([^\n]*)$/);
        if (
            openMatch &&
            !(openMatch[1][0] === "`" && openMatch[2].includes("`"))
        ) {
            codeFence = {
                char: openMatch[1][0],
                length: openMatch[1].length,
            };
            continue;
        }

        // Skip thematic breaks, setext heading underlines, link definitions, and table separators.
        if (
            /^\s*(?:[-*_]\s*){3,}$/.test(rawLine) ||
            /^\s*=+\s*$/.test(rawLine) ||
            /^\s*-+\s*$/.test(rawLine) ||
            /^\s*\[[^\]]+\]:\s+\S+.*$/.test(rawLine) ||
            /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(rawLine)
        ) {
            continue;
        }

        let line = rawLine
            .replace(/^\s*(?:>\s?)+/, "")
            .replace(/^\s*#{1,6}(?:\s+|$)/, "")
            .replace(/\s+#+\s*$/, "")
            .replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "");

        if (/^\s*\|.*\|\s*$/.test(line)) {
            line = line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").replace(/\|/g, " ");
        }

        const cleaned = stripInlineMarkdown(line).trim();
        if (cleaned) {
            parts.push(cleaned);
        }
    }

    const text = parts.join(" ").replace(/\s+/g, " ").trim();

    if (text.length === 0) {
        return "Empty document";
    }

    return text.length > 180 ? `${text.slice(0, 177).trimEnd()}...` : text;
}

// Count whitespace-separated words in document text.
function countWords(content: string): number {
    const text = content.trim();
    return text === "" ? 0 : text.split(/\s+/).length;
}

// Normalize line endings and apply the document's stored text format rules.
function normalizeContent(
    content: string,
    formatVersion: ContentFormatVersion,
): string {
    const normalizedLineEndings = content.replace(/\r\n?/g, "\n");
    // Version 1 collapsed blank lines; version 2 preserves them as written.
    return formatVersion === 1
        ? normalizedLineEndings.replace(/\n\n/g, "\n")
        : normalizedLineEndings;
}

// Turn a manifest timestamp into the date label shown in the library.
function formatUpdatedAt(updatedAt: string): string {
    const date = new Date(updatedAt);
    return `Edited ${date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    })}`;
}

// Read and parse the library manifest, or return an empty library if absent.
async function readManifest(): Promise<Manifest> {
    const hasManifest = await exists(manifestPath, {
        baseDir: BaseDirectory.Home,
    });
    if (!hasManifest) {
        return { manifestVersion: currentManifestVersion, documents: [] };
    }

    const rawManifest = await readTextFile(manifestPath, {
        baseDir: BaseDirectory.Home,
    });

    let manifest: unknown;
    try {
        manifest = JSON.parse(rawManifest);
    } catch {
        throw new Error("manifest.json is not valid JSON.");
    }

    return parseManifest(manifest);
}

// Extract a readable message from Error instances, Tauri string rejections, or error objects.
export function getErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message.trim() !== "") {
        return error.message;
    }
    if (typeof error === "string" && error.trim() !== "") {
        return error;
    }
    if (isRecord(error) && typeof error.message === "string" && error.message.trim() !== "") {
        return error.message;
    }
    return fallback;
}

// Load documents from validated manifest entries while skipping individual unreadable files.
export async function loadDocumentsFromEntries(
    entries: ManifestEntry[],
    readFile: (file: string) => Promise<string>,
): Promise<{ documents: SavedDocument[]; skippedTitles: string[] }> {
    const results = await Promise.allSettled(
        entries.map(async (entry, index): Promise<SavedDocument> => {
            const rawContent = await readFile(entry.file);
            const content = normalizeContent(rawContent, entry.contentFormatVersion);

            return {
                id: entry.id,
                title: entry.title,
                searchText: content,
                excerpt: createExcerpt(content),
                updatedAt: formatUpdatedAt(entry.updatedAt),
                updatedAtTimestamp: Date.parse(entry.updatedAt),
                wordCount: countWords(content),
                color: documentColors[index % documentColors.length],
            };
        }),
    );

    const documents: SavedDocument[] = [];
    const skippedTitles: string[] = [];
    results.forEach((result, index) => {
        if (result.status === "fulfilled") {
            documents.push(result.value);
        } else {
            skippedTitles.push(entries[index].title);
        }
    });

    return { documents, skippedTitles };
}

// Load the library along with any document titles whose files could not be read.
export async function loadLibrary(): Promise<{
    documents: SavedDocument[];
    skippedTitles: string[];
}> {
    await ensureDefaultDocuments((title, content) =>
        saveDocument(null, title, content),
    );
    const { documents: entries } = await readManifest();
    return loadDocumentsFromEntries(entries, (file) =>
        readTextFile(`.butterflight/docs/${file}`, {
            baseDir: BaseDirectory.Home,
        }),
    );
}

// Load document text and the metadata needed to display and search the library.
export async function loadSavedDocuments(): Promise<SavedDocument[]> {
    const { documents } = await loadLibrary();
    return documents;
}

// Find and load one document by its stable library ID.
export async function loadDocument(id: string): Promise<OpenDocument> {
    const { documents: entries } = await readManifest();
    const index = entries.findIndex((entry) => entry.id === id);
    if (index < 0) {
        throw new Error("This document is no longer in your library.");
    }

    const entry = entries[index];
    let rawContent: string;
    try {
        rawContent = await readTextFile(
            `.butterflight/docs/${entry.file}`,
            { baseDir: BaseDirectory.Home },
        );
    } catch {
        throw new Error(
            `The file "${entry.file}" for "${entry.title}" could not be read from ~/.butterflight/docs.`,
        );
    }
    const content = normalizeContent(rawContent, entry.contentFormatVersion);

    return {
        id: entry.id,
        title: entry.title,
        file: entry.file,
        content,
        searchText: content,
        excerpt: createExcerpt(content),
        updatedAt: formatUpdatedAt(entry.updatedAt),
        updatedAtTimestamp: Date.parse(entry.updatedAt),
        wordCount: countWords(content),
        color: documentColors[index % documentColors.length],
    };
}

// Convert a title into a filesystem-friendly document ID prefix.
function slugify(title: string): string {
    return (
        title
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "untitled"
    );
}

// Save document text and update its entry in the library manifest.
export async function saveDocument(
    id: string | null,
    title: string,
    content: string,
): Promise<string> {
    const cleanTitle = title.trim() || "Untitled document";
    const normalizedContent = normalizeContent(content, 2);
    const manifest = await readManifest();
    const existing = id ? manifest.documents.find((entry) => entry.id === id) : undefined;
    const documentId =
        existing?.id ?? `${slugify(cleanTitle)}-${Date.now().toString(36)}`;
    const file = existing?.file ?? `${documentId}.md`;
    await mkdir(".butterflight/docs", {
        baseDir: BaseDirectory.Home,
        recursive: true,
    });
    await writeTextFile(
        `.butterflight/docs/${file}`,
        normalizedContent,
        { baseDir: BaseDirectory.Home },
    );

    // Write the document first, then update the manifest that points to it.
    const nextEntry: ManifestEntry = {
        ...existing,
        id: documentId,
        title: cleanTitle,
        file,
        updatedAt: new Date().toISOString(),
        contentFormatVersion: 2,
    };
    const nextEntries = existing
        ? manifest.documents.map((entry) =>
              entry.id === documentId ? nextEntry : entry,
          )
        : [...manifest.documents, nextEntry];
    const nextManifest = {
        ...manifest,
        manifestVersion: currentManifestVersion,
        documents: nextEntries,
    };
    await writeTextFile(
        manifestPath,
        JSON.stringify(nextManifest, null, 2) + "\n",
        { baseDir: BaseDirectory.Home },
    );

    return documentId;
}
