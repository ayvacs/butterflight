import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type DragEvent,
} from "react";
import { loadSavedDocuments, saveDocument, type SavedDocument } from "./documents";
import type { DocumentSortOrder } from "./library";
import {
    deriveTitleFromImport,
    isImportableFileName,
} from "./importExport";
import { Editor } from "./Editor";
import { DocumentLibrary } from "./components/DocumentLibrary";
import "./App.css";

// Render the plus icon used by the new-document action.
function NewDocumentIcon() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="new-document-icon"
        >
            <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" />
        </svg>
    );
}

// Coordinate library loading, search, sorting, and editor navigation.
function App() {
    const [documents, setDocuments] = useState<SavedDocument[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [activeDocument, setActiveDocument] = useState<SavedDocument | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortOrder, setSortOrder] = useState<DocumentSortOrder>("recent");
    const [isDragActive, setIsDragActive] = useState(false);
    const [importNotice, setImportNotice] = useState<string | null>(null);
    const dragDepthRef = useRef(0);
    const fileInputRef = useRef<HTMLInputElement>(null);
    // Reload the library after saving; ignore a late response if this effect was replaced.
    useEffect(() => {
        let cancelled = false;

        void loadSavedDocuments()
            .then((loadedDocuments) => {
                if (!cancelled) {
                    setDocuments(loadedDocuments);
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setLoadError(
                        error instanceof Error
                            ? error.message
                            : "Unable to load documents from ~/.butterflight.",
                    );
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    // Keep the new-document shortcut available while the library is open.
    useEffect(() => {
        // Start a blank document when the user presses the new-document shortcut.
        const handleShortcut = (event: globalThis.KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === "n") {
                event.preventDefault();
                setActiveDocument(null);
                setIsEditing(true);
            }
        };

        window.addEventListener("keydown", handleShortcut);
        return () => window.removeEventListener("keydown", handleShortcut);
    }, []);

    // Open a blank editor for a new document.
    const startNewDocument = () => {
        setActiveDocument(null);
        setIsEditing(true);
    };

    // Set the selected library item as the editor's active document.
    const openDocument = (document: SavedDocument) => {
        setActiveDocument(document);
        setIsEditing(true);
    };

    // Return to the library and clear the selected document.
    const closeEditor = () => {
        setIsEditing(false);
        setActiveDocument(null);
    };

    // Retry library loading after clearing any previous error.
    const refreshDocuments = () => {
        setLoadError(null);
        setIsLoading(true);
        setRefreshKey((key) => key + 1);
    };

    // Import one or more .md / .txt files into ~/.butterflight/.
    const importFiles = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) {
            return;
        }

        const files = Array.from(fileList);
        const supported = files.filter((file) =>
            isImportableFileName(file.name),
        );
        const skippedCount = files.length - supported.length;

        if (supported.length === 0) {
            setImportNotice(
                "Only .md, .markdown, and .txt files can be imported.",
            );
            return;
        }

        let importedCount = 0;
        for (const file of supported) {
            try {
                const content = await file.text();
                const title = deriveTitleFromImport(file.name, content);
                await saveDocument(null, title, content);
                importedCount += 1;
            } catch {
                // Continue importing remaining files if one fails.
            }
        }

        if (importedCount > 0) {
            setRefreshKey((key) => key + 1);
        }

        const noun = importedCount === 1 ? "document" : "documents";
        const skippedNote =
            skippedCount > 0
                ? ` (${skippedCount} unsupported ${skippedCount === 1 ? "file" : "files"} skipped)`
                : "";
        setImportNotice(
            `Imported ${importedCount} ${noun}${skippedNote}.`,
        );
    };

    const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
        void importFiles(event.currentTarget.files);
        event.currentTarget.value = "";
    };

    const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
        if (!event.dataTransfer.types.includes("Files")) {
            return;
        }
        event.preventDefault();
        dragDepthRef.current += 1;
        setIsDragActive(true);
    };

    const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
        if (!event.dataTransfer.types.includes("Files")) {
            return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
    };

    const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
        if (!event.dataTransfer.types.includes("Files")) {
            return;
        }
        event.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) {
            setIsDragActive(false);
        }
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        if (!event.dataTransfer.types.includes("Files")) {
            return;
        }
        event.preventDefault();
        dragDepthRef.current = 0;
        setIsDragActive(false);
        void importFiles(event.dataTransfer.files);
    };

    if (isEditing) {
        return (
            <Editor
                document={activeDocument}
                onSaved={() => setRefreshKey((key) => key + 1)}
                onClose={closeEditor}
            />
        );
    }

    return (
        <div
            className="app-shell"
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            <header className="topbar">
                <div className="brand-mark" aria-label="Butterflight">
                    <span className="brand-mark-icon" aria-hidden="true">
                        b
                    </span>
                    <span>Butterflight</span>
                </div>
                <div className="topbar-actions">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".md,.markdown,.txt,text/markdown,text/plain"
                        multiple
                        hidden
                        onChange={handleFileInputChange}
                    />
                    <button
                        className="topbar-import-button"
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Import Markdown or text files"
                    >
                        Import
                    </button>
                    <button
                        className="new-document-button"
                        type="button"
                        onClick={startNewDocument}
                        title="Create a new document (Ctrl/Cmd+N)"
                    >
                        <NewDocumentIcon />
                        <span>New document</span>
                        <kbd className="new-document-shortcut" aria-hidden="true">⌘ N</kbd>
                    </button>
                </div>
            </header>

            <main className="home-content">
                <section className="welcome-section" aria-labelledby="welcome-title">
                    <h1 id="welcome-title">Welcome back.</h1>
                </section>

                {importNotice ? (
                    <div className="library-import-notice" role="status">
                        <span>{importNotice}</span>
                        <button
                            type="button"
                            className="library-import-dismiss"
                            onClick={() => setImportNotice(null)}
                            aria-label="Dismiss import notice"
                        >
                            ×
                        </button>
                    </div>
                ) : null}

                <DocumentLibrary
                    documents={documents}
                    isLoading={isLoading}
                    loadError={loadError}
                    onCreate={startNewDocument}
                    onOpen={openDocument}
                    onRefresh={refreshDocuments}
                    searchQuery={searchQuery}
                    onSearchQueryChange={setSearchQuery}
                    sortOrder={sortOrder}
                    onSortOrderChange={setSortOrder}
                />
            </main>

            {isDragActive ? (
                <div className="library-drop-overlay" aria-hidden="true">
                    <div className="library-drop-card">
                        <h2>Drop to import</h2>
                        <p>Release .md or .txt files to add them to your library.</p>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

export default App;
