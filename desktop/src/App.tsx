import {
    useEffect,
    useState,
} from "react";
import { loadSavedDocuments, type SavedDocument } from "./documents";
import type { DocumentSortOrder } from "./library";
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
        <div className="app-shell">
            <header className="topbar">
                <div className="brand-mark" aria-label="Butterflight">
                    <span className="brand-mark-icon" aria-hidden="true">
                        b
                    </span>
                    <span>Butterflight</span>
                </div>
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
            </header>

            <main className="home-content">
                <section className="welcome-section" aria-labelledby="welcome-title">
                    <h1 id="welcome-title">Welcome back.</h1>
                </section>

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
        </div>
    );
}

export default App;
