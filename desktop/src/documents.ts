import {
    BaseDirectory,
    exists,
    mkdir,
    readTextFile,
    writeTextFile,
} from "@tauri-apps/plugin-fs";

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

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseManifestEntry(value: unknown, index: number): ManifestEntry {
    if (!isRecord(value)) {
        throw new Error(`Document ${index + 1} in manifest.json must be an object.`);
    }

    const { id, title, file, updatedAt } = value;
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

function createExcerpt(content: string): string {
    const text = content
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[`*_~>]/g, "")
        .replace(/\s+/g, " ")
        .trim();

    if (text.length === 0) {
        return "Empty document";
    }

    return text.length > 180 ? `${text.slice(0, 177).trimEnd()}...` : text;
}

function countWords(content: string): number {
    const text = content.trim();
    return text === "" ? 0 : text.split(/\s+/).length;
}

function normalizeContent(
    content: string,
    formatVersion: ContentFormatVersion,
): string {
    const normalizedLineEndings = content.replace(/\r\n?/g, "\n");
    return formatVersion === 1
        ? normalizedLineEndings.replace(/\n\n/g, "\n")
        : normalizedLineEndings;
}

function formatUpdatedAt(updatedAt: string): string {
    const date = new Date(updatedAt);
    return `Edited ${date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
    })}`;
}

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

export async function loadSavedDocuments(): Promise<SavedDocument[]> {
    const { documents: entries } = await readManifest();
    return Promise.all(
        entries.map(async (entry, index) => {
            const rawContent = await readTextFile(
                `.butterflight/docs/${entry.file}`,
                { baseDir: BaseDirectory.Home },
            );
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
}

export async function loadDocument(id: string): Promise<OpenDocument> {
    const { documents: entries } = await readManifest();
    const index = entries.findIndex((entry) => entry.id === id);
    if (index < 0) {
        throw new Error("This document is no longer in your library.");
    }

    const entry = entries[index];
    const rawContent = await readTextFile(
        `.butterflight/docs/${entry.file}`,
        { baseDir: BaseDirectory.Home },
    );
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

function slugify(title: string): string {
    return (
        title
            .toLowerCase()
            .normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") || "untitled"
    );
}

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
