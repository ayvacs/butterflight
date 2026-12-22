import { useMemo, type KeyboardEvent } from "react";
import type { SavedDocument } from "../documents";
import {
    getDocumentCountLabel,
    getResultsCountLabel,
    getVisibleDocuments,
    type DocumentSortOrder,
} from "../library";

type DocumentLibraryProps = {
    documents: SavedDocument[];
    isLoading: boolean;
    loadError: string | null;
    onCreate: () => void;
    onOpen: (document: SavedDocument) => void;
    onRefresh: () => void;
    searchQuery: string;
    onSearchQueryChange: (query: string) => void;
    sortOrder: DocumentSortOrder;
    onSortOrderChange: (order: DocumentSortOrder) => void;
};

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
        <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="none"
            className="search-icon"
        >
            <circle
                cx="8.75"
                cy="8.75"
                r="5.75"
                stroke="currentColor"
                strokeWidth="1.5"
            />
            <path
                d="m13 13 4 4"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
            />
        </svg>
    );
}

function DocumentCard({
    document,
    onOpen,
}: {
    document: SavedDocument;
    onOpen: (document: SavedDocument) => void;
}) {
    const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(document);
        }
    };

    return (
        <article
            className={`document-card document-card-${document.color}`}
            role="button"
            tabIndex={0}
            onClick={() => onOpen(document)}
            onKeyDown={handleKeyDown}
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
    );
}

function LibraryContent({
    documents,
    isLoading,
    loadError,
    onCreate,
    onOpen,
    onRefresh,
    searchQuery,
    onSearchQueryChange,
    sortOrder,
    onSortOrderChange,
}: DocumentLibraryProps) {
    const visibleDocuments = useMemo(
        () => getVisibleDocuments(documents, searchQuery, sortOrder),
        [documents, searchQuery, sortOrder],
    );

    if (isLoading) {
        return (
            <div
                className="document-grid loading-grid"
                role="status"
                aria-label="Loading documents"
            >
                {Array.from({ length: 3 }, (_, index) => (
                    <div className="document-skeleton" key={index} aria-hidden="true">
                        <span className="skeleton-preview" />
                        <span className="skeleton-title" />
                        <span className="skeleton-meta" />
                    </div>
                ))}
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="library-error" role="alert">
                <div>
                    <h3>We couldn’t load your library</h3>
                    <p>{loadError}</p>
                </div>
                <button
                    className="secondary-button"
                    type="button"
                    onClick={onRefresh}
                >
                    Try again
                </button>
            </div>
        );
    }

    if (documents.length === 0) {
        return (
            <div className="empty-state">
                <div className="empty-state-icon" aria-hidden="true">
                    <DocumentIcon />
                </div>
                <h3>No saved documents yet</h3>
                <p>
                    Your writing will live here. Start with a blank page and see where
                    it takes you.
                </p>
                <button
                    className="secondary-button"
                    type="button"
                    onClick={onCreate}
                >
                    Create your first document
                </button>
            </div>
        );
    }

    return (
        <>
            <div className="library-controls">
                <label className="search-field">
                    <SearchIcon />
                    <input
                        type="search"
                        value={searchQuery}
                        onChange={(event) =>
                            onSearchQueryChange(event.target.value)
                        }
                        placeholder="Search your writing"
                        aria-label="Search documents by title or content"
                    />
                    {searchQuery && (
                        <button
                            className="clear-search"
                            type="button"
                            onClick={() => onSearchQueryChange("")}
                            aria-label="Clear search"
                        >
                            ×
                        </button>
                    )}
                </label>
                <label className="sort-field">
                    <span>Sort by</span>
                    <select
                        aria-label="Sort documents"
                        value={sortOrder}
                        onChange={(event) =>
                            onSortOrderChange(
                                event.target.value === "title"
                                    ? "title"
                                    : "recent",
                            )
                        }
                    >
                        <option value="recent">Recently edited</option>
                        <option value="title">Title</option>
                    </select>
                </label>
            </div>
            <p className="results-count" aria-live="polite">
                {getResultsCountLabel(visibleDocuments.length, searchQuery)}
            </p>
            {visibleDocuments.length === 0 ? (
                <div className="empty-state search-empty-state">
                    <h3>No matching documents</h3>
                    <p>
                        Try a different title or phrase, or clear your search to see
                        everything.
                    </p>
                    <button
                        className="secondary-button"
                        type="button"
                        onClick={() => onSearchQueryChange("")}
                    >
                        Clear search
                    </button>
                </div>
            ) : (
                <div className="document-grid">
                    {visibleDocuments.map((document) => (
                        <DocumentCard
                            key={document.id}
                            document={document}
                            onOpen={onOpen}
                        />
                    ))}
                </div>
            )}
        </>
    );
}

export function DocumentLibrary(props: DocumentLibraryProps) {
    return (
        <section className="library-section" aria-labelledby="library-title">
            <div className="library-heading">
                <div>
                    <h2 id="library-title">Your documents</h2>
                    <p className="document-count">
                        {getDocumentCountLabel(
                            props.documents.length,
                            props.isLoading,
                            Boolean(props.loadError),
                        )}
                    </p>
                </div>
            </div>
            <LibraryContent {...props} />
        </section>
    );
}
