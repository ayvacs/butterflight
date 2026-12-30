import { BaseDirectory, exists, mkdir } from "@tauri-apps/plugin-fs";
import {
    DEFAULT_DOCUMENTS,
    type DefaultDocument,
} from "./defaultDocumentsCatalog.ts";

export { DEFAULT_DOCUMENTS, type DefaultDocument };

export type DefaultDocumentsDeps = {
    userFolderExists: () => Promise<boolean>;
    ensureUserFolder: () => Promise<void>;
    fetchMarkdown: (doc: DefaultDocument) => Promise<string>;
    save: (title: string, content: string) => Promise<string>;
};

const userFolderPath = ".butterflight";
const userDocsFolderPath = ".butterflight/docs";

let inFlightDefaultImport: Promise<boolean> | null = null;

/**
 * Fetch a bundled example document's Markdown source from public/examples/.
 */
export async function fetchDefaultDocumentMarkdown(
    doc: DefaultDocument,
): Promise<string> {
    const response = await fetch(`/examples/${doc.file}`);
    if (!response.ok) {
        throw new Error(`Unable to load default document "${doc.title}".`);
    }
    return response.text();
}

/**
 * Import the bundled example documents when the ~/.butterflight user folder
 * does not exist yet (fresh install). Returns true if documents were imported.
 */
export async function importDefaultDocumentsIfNeeded(
    deps: DefaultDocumentsDeps,
    documents: DefaultDocument[] = DEFAULT_DOCUMENTS,
): Promise<boolean> {
    if (await deps.userFolderExists()) {
        return false;
    }

    const loaded = await Promise.all(
        documents.map(async (doc) => ({
            title: doc.title,
            content: await deps.fetchMarkdown(doc),
        })),
    );

    await deps.ensureUserFolder();

    for (const doc of loaded) {
        await deps.save(doc.title, doc.content);
    }

    return true;
}

function createDefaultDeps(
    save: (title: string, content: string) => Promise<string>,
): DefaultDocumentsDeps {
    return {
        userFolderExists: () =>
            exists(userFolderPath, { baseDir: BaseDirectory.Home }),
        ensureUserFolder: async () => {
            await mkdir(userDocsFolderPath, {
                baseDir: BaseDirectory.Home,
                recursive: true,
            });
        },
        fetchMarkdown: fetchDefaultDocumentMarkdown,
        save,
    };
}

/**
 * Ensure bundled example documents are imported on a fresh install,
 * deduplicating concurrent startup calls (such as React StrictMode).
 */
export function ensureDefaultDocuments(
    save: (title: string, content: string) => Promise<string>,
): Promise<boolean> {
    if (inFlightDefaultImport) {
        return inFlightDefaultImport;
    }

    inFlightDefaultImport = importDefaultDocumentsIfNeeded(
        createDefaultDeps(save),
    ).finally(() => {
        inFlightDefaultImport = null;
    });

    return inFlightDefaultImport;
}
