import { useEffect, useMemo, useState } from "react";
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

function SearchIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="search-icon">
            <circle cx="8.75" cy="8.75" r="5.75" stroke="currentColor" strokeWidth="1.5" />
            <path d="m13 13 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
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
    const [searchQuery, setSearchQuery] = useState("");
    const [sortOrder, setSortOrder] = useState<"recent" | "title">("recent");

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

    const visibleDocuments = useMemo(() => {
        const query = searchQuery.trim().toLocaleLowerCase();
        return documents
            .filter((document) =>
                query === "" ||
                document.title.toLocaleLowerCase().includes(query) ||
                document.excerpt.toLocaleLowerCase().includes(query),
            )
            .sort((first, second) =>
                sortOrder === "recent"
                    ? second.updatedAtTimestamp - first.updatedAtTimestamp
                    : first.title.localeCompare(second.title, undefined, { sensitivity: "base" }),
            );
    }, [documents, searchQuery, sortOrder]);

    const refreshDocuments = () => {
        setLoadError(null);
        setIsLoading(true);
        setRefreshKey((key) => key + 1);
    };

    if (isEditing) {
        return <Editor document={activeDocument} onSaved={() => setRefreshKey((key) => key + 1)} onClose={() => { setIsEditing(false); setActiveDocument(null); }} />;
    }

    return (
        <div className="app-shell">
            <header className="topbar">
                <div className="brand-mark" aria-label="Butterflight">
                    <span className="brand-mark-icon" aria-hidden="true">b</span>
                    <span>Butterflight</span>
                </div>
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
                                        : `${documents.length} ${documents.length === 1 ? "document" : "documents"} in your library`}
                            </p>
                        </div>
                    </div>

                    {isLoading ? (
                        <div className="document-grid loading-grid" role="status" aria-label="Loading documents">
                            {Array.from({ length: 3 }, (_, index) => (
                                <div className="document-skeleton" key={index} aria-hidden="true">
                                    <span className="skeleton-preview" />
                                    <span className="skeleton-title" />
                                    <span className="skeleton-meta" />
                                </div>
                            ))}
                        </div>
                    ) : loadError ? (
                        <div className="library-error" role="alert">
                            <div>
                                <h3>We couldn’t load your library</h3>
                                <p>{loadError}</p>
                            </div>
                            <button className="secondary-button" type="button" onClick={refreshDocuments}>Try again</button>
                        </div>
                    ) : documents.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state-icon" aria-hidden="true"><DocumentIcon /></div>
                            <h3>No saved documents yet</h3>
                            <p>Your writing will live here. Start with a blank page and see where it takes you.</p>
                            <button className="secondary-button" type="button" onClick={() => { setActiveDocument(null); setIsEditing(true); }}>
                                Create your first document
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="library-controls">
                                <label className="search-field">
                                    <SearchIcon />
                                    <input
                                        type="search"
                                        value={searchQuery}
                                        onChange={(event) => setSearchQuery(event.target.value)}
                                        placeholder="Search your writing"
                                        aria-label="Search documents by title or content"
                                    />
                                    {searchQuery && (
                                        <button className="clear-search" type="button" onClick={() => setSearchQuery("")} aria-label="Clear search">
                                            ×
                                        </button>
                                    )}
                                </label>
                                <label className="sort-field">
                                    <span>Sort by</span>
                                    <select aria-label="Sort documents" value={sortOrder} onChange={(event) => setSortOrder(event.target.value === "title" ? "title" : "recent")}>
                                        <option value="recent">Recently edited</option>
                                        <option value="title">Title</option>
                                    </select>
                                </label>
                            </div>
                            <p className="results-count" aria-live="polite">
                                {searchQuery.trim()
                                    ? `${visibleDocuments.length} ${visibleDocuments.length === 1 ? "match" : "matches"} for “${searchQuery.trim()}”`
                                    : `Showing ${visibleDocuments.length} ${visibleDocuments.length === 1 ? "document" : "documents"}`}
                            </p>
                            {visibleDocuments.length === 0 ? (
                                <div className="empty-state search-empty-state">
                                    <h3>No matching documents</h3>
                                    <p>Try a different title or phrase, or clear your search to see everything.</p>
                                    <button className="secondary-button" type="button" onClick={() => setSearchQuery("")}>Clear search</button>
                                </div>
                            ) : (
                                <div className="document-grid">
                                    {visibleDocuments.map((document) => (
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
                                                <div className="preview-heading">
                                                    <DocumentIcon />
                                                    <span>Writing</span>
                                                </div>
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
                        </>
                    )}
                </section>
            </main>
        </div>
    );
}

export default App;
