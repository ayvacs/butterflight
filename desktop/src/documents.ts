import { BaseDirectory, exists, mkdir, readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

type DocumentColor = "lavender" | "peach" | "sage" | "blue";

export type SavedDocument = {
  id: string;
  title: string;
  excerpt: string;
  updatedAt: string;
  updatedAtTimestamp: number;
  wordCount: number;
  color: DocumentColor;
};

export type OpenDocument = SavedDocument & { content: string; file: string };

type ManifestEntry = {
  id: string;
  title: string;
  file: string;
  updatedAt: string;
};

const documentColors: DocumentColor[] = ["lavender", "peach", "sage", "blue"];
const manifestPath = ".butterflight/manifest.json";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseManifest(value: unknown): ManifestEntry[] {
  if (!isRecord(value) || !Array.isArray(value.documents)) {
    throw new Error('manifest.json must contain a "documents" array.');
  }

  const entries = value.documents.map((item, index): ManifestEntry => {
    if (!isRecord(item)) {
      throw new Error(`Document ${index + 1} in manifest.json must be an object.`);
    }

    const { id, title, file, updatedAt } = item;
    if (
      typeof id !== "string" ||
      id.trim() === "" ||
      typeof title !== "string" ||
      title.trim() === "" ||
      typeof file !== "string" ||
      file.trim() === "" ||
      typeof updatedAt !== "string" ||
      Number.isNaN(Date.parse(updatedAt))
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
      id: id.trim(),
      title: title.trim(),
      file: filename,
      updatedAt,
    };
  });

  const ids = new Set<string>();
  for (const entry of entries) {
    if (ids.has(entry.id)) {
      throw new Error(`Duplicate document id "${entry.id}" in manifest.json.`);
    }
    ids.add(entry.id);
  }

  return entries;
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

function formatUpdatedAt(updatedAt: string): string {
  const date = new Date(updatedAt);
  return `Edited ${date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

export async function loadSavedDocuments(): Promise<SavedDocument[]> {
  const hasManifest = await exists(manifestPath, {
    baseDir: BaseDirectory.Home,
  });
  if (!hasManifest) {
    return [];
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

  const entries = parseManifest(manifest);
  return Promise.all(
    entries.map(async (entry, index) => {
      const content = await readTextFile(
        `.butterflight/docs/${entry.file}`,
        { baseDir: BaseDirectory.Home },
      );

      return {
        id: entry.id,
        title: entry.title,
        excerpt: createExcerpt(content),
        updatedAt: formatUpdatedAt(entry.updatedAt),
        updatedAtTimestamp: Date.parse(entry.updatedAt),
        wordCount: countWords(content),
        color: documentColors[index % documentColors.length],
      };
    }),
  );
}

async function readManifest(): Promise<ManifestEntry[]> {
  const hasManifest = await exists(manifestPath, { baseDir: BaseDirectory.Home });
  if (!hasManifest) return [];
  const rawManifest = await readTextFile(manifestPath, { baseDir: BaseDirectory.Home });
  let value: unknown;
  try { value = JSON.parse(rawManifest); } catch { throw new Error("manifest.json is not valid JSON."); }
  return parseManifest(value);
}

export async function loadDocument(id: string): Promise<OpenDocument> {
  const entries = await readManifest();
  const index = entries.findIndex((entry) => entry.id === id);
  if (index < 0) throw new Error("This document is no longer in your library.");
  const entry = entries[index];
  const content = await readTextFile(`.butterflight/docs/${entry.file}`, { baseDir: BaseDirectory.Home });
  return {
    id: entry.id, title: entry.title, file: entry.file, content,
    excerpt: createExcerpt(content), updatedAt: formatUpdatedAt(entry.updatedAt),
    updatedAtTimestamp: Date.parse(entry.updatedAt),
    wordCount: countWords(content), color: documentColors[index % documentColors.length],
  };
}

function slugify(title: string): string {
  return title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "untitled";
}

export async function saveDocument(id: string | null, title: string, content: string): Promise<string> {
  const cleanTitle = title.trim() || "Untitled document";
  const entries = await readManifest();
  const existing = id ? entries.find((entry) => entry.id === id) : undefined;
  const documentId = existing?.id ?? `${slugify(cleanTitle)}-${Date.now().toString(36)}`;
  const file = existing?.file ?? `${documentId}.md`;
  await mkdir(".butterflight/docs", { baseDir: BaseDirectory.Home, recursive: true });
  await writeTextFile(`.butterflight/docs/${file}`, content, { baseDir: BaseDirectory.Home });
  const nextEntry: ManifestEntry = { id: documentId, title: cleanTitle, file, updatedAt: new Date().toISOString() };
  const nextEntries = existing ? entries.map((entry) => entry.id === documentId ? nextEntry : entry) : [...entries, nextEntry];
  await writeTextFile(manifestPath, JSON.stringify({ documents: nextEntries }, null, 2) + "\n", { baseDir: BaseDirectory.Home });
  return documentId;
}
