import type { SavedDocument } from "./documents";

export type DocumentSortOrder = "recent" | "title";

// Search titles and content, then return the documents in the selected order.
export function getVisibleDocuments(
    documents: SavedDocument[],
    searchQuery: string,
    sortOrder: DocumentSortOrder,
): SavedDocument[] {
    const query = searchQuery.trim().toLocaleLowerCase();

    return documents
        .filter(
            (document) =>
                query === "" ||
                document.title.toLocaleLowerCase().includes(query) ||
                document.searchText.toLocaleLowerCase().includes(query),
        )
        .sort((first, second) =>
            sortOrder === "recent"
                ? second.updatedAtTimestamp - first.updatedAtTimestamp
                : first.title.localeCompare(second.title, undefined, {
                      sensitivity: "base",
                  }),
        );
}

export function getDocumentCountLabel(
    count: number,
    isLoading: boolean,
    hasError: boolean,
): string {
    if (isLoading) {
        return "Loading documents...";
    }
    if (hasError) {
        return "Unable to load documents";
    }

    return `${count} ${count === 1 ? "document" : "documents"} in your library`;
}

export function getResultsCountLabel(
    visibleCount: number,
    searchQuery: string,
): string {
    const query = searchQuery.trim();
    if (query) {
        return `${visibleCount} ${
            visibleCount === 1 ? "match" : "matches"
        } for “${query}”`;
    }

    return `Showing ${visibleCount} ${
        visibleCount === 1 ? "document" : "documents"
    }`;
}
