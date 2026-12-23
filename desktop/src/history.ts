import { isTauri } from "@tauri-apps/api/core";
import {
    BaseDirectory,
    exists,
    mkdir,
    readDir,
    readTextFile,
    remove,
    writeTextFile,
} from "@tauri-apps/plugin-fs";

export type SnapshotReason = "save" | "auto" | "restore";

export type DocumentSnapshot = {
    id: string;
    documentId: string;
    title: string;
    content: string;
    savedAt: string;
    wordCount: number;
    reason: SnapshotReason;
};

export const MAX_SNAPSHOTS_PER_DOCUMENT = 50;

/**
 * Validate that a document ID is safe to use as a single directory name
 * inside ~/.butterflight/history/.
 */
export function sanitizeDocumentId(documentId: string): string {
    const trimmed = documentId.trim();
    if (
        trimmed === "" ||
        trimmed === "." ||
        trimmed === ".." ||
        trimmed.includes("/") ||
        trimmed.includes("\\")
    ) {
        throw new Error(`Invalid document id "${documentId}" for history.`);
    }
    return trimmed;
}

/**
 * Count whitespace-separated words in Markdown text.
 */
export function countSnapshotWords(content: string): number {
    const trimmed = content.trim();
    return trimmed === "" ? 0 : trimmed.split(/\s+/).length;
}

/**
 * Decide whether a new snapshot should be recorded by comparing against the
 * latest existing snapshot for the document.
 */
export function shouldCreateSnapshot(
    latest: Pick<DocumentSnapshot, "title" | "content"> | null,
    title: string,
    content: string,
): boolean {
    if (!latest) {
        return true;
    }

    return latest.title !== title || latest.content !== content;
}

/**
 * Sort snapshots from newest to oldest by their ISO timestamp.
 */
export function sortSnapshotsNewestFirst(
    snapshots: DocumentSnapshot[],
): DocumentSnapshot[] {
    return [...snapshots].sort(
        (a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt),
    );
}

/**
 * Return the oldest snapshots that exceed the per-document retention cap.
 */
export function getSnapshotsToPrune(
    snapshots: DocumentSnapshot[],
    maxCount = MAX_SNAPSHOTS_PER_DOCUMENT,
): DocumentSnapshot[] {
    const sorted = sortSnapshotsNewestFirst(snapshots);
    return sorted.slice(Math.max(0, maxCount));
}

/**
 * Format a human-readable word-count delta between a snapshot and the one
 * immediately before it.
 */
export function formatWordDelta(
    currentWords: number,
    previousWords: number | null,
): string {
    if (previousWords === null) {
        return "Initial snapshot";
    }

    const delta = currentWords - previousWords;
    if (delta === 0) {
        return "No word change";
    }

    const sign = delta > 0 ? "+" : "";
    const unit = Math.abs(delta) === 1 ? "word" : "words";
    return `${sign}${delta} ${unit}`;
}

/**
 * Format a snapshot ISO timestamp for display in the history timeline.
 */
export function formatSnapshotTimestamp(savedAt: string): string {
    const date = new Date(savedAt);
    if (Number.isNaN(date.getTime())) {
        return savedAt;
    }

    return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}

function getHistoryDir(documentId: string): string {
    return `.butterflight/history/${sanitizeDocumentId(documentId)}`;
}

function isValidSnapshot(value: unknown): value is DocumentSnapshot {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        return false;
    }

    const candidate = value as Record<string, unknown>;
    return (
        typeof candidate.id === "string" &&
        typeof candidate.documentId === "string" &&
        typeof candidate.title === "string" &&
        typeof candidate.content === "string" &&
        typeof candidate.savedAt === "string" &&
        !Number.isNaN(Date.parse(candidate.savedAt)) &&
        typeof candidate.wordCount === "number" &&
        (candidate.reason === "save" ||
            candidate.reason === "auto" ||
            candidate.reason === "restore")
    );
}

/**
 * Load all local snapshots for a document from ~/.butterflight/history/<id>/,
 * sorted newest first.
 */
export async function loadSnapshots(
    documentId: string,
): Promise<DocumentSnapshot[]> {
    if (!isTauri()) {
        return [];
    }

    const dir = getHistoryDir(documentId);
    const hasDir = await exists(dir, { baseDir: BaseDirectory.Home });
    if (!hasDir) {
        return [];
    }

    const entries = await readDir(dir, { baseDir: BaseDirectory.Home });
    const jsonFiles = entries.filter(
        (entry) => entry.isFile && entry.name.endsWith(".json"),
    );

    const snapshots: DocumentSnapshot[] = [];
    for (const file of jsonFiles) {
        try {
            const raw = await readTextFile(`${dir}/${file.name}`, {
                baseDir: BaseDirectory.Home,
            });
            const parsed: unknown = JSON.parse(raw);
            if (isValidSnapshot(parsed)) {
                snapshots.push(parsed);
            }
        } catch {
            // Skip malformed or unreadable snapshot files without breaking history.
        }
    }

    return sortSnapshotsNewestFirst(snapshots);
}

/**
 * Record a local snapshot for a document if its title or content changed
 * since the most recent snapshot, pruning older snapshots beyond the cap.
 */
export async function saveSnapshot(
    documentId: string,
    title: string,
    content: string,
    reason: SnapshotReason,
): Promise<DocumentSnapshot | null> {
    if (!isTauri()) {
        return null;
    }

    const safeId = sanitizeDocumentId(documentId);
    const cleanTitle = title.trim() || "Untitled document";
    const existing = await loadSnapshots(safeId);
    const latest = existing[0] ?? null;

    if (!shouldCreateSnapshot(latest, cleanTitle, content)) {
        return null;
    }

    const dir = getHistoryDir(safeId);
    await mkdir(dir, {
        baseDir: BaseDirectory.Home,
        recursive: true,
    });

    const now = new Date();
    const snapshotId = `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
    const snapshot: DocumentSnapshot = {
        id: snapshotId,
        documentId: safeId,
        title: cleanTitle,
        content,
        savedAt: now.toISOString(),
        wordCount: countSnapshotWords(content),
        reason,
    };

    await writeTextFile(
        `${dir}/${snapshot.id}.json`,
        JSON.stringify(snapshot, null, 2),
        { baseDir: BaseDirectory.Home },
    );

    const toPrune = getSnapshotsToPrune([snapshot, ...existing]);
    for (const oldSnapshot of toPrune) {
        try {
            await remove(`${dir}/${oldSnapshot.id}.json`, {
                baseDir: BaseDirectory.Home,
            });
        } catch {
            // Ignore cleanup failures for individual old snapshots.
        }
    }

    return snapshot;
}
