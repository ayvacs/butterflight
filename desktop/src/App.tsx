import { useEffect, useState } from "react";
import { loadSavedDocuments, type SavedDocument } from "./documents";
import { Editor } from "./Editor";
import "./App.css";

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

function DocumentIcon() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="document-icon"
        >
            <path
                d="M7.5 3.75h6.25l4.75 4.75v11.75H7.5a2 2 0 0 1-2-2V5.75a2 2 0 0 1 2-2Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
            />
            <path
                d="M13.5 4v5h5M9 13h6M9 16.5h6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}

function App() {
    const [documents, setDocuments] = useState<SavedDocument[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [activeDocument, setActiveDocument] = useState<SavedDocument | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);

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

    if (isEditing) {
        return <Editor document={activeDocument} onSaved={() => setRefreshKey((key) => key + 1)} onClose={() => { setIsEditing(false); setActiveDocument(null); }} />;
    }

    return (
        <div className="app-shell">
            <header className="topbar">
                <button
                    className="new-document-button"
                    type="button"
                    onClick={() => { setActiveDocument(null); setIsEditing(true); }}
                >
                    <NewDocumentIcon />
                    <span>New document</span>
                </button>
            </header>

            <main className="home-content">
                <section className="welcome-section" aria-labelledby="welcome-title">
                    <h1 id="welcome-title">Welcome back.</h1>
                </section>

                <section className="library-section" aria-labelledby="library-title">
                    <div className="library-heading">
                        <div>
                            <h2 id="library-title">Your documents</h2>
                            <p className="document-count">
                                {isLoading
                                    ? "Loading documents..."
                                    : loadError
                                        ? "Unable to load documents"
                                        : `${documents.length} ${documents.length === 1 ? "document" : "documents"
                                        } in your library`}
                            </p>
                        </div>
                    </div>

                    {isLoading ? (
                        <p className="library-message">Loading your documents...</p>
                    ) : loadError ? (
                        <p className="library-error" role="alert">
                            {loadError}
                        </p>
                    ) : documents.length === 0 ? (
                        <div className="empty-state">
                            <h3>No saved documents yet</h3>
                        </div>
                    ) : (
                        <div className="document-grid">
                            {documents.map((document) => (
                                <article
                                    className={`document-card document-card-${document.color}`}
                                    key={document.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => { setActiveDocument(document); setIsEditing(true); }}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            setActiveDocument(document);
                                            setIsEditing(true);
                                        }
                                    }}
                                    aria-label={`Open ${document.title}`}
                                >
                                    <div className="document-preview">
                                        <DocumentIcon />
                                        <p>{document.excerpt}</p>
                                        <span className="preview-rule" />
                                        <span className="preview-rule preview-rule-short" />
                                    </div>
                                    <div className="document-details">
                                        <h3>{document.title}</h3>
                                        <p className="document-meta">
                                            <span>{document.updatedAt}</span>
                                            <span aria-hidden="true">·</span>
                                            <span>{document.wordCount.toLocaleString()} words</span>
                                        </p>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
}

export default App;
