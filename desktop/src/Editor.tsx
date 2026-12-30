import { useEffect, useRef, useState } from "react";
import { CodeNode } from "@lexical/code-core";
import { LinkNode } from "@lexical/link";
import {
    $convertFromMarkdownString,
    $convertToMarkdownString,
    TRANSFORMERS,
} from "@lexical/markdown";
import { ListItemNode, ListNode } from "@lexical/list";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";
import { HorizontalRuleNode } from "@lexical/react/LexicalHorizontalRuleNode";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getRoot, type EditorState } from "lexical";
import {
    getErrorMessage,
    loadDocument,
    saveDocument,
    type SavedDocument,
} from "./documents";
import { saveSnapshot, type DocumentSnapshot } from "./history";
import { EditorFormattingPlugin } from "./components/EditorFormattingPlugin";
import { EditorFocusPlugin } from "./components/EditorFocusPlugin";
import { EditorToolbar } from "./components/EditorToolbar";
import { HistoryDrawer } from "./components/HistoryDrawer";
import {
    exportToHtml,
    exportToPlainText,
    getExportFilename,
    triggerFileDownload,
} from "./importExport";
import {
    getNativeWindowState,
    setNativeFullscreen,
} from "./windowControls";
import "./Editor.css";

type EditorProps = {
    document?: SavedDocument | null;
    onClose: () => void;
    onSaved: () => void;
};

const editorTheme = {
    paragraph: "editor-paragraph",
    quote: "editor-blockquote",
    hr: "editor-horizontal-rule",
    hrSelected: "editor-horizontal-rule-selected",
    heading: {
        h1: "editor-heading-one",
        h2: "editor-heading-two",
        h3: "editor-heading-three",
        h4: "editor-heading-four",
        h5: "editor-heading-five",
        h6: "editor-heading-six",
    },
    code: "editor-code",
    list: {
        ol: "editor-list-ol",
        ul: "editor-list-ul",
        listitem: "editor-list-item",
    },
    text: {
        bold: "editor-text-bold",
        italic: "editor-text-italic",
        underline: "editor-text-underline",
        strikethrough: "editor-text-strikethrough",
        underlineStrikethrough: "editor-text-underline-strikethrough",
        code: "editor-text-code",
        highlight: "editor-text-highlight",
    },
};

type RestoreRequest = {
    nonce: number;
    content: string;
};

// Apply restored Markdown into the active Lexical editor while preserving undo history.
function EditorRestorePlugin({
    restoreRequest,
}: {
    restoreRequest: RestoreRequest | null;
}) {
    const [editor] = useLexicalComposerContext();
    const lastAppliedNonce = useRef<number | null>(null);

    useEffect(() => {
        if (
            !restoreRequest ||
            lastAppliedNonce.current === restoreRequest.nonce
        ) {
            return;
        }
        lastAppliedNonce.current = restoreRequest.nonce;

        editor.update(() => {
            $convertFromMarkdownString(
                restoreRequest.content,
                TRANSFORMERS,
            );
        });
    }, [editor, restoreRequest]);

    return null;
}

// Choose the status message and style shown beside the word count.
function getSaveStatus({
    loadError,
    saveError,
    isSaving,
    isSaved,
    isDirty,
}: {
    loadError: string | null;
    saveError: string | null;
    isSaving: boolean;
    isSaved: boolean;
    isDirty: boolean;
}) {
    if (loadError) {
        return { className: "editor-save-status is-error", message: "Unable to open" };
    }
    if (saveError) {
        return { className: "editor-save-status is-error", message: "Save failed" };
    }
    if (isSaving) {
        return { className: "editor-save-status", message: "Saving..." };
    }
    if (isSaved) {
        return { className: "editor-save-status is-saved", message: "Saved" };
    }
    if (isDirty) {
        return { className: "editor-save-status", message: "Unsaved changes" };
    }

    return { className: "editor-save-status", message: "" };
}

// Load, edit, and save one document while guarding against lost changes.
export function Editor({
    document = null,
    onClose,
    onSaved,
}: EditorProps) {
    const [title, setTitle] = useState(document?.title ?? "");
    const [initialContent, setInitialContent] = useState("");
    const [documentId, setDocumentId] = useState(document?.id ?? null);
    const [content, setContent] = useState("");
    const [isLoading, setIsLoading] = useState(Boolean(document));
    const [loadAttempt, setLoadAttempt] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaved, setIsSaved] = useState(false);
    const [showLeaveWarning, setShowLeaveWarning] = useState(false);
    const [wordCount, setWordCount] = useState(0);
    const [isFocusMode, setIsFocusMode] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isExportOpen, setIsExportOpen] = useState(false);
    const [restoreRequest, setRestoreRequest] = useState<RestoreRequest | null>(
        null,
    );
    const [windowControlsSupported, setWindowControlsSupported] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const editVersion = useRef(0);
    const exportMenuRef = useRef<HTMLDivElement>(null);
    const keepEditingButtonRef = useRef<HTMLButtonElement>(null);
    const saveStatus = getSaveStatus({
        loadError,
        saveError,
        isSaving,
        isSaved,
        isDirty,
    });

    // Fetch the latest file contents when opening a library card.
    useEffect(() => {
        if (!document) {
            return;
        }

        let cancelled = false;
        setIsLoading(true);
        setLoadError(null);

        void loadDocument(document.id)
            .then((loadedDocument) => {
                if (!cancelled) {
                    setInitialContent(loadedDocument.content);
                    setContent(loadedDocument.content);
                }
            })
            .catch((reason: unknown) => {
                if (!cancelled) {
                    setLoadError(
                        getErrorMessage(
                            reason,
                            "Unable to open this document.",
                        ),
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
    }, [document, loadAttempt]);

    // Track edits so the app can show save state and warn before leaving.
    const markEdited = () => {
        editVersion.current += 1;
        setIsDirty(true);
        setIsSaved(false);
    };

    // Persist the current title and Markdown, then update save feedback.
    const save = async () => {
        // Only mark the document clean if no newer edits happened during this save.
        const versionAtSave = editVersion.current;
        setIsSaving(true);
        setSaveError(null);
        setIsSaved(false);

        let didSave = false;

        try {
            const savedId = await saveDocument(documentId, title, content);
            setDocumentId(savedId);
            onSaved();
            didSave = true;
            void saveSnapshot(savedId, title, content, "save").catch(() => {
                // Keep document save successful even if local history cannot be written.
            });
        } catch (reason: unknown) {
            setSaveError(
                reason instanceof Error
                    ? reason.message
                    : "Unable to save this document.",
            );
        } finally {
            setIsSaving(false);
        }

        if (didSave && versionAtSave === editVersion.current) {
            setIsDirty(false);
            setIsSaved(true);
        }
    };

    // Ask before leaving when unsaved edits would be discarded.
    const requestClose = () => {
        if (isDirty) {
            setShowLeaveWarning(true);
            return;
        }
        onClose();
    };

    // Save from anywhere in the editor with the platform's usual shortcut.
    useEffect(() => {
        // Ignore the shortcut while the document cannot safely be saved.
        const handleEditorShortcuts = (event: globalThis.KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                !event.shiftKey &&
                event.key.toLocaleLowerCase() === "s"
            ) {
                event.preventDefault();
                if (!isSaving && !isLoading && !(Boolean(document) && loadError)) {
                    void save();
                }
                return;
            }

            if (
                (event.metaKey || event.ctrlKey) &&
                event.shiftKey &&
                event.key.toLocaleLowerCase() === "f"
            ) {
                event.preventDefault();
                setIsFocusMode((prev) => !prev);
                return;
            }

            if (event.key === "Escape" && !showLeaveWarning) {
                if (isExportOpen) {
                    event.preventDefault();
                    setIsExportOpen(false);
                    return;
                }
                if (isHistoryOpen) {
                    event.preventDefault();
                    setIsHistoryOpen(false);
                    return;
                }
                if (isFocusMode) {
                    event.preventDefault();
                    setIsFocusMode(false);
                }
            }
        };

        window.addEventListener("keydown", handleEditorShortcuts);
        return () => window.removeEventListener("keydown", handleEditorShortcuts);
    });

    // Keep native window fullscreen state in sync with Tauri.
    useEffect(() => {
        let cancelled = false;

        const syncWindowState = () => {
            void getNativeWindowState().then((state) => {
                if (!cancelled) {
                    setWindowControlsSupported(state.supported);
                    setIsFullscreen(state.isFullscreen);
                }
            });
        };

        syncWindowState();
        window.addEventListener("resize", syncWindowState);
        return () => {
            cancelled = true;
            window.removeEventListener("resize", syncWindowState);
        };
    }, []);

    const toggleFullscreen = async () => {
        try {
            setIsFullscreen(await setNativeFullscreen(!isFullscreen));
        } catch {
            // Ignore window control errors outside supported platforms.
        }
    };

    // Close the export menu when clicking outside of it.
    useEffect(() => {
        if (!isExportOpen) {
            return;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (
                exportMenuRef.current &&
                !exportMenuRef.current.contains(event.target as Node)
            ) {
                setIsExportOpen(false);
            }
        };

        window.addEventListener("mousedown", handlePointerDown);
        return () => window.removeEventListener("mousedown", handlePointerDown);
    }, [isExportOpen]);

    const handleExportMarkdown = () => {
        triggerFileDownload(
            getExportFilename(title, "md"),
            content,
            "text/markdown;charset=utf-8",
        );
        setIsExportOpen(false);
    };

    const handleExportHtml = () => {
        triggerFileDownload(
            getExportFilename(title, "html"),
            exportToHtml(title, content),
            "text/html;charset=utf-8",
        );
        setIsExportOpen(false);
    };

    const handleExportPlainText = () => {
        triggerFileDownload(
            getExportFilename(title, "txt"),
            exportToPlainText(title, content),
            "text/plain;charset=utf-8",
        );
        setIsExportOpen(false);
    };

    const handlePrintPdf = () => {
        setIsExportOpen(false);
        window.setTimeout(() => window.print(), 50);
    };

    // Periodically record local auto-snapshots while editing an existing document.
    useEffect(() => {
        if (!documentId || !isDirty || isLoading) {
            return;
        }

        const timer = window.setInterval(() => {
            void saveSnapshot(documentId, title, content, "auto").catch(() => {
                // Ignore background snapshot errors.
            });
        }, 120_000);

        return () => window.clearInterval(timer);
    }, [documentId, isDirty, isLoading, title, content]);

    const handleRestoreSnapshot = (snapshot: DocumentSnapshot) => {
        if (documentId && isDirty) {
            void saveSnapshot(documentId, title, content, "restore").catch(
                () => {},
            );
        }

        setTitle(snapshot.title);
        setContent(snapshot.content);
        setRestoreRequest({ nonce: Date.now(), content: snapshot.content });
        markEdited();
        setIsHistoryOpen(false);
    };

    // Keep the user in control when closing with unsaved changes.
    useEffect(() => {
        if (!showLeaveWarning) {
            return;
        }

        keepEditingButtonRef.current?.focus();
        // Escape dismisses the warning and returns focus to editing.
        const handleDialogKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === "Escape") {
                setShowLeaveWarning(false);
            }
        };
        window.addEventListener("keydown", handleDialogKeyDown);
        return () => window.removeEventListener("keydown", handleDialogKeyDown);
    }, [showLeaveWarning]);

    useEffect(() => {
        if (!isDirty) {
            return;
        }

        // Ask the browser to confirm if the window closes with unsaved edits.
        const warnBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };

        window.addEventListener("beforeunload", warnBeforeUnload);
        return () => window.removeEventListener("beforeunload", warnBeforeUnload);
    }, [isDirty]);

    // Lexical stores rich text in memory; Markdown is the on-disk format.
    const config = {
        namespace: "ButterflightEditor",
        theme: editorTheme,
        nodes: [
            HeadingNode,
            QuoteNode,
            LinkNode,
            CodeNode,
            ListNode,
            ListItemNode,
            HorizontalRuleNode,
        ],
        editorState: initialContent
            ? () => {
                  $convertFromMarkdownString(
                      initialContent,
                      TRANSFORMERS,
                  );
              }
            : undefined,
        onError(error: Error) {
            throw error;
        },
    };

    // Update the word count and serialize Lexical changes back to Markdown.
    const handleEditorChange = (state: EditorState) => {
        state.read(() => {
            const text = $getRoot().getTextContent().trim();
            setWordCount(text ? text.split(/\s+/).length : 0);

            const nextContent = $convertToMarkdownString(TRANSFORMERS);
            if (nextContent !== content) {
                setContent(nextContent);
                markEdited();
            }
        });
    };

    const screenClassName = isFocusMode
        ? "editor-screen is-focus-mode"
        : "editor-screen";

    return (
        <div className={screenClassName}>
            <header className="editor-header">
                <button
                    className="editor-back-button"
                    type="button"
                    onClick={requestClose}
                    aria-label="Back to documents"
                >
                    ← <span>Library</span>
                </button>
                <div className="editor-header-title">Butterflight</div>
                <div className="editor-header-meta">
                    <span
                        className={saveStatus.className}
                        role="status"
                        aria-live="polite"
                    >
                        {saveStatus.message}
                    </span>
                    <span>
                        {wordCount} {wordCount === 1 ? "word" : "words"}
                    </span>
                </div>
                <div className="editor-header-actions">
                    <div
                        className="editor-mode-controls"
                        role="group"
                        aria-label="Writing mode and window controls"
                    >
                        <div className="editor-export-menu" ref={exportMenuRef}>
                            <button
                                className="editor-mode-button"
                                type="button"
                                aria-expanded={isExportOpen}
                                aria-haspopup="menu"
                                title="Export or print document"
                                onClick={() => setIsExportOpen((prev) => !prev)}
                            >
                                Export
                            </button>
                            {isExportOpen ? (
                                <div
                                    className="editor-export-popover"
                                    role="menu"
                                    aria-label="Export format"
                                >
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="editor-export-item"
                                        onClick={handleExportMarkdown}
                                    >
                                        Markdown (.md)
                                    </button>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="editor-export-item"
                                        onClick={handleExportHtml}
                                    >
                                        HTML (.html)
                                    </button>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="editor-export-item"
                                        onClick={handleExportPlainText}
                                    >
                                        Plain Text (.txt)
                                    </button>
                                    <button
                                        type="button"
                                        role="menuitem"
                                        className="editor-export-item"
                                        onClick={handlePrintPdf}
                                    >
                                        Print / Save as PDF…
                                    </button>
                                </div>
                            ) : null}
                        </div>
                        <button
                            className="editor-mode-button"
                            type="button"
                            aria-pressed={isHistoryOpen}
                            title="Browse local version history"
                            onClick={() => setIsHistoryOpen((prev) => !prev)}
                        >
                            History
                        </button>
                        <button
                            className="editor-mode-button"
                            type="button"
                            aria-pressed={isFocusMode}
                            title="Focus mode (⌘⇧F)"
                            onClick={() => setIsFocusMode((prev) => !prev)}
                        >
                            Focus
                        </button>
                        {windowControlsSupported ? (
                            <button
                                className="editor-mode-button"
                                type="button"
                                aria-pressed={isFullscreen}
                                title="Toggle native fullscreen"
                                onClick={() => void toggleFullscreen()}
                            >
                                Fullscreen
                            </button>
                        ) : null}
                    </div>
                    <button
                        className="editor-save-button"
                        type="button"
                        onClick={() => void save()}
                        disabled={isSaving || isLoading || Boolean(document && loadError)}
                    >
                        {isSaving ? "Saving..." : "Save"}
                        <kbd aria-hidden="true">⌘ S</kbd>
                    </button>
                </div>
            </header>

            {isFocusMode ? (
                <div
                    className="editor-focus-hud"
                    role="region"
                    aria-label="Focus mode controls"
                >
                    <span className="editor-focus-hud-meta">
                        {wordCount} {wordCount === 1 ? "word" : "words"}
                        {saveStatus.message ? ` · ${saveStatus.message}` : ""}
                    </span>
                    {windowControlsSupported ? (
                        <button
                            className="editor-mode-button"
                            type="button"
                            aria-pressed={isFullscreen}
                            onClick={() => void toggleFullscreen()}
                        >
                            Fullscreen
                        </button>
                    ) : null}
                    <button
                        className="editor-mode-button is-exit"
                        type="button"
                        onClick={() => setIsFocusMode(false)}
                    >
                        Exit Focus <kbd aria-hidden="true">Esc</kbd>
                    </button>
                </div>
            ) : null}

            {isLoading ? (
                <main className="editor-workspace">
                    <p className="editor-loading" role="status">
                        Opening your document...
                    </p>
                </main>
            ) : document && loadError ? (
                <main className="editor-workspace">
                    <div className="editor-document">
                        <p className="editor-error" role="alert">
                            {loadError}
                        </p>
                        <div className="leave-warning-actions">
                            <button
                                className="secondary-button"
                                type="button"
                                onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                            >
                                Try again
                            </button>
                            <button
                                className="secondary-button"
                                type="button"
                                onClick={onClose}
                            >
                                Back to Library
                            </button>
                        </div>
                    </div>
                </main>
            ) : (
                <LexicalComposer initialConfig={config}>
                    <main className="editor-workspace">
                        <div className="editor-document">
                            <input
                                className="editor-title"
                                value={title}
                                onChange={(event) => {
                                    setTitle(event.target.value);
                                    markEdited();
                                }}
                                placeholder="Untitled document"
                                aria-label="Document title"
                            />
                            {loadError ? (
                                <p className="editor-error" role="alert">
                                    {loadError}
                                </p>
                            ) : null}
                            {saveError ? (
                                <p className="editor-error" role="alert">
                                    {saveError}
                                </p>
                            ) : null}
                            <EditorToolbar />
                            <div className="editor-writing-area">
                                <RichTextPlugin
                                    contentEditable={
                                        <ContentEditable
                                            className="editor-content"
                                            aria-label="Document text"
                                        />
                                    }
                                    placeholder={
                                        <div className="editor-placeholder">
                                            Start writing...
                                        </div>
                                    }
                                    ErrorBoundary={LexicalErrorBoundary}
                                />
                                <HistoryPlugin />
                                <ListPlugin />
                                <HorizontalRulePlugin />
                                <EditorFormattingPlugin />
                                <EditorFocusPlugin isFocusMode={isFocusMode} />
                                <EditorRestorePlugin
                                    restoreRequest={restoreRequest}
                                />
                                <MarkdownShortcutPlugin
                                    transformers={TRANSFORMERS}
                                />
                                <OnChangePlugin
                                    onChange={handleEditorChange}
                                />
                            </div>
                        </div>
                    </main>
                </LexicalComposer>
            )}
            <HistoryDrawer
                documentId={documentId}
                isOpen={isHistoryOpen}
                onClose={() => setIsHistoryOpen(false)}
                onRestore={handleRestoreSnapshot}
            />
            {showLeaveWarning ? (
                <div className="leave-warning-backdrop">
                    <section
                        className="leave-warning-dialog"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="leave-warning-title"
                        aria-describedby="leave-warning-description"
                    >
                        <h2 id="leave-warning-title">Leave without saving?</h2>
                        <p id="leave-warning-description">
                            Your changes haven’t been saved and will be lost if you leave now.
                        </p>
                        <div className="leave-warning-actions">
                            <button
                                ref={keepEditingButtonRef}
                                className="secondary-button"
                                type="button"
                                onClick={() => setShowLeaveWarning(false)}
                            >
                                Keep editing
                            </button>
                            <button
                                className="leave-warning-discard"
                                type="button"
                                onClick={onClose}
                            >
                                Discard changes
                            </button>
                        </div>
                    </section>
                </div>
            ) : null}
        </div>
    );
}
