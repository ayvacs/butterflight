import { useEffect, useState } from "react";
import {
    formatSnapshotTimestamp,
    formatWordDelta,
    loadSnapshots,
    type DocumentSnapshot,
    type SnapshotReason,
} from "../history";

type HistoryDrawerProps = {
    documentId: string | null;
    isOpen: boolean;
    onClose: () => void;
    onRestore: (snapshot: DocumentSnapshot) => void;
};

const REASON_LABELS: Record<SnapshotReason, string> = {
    save: "Saved",
    auto: "Auto",
    restore: "Before restore",
};

/**
 * Slide-over drawer for browsing and restoring local document snapshots
 * stored in ~/.butterflight/history/.
 */
export function HistoryDrawer({
    documentId,
    isOpen,
    onClose,
    onRestore,
}: HistoryDrawerProps) {
    const [snapshots, setSnapshots] = useState<DocumentSnapshot[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        if (!documentId) {
            setSnapshots([]);
            setSelectedId(null);
            setIsLoading(false);
            setLoadError(null);
            return;
        }

        let cancelled = false;
        setIsLoading(true);
        setLoadError(null);

        void loadSnapshots(documentId)
            .then((loaded) => {
                if (!cancelled) {
                    setSnapshots(loaded);
                    setSelectedId(loaded[0]?.id ?? null);
                }
            })
            .catch((reason: unknown) => {
                if (!cancelled) {
                    setLoadError(
                        reason instanceof Error
                            ? reason.message
                            : "Unable to load version history.",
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
    }, [documentId, isOpen]);

    if (!isOpen) {
        return null;
    }

    const selectedSnapshot =
        snapshots.find((item) => item.id === selectedId) ?? snapshots[0] ?? null;

    return (
        <div
            className="history-drawer-backdrop"
            onClick={(event) => {
                if (event.target === event.currentTarget) {
                    onClose();
                }
            }}
        >
            <aside
                className="history-drawer"
                role="dialog"
                aria-modal="true"
                aria-labelledby="history-drawer-title"
            >
                <header className="history-drawer-header">
                    <div>
                        <h2 id="history-drawer-title">Version History</h2>
                        <p className="history-drawer-subtitle">
                            Local snapshots in ~/.butterflight/history
                        </p>
                    </div>
                    <button
                        type="button"
                        className="editor-mode-button"
                        onClick={onClose}
                        aria-label="Close version history"
                    >
                        Close <kbd aria-hidden="true">Esc</kbd>
                    </button>
                </header>

                {isLoading ? (
                    <p className="history-drawer-empty" role="status">
                        Loading snapshots...
                    </p>
                ) : loadError ? (
                    <p className="editor-error" role="alert">
                        {loadError}
                    </p>
                ) : snapshots.length === 0 ? (
                    <p className="history-drawer-empty">
                        No local snapshots yet. Save this document to start
                        recording version history.
                    </p>
                ) : (
                    <div className="history-drawer-body">
                        <ul
                            className="history-snapshot-list"
                            aria-label="Saved snapshots"
                        >
                            {snapshots.map((snapshot, index) => {
                                const previous = snapshots[index + 1] ?? null;
                                const isSelected =
                                    selectedSnapshot?.id === snapshot.id;

                                return (
                                    <li key={snapshot.id}>
                                        <button
                                            type="button"
                                            className={`history-snapshot-item${isSelected ? " is-selected" : ""}`}
                                            onClick={() =>
                                                setSelectedId(snapshot.id)
                                            }
                                        >
                                            <div className="history-snapshot-top">
                                                <span className="history-snapshot-time">
                                                    {formatSnapshotTimestamp(
                                                        snapshot.savedAt,
                                                    )}
                                                </span>
                                                <span className="history-snapshot-badge">
                                                    {
                                                        REASON_LABELS[
                                                            snapshot.reason
                                                        ]
                                                    }
                                                </span>
                                            </div>
                                            <div className="history-snapshot-meta">
                                                <span>
                                                    {snapshot.wordCount.toLocaleString()}{" "}
                                                    {snapshot.wordCount === 1
                                                        ? "word"
                                                        : "words"}
                                                </span>
                                                <span aria-hidden="true">·</span>
                                                <span>
                                                    {formatWordDelta(
                                                        snapshot.wordCount,
                                                        previous?.wordCount ??
                                                            null,
                                                    )}
                                                </span>
                                            </div>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>

                        {selectedSnapshot ? (
                            <div className="history-preview-pane">
                                <div className="history-preview-header">
                                    <h3>{selectedSnapshot.title}</h3>
                                    <button
                                        type="button"
                                        className="history-restore-button"
                                        onClick={() =>
                                            onRestore(selectedSnapshot)
                                        }
                                    >
                                        Restore this version
                                    </button>
                                </div>
                                <pre className="history-preview-content">
                                    {selectedSnapshot.content ||
                                        "(Empty document)"}
                                </pre>
                            </div>
                        ) : null}
                    </div>
                )}
            </aside>
        </div>
    );
}
