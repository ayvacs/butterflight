import { useEffect, useRef, useState, type ReactNode } from "react";
import { $createCodeNode, CodeNode } from "@lexical/code-core";
import { $isLinkNode, LinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
    $convertFromMarkdownString,
    $convertToMarkdownString,
    TRANSFORMERS,
} from "@lexical/markdown";
import {
    INSERT_ORDERED_LIST_COMMAND,
    INSERT_UNORDERED_LIST_COMMAND,
    ListItemNode,
    ListNode,
} from "@lexical/list";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { HorizontalRulePlugin } from "@lexical/react/LexicalHorizontalRulePlugin";
import {
    HorizontalRuleNode,
    INSERT_HORIZONTAL_RULE_COMMAND,
} from "@lexical/react/LexicalHorizontalRuleNode";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import {
    $createHeadingNode,
    $isHeadingNode,
    HeadingNode,
    $createQuoteNode,
    $isQuoteNode,
    QuoteNode,
    type HeadingTagType,
} from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
    $createParagraphNode,
    $getRoot,
    $getSelection,
    $isElementNode,
    $isRangeSelection,
    $isTextNode,
    $setTextFormat,
    COMMAND_PRIORITY_HIGH,
    createCommand,
    FORMAT_ELEMENT_COMMAND,
    KEY_DOWN_COMMAND,
    type EditorState,
    type ElementFormatType,
    type TextFormatType,
} from "lexical";
import { loadDocument, saveDocument, type SavedDocument } from "./documents";
import "./Editor.css";

type TextFormats = {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikethrough: boolean;
    code: boolean;
    highlight: boolean;
};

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

const TOGGLE_TEXT_FORMAT_COMMAND =
    createCommand<TextFormatType>("TOGGLE_TEXT_FORMAT_COMMAND");

const textFormatByShortcut: Record<string, TextFormatType> = {
    b: "bold",
    i: "italic",
    u: "underline",
    x: "strikethrough",
};

// Render a reusable accessible button for an editor tool.
function ToolbarButton({
    label,
    onClick,
    children,
    pressed,
}: {
    label: string;
    onClick: () => void;
    children: ReactNode;
    pressed?: boolean;
}) {
    return (
        <button
            type="button"
            className="editor-tool-button"
            aria-label={label}
            aria-pressed={pressed}
            title={label}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

// Draw the alignment glyph for the selected paragraph alignment.
function AlignmentIcon({
    align,
}: {
    align: "left" | "center" | "right" | "justify";
}) {
    const lastLine =
        align === "center"
            ? "M4 12.5h8"
            : align === "right"
              ? "M6 12.5h8"
              : "M2 12.5h12";

    return (
        <svg
            className="editor-align-glyph"
            aria-hidden="true"
            viewBox="0 0 16 16"
            fill="none"
        >
            <path
                d={`M2 3.5h12M2 8h12${lastLine}`}
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
            />
        </svg>
    );
}

// Narrow a select value to the heading tags supported by Lexical.
function isHeadingTag(value: string): value is HeadingTagType {
    return (
        value === "h1" ||
        value === "h2" ||
        value === "h3" ||
        value === "h4" ||
        value === "h5" ||
        value === "h6"
    );
}

// Show formatting controls and keep them in sync with the current selection.
function Toolbar() {
    const [editor] = useLexicalComposerContext();
    const [activeFormats, setActiveFormats] = useState<TextFormats>({
        bold: false,
        italic: false,
        underline: false,
        strikethrough: false,
        code: false,
        highlight: false,
    });
    const [alignment, setAlignment] = useState<ElementFormatType>("left");
    const [heading, setHeading] = useState<
        HeadingTagType | "paragraph" | "quote" | "code"
    >("paragraph");
    const [isLink, setIsLink] = useState(false);

    // Apply or remove an inline text style.
    const formatText = (format: TextFormatType) => {
        editor.dispatchCommand(TOGGLE_TEXT_FORMAT_COMMAND, format);
    };

    // Set alignment on the selected block.
    const formatElement = (format: ElementFormatType) => {
        editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, format);
    };

    const formatBlock = (
        block: HeadingTagType | "paragraph" | "quote" | "code",
    ) => {
        editor.update(() => {
            const selection = $getSelection();
            if (!$isRangeSelection(selection)) {
                return;
            }

            $setBlocksType(selection, () =>
                block === "paragraph"
                    ? $createParagraphNode()
                    : block === "quote"
                      ? $createQuoteNode()
                      : block === "code"
                        ? $createCodeNode()
                        : $createHeadingNode(block),
            );
        });
    };

    const toggleLink = () => {
        editor.update(() => {
            const selection = $getSelection();
            if (!$isRangeSelection(selection) || selection.isCollapsed()) {
                return;
            }
            const url = window.prompt("Link URL");
            if (url?.trim()) {
                editor.dispatchCommand(TOGGLE_LINK_COMMAND, url.trim());
            } else if (url === "") {
                editor.dispatchCommand(TOGGLE_LINK_COMMAND, null);
            }
        });
    };

    useEffect(
        () =>
            editor.registerUpdateListener(({ editorState }) => {
                editorState.read(() => {
                    const selection = $getSelection();
                    if (!$isRangeSelection(selection)) {
                        setActiveFormats({
                            bold: false,
                            italic: false,
                            underline: false,
                            strikethrough: false,
                            code: false,
                            highlight: false,
                        });
                        setAlignment("left");
                        setHeading("paragraph");
                        setIsLink(false);
                        return;
                    }

                    setActiveFormats({
                        bold: selection.hasFormat("bold"),
                        italic: selection.hasFormat("italic"),
                        underline: selection.hasFormat("underline"),
                        strikethrough: selection.hasFormat("strikethrough"),
                        code: selection.hasFormat("code"),
                        highlight: selection.hasFormat("highlight"),
                    });

                    const anchorNode = selection.anchor.getNode();
                    const blockNode = $isElementNode(anchorNode)
                        ? anchorNode
                        : anchorNode.getParent();
                    const format = $isElementNode(blockNode)
                        ? blockNode.getFormatType()
                        : "left";

                    setAlignment(format || "left");
                    setHeading(
                        $isHeadingNode(blockNode)
                            ? blockNode.getTag()
                            : $isQuoteNode(blockNode)
                              ? "quote"
                              : blockNode?.getType() === "code"
                                ? "code"
                                : "paragraph",
                    );

                    const parentNode = anchorNode.getParent();
                    setIsLink($isLinkNode(anchorNode) || $isLinkNode(parentNode));
                });
            }),
        [editor],
    );

    return (
        <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
            <div className="editor-toolbar-group" role="group" aria-label="Text style">
                <ToolbarButton
                    label="Bold"
                    pressed={activeFormats.bold}
                    onClick={() => formatText("bold")}
                >
                    <strong>B</strong>
                </ToolbarButton>
                <ToolbarButton
                    label="Italic"
                    pressed={activeFormats.italic}
                    onClick={() => formatText("italic")}
                >
                    <em>I</em>
                </ToolbarButton>
                <ToolbarButton
                    label="Underline"
                    pressed={activeFormats.underline}
                    onClick={() => formatText("underline")}
                >
                    <u>U</u>
                </ToolbarButton>
                <ToolbarButton
                    label="Strikethrough"
                    pressed={activeFormats.strikethrough}
                    onClick={() => formatText("strikethrough")}
                >
                    <span aria-hidden="true"><s>S</s></span>
                </ToolbarButton>
                <ToolbarButton
                    label="Inline code"
                    pressed={activeFormats.code}
                    onClick={() => formatText("code")}
                >
                    <span aria-hidden="true">&lt;/&gt;</span>
                </ToolbarButton>
                <ToolbarButton
                    label="Highlight"
                    pressed={activeFormats.highlight}
                    onClick={() => formatText("highlight")}
                >
                    <span aria-hidden="true"><mark>H</mark></span>
                </ToolbarButton>
                <ToolbarButton
                    label="Link"
                    pressed={isLink}
                    onClick={toggleLink}
                >
                    <span aria-hidden="true">↗</span>
                </ToolbarButton>
            </div>
            <span className="editor-toolbar-divider" aria-hidden="true" />
            <div
                className="editor-toolbar-group"
                role="group"
                aria-label="Block style"
            >
                <select
                    className="editor-heading-select"
                    aria-label="Heading level"
                    value={heading}
                    onChange={(event) => {
                        const value = event.currentTarget.value;
                        if (
                            value === "paragraph" ||
                            value === "quote" ||
                            value === "code" ||
                            isHeadingTag(value)
                        ) {
                            formatBlock(value);
                        }
                    }}
                >
                    <option value="paragraph">Paragraph</option>
                    <option value="quote">Block quote</option>
                    <option value="code">Code block</option>
                    <option value="h1">Heading 1</option>
                    <option value="h2">Heading 2</option>
                    <option value="h3">Heading 3</option>
                    <option value="h4">Heading 4</option>
                    <option value="h5">Heading 5</option>
                    <option value="h6">Heading 6</option>
                </select>
            </div>
            <span className="editor-toolbar-divider" aria-hidden="true" />
            <div
                className="editor-toolbar-group"
                role="group"
                aria-label="Text alignment"
            >
                <ToolbarButton
                    label="Align left"
                    pressed={alignment === "left"}
                    onClick={() => formatElement("left")}
                >
                    <AlignmentIcon align="left" />
                </ToolbarButton>
                <ToolbarButton
                    label="Align center"
                    pressed={alignment === "center"}
                    onClick={() => formatElement("center")}
                >
                    <AlignmentIcon align="center" />
                </ToolbarButton>
                <ToolbarButton
                    label="Align right"
                    pressed={alignment === "right"}
                    onClick={() => formatElement("right")}
                >
                    <AlignmentIcon align="right" />
                </ToolbarButton>
                <ToolbarButton
                    label="Justify"
                    pressed={alignment === "justify"}
                    onClick={() => formatElement("justify")}
                >
                    <AlignmentIcon align="justify" />
                </ToolbarButton>
            </div>
            <span className="editor-toolbar-divider" aria-hidden="true" />
            <div className="editor-toolbar-group" role="group" aria-label="Lists">
                <ToolbarButton
                    label="Bulleted list"
                    onClick={() =>
                        editor.dispatchCommand(
                            INSERT_UNORDERED_LIST_COMMAND,
                            undefined,
                        )
                    }
                >
                    <span className="editor-list-glyph" aria-hidden="true">≡</span>
                </ToolbarButton>
                <ToolbarButton
                    label="Numbered list"
                    onClick={() =>
                        editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)
                    }
                >
                    <span className="editor-list-glyph" aria-hidden="true">1.</span>
                </ToolbarButton>
            </div>
            <span className="editor-toolbar-divider" aria-hidden="true" />
            <div className="editor-toolbar-group" role="group" aria-label="Insert">
                <ToolbarButton
                    label="Horizontal rule"
                    onClick={() =>
                        editor.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined)
                    }
                >
                    <span aria-hidden="true">─</span>
                </ToolbarButton>
            </div>
        </div>
    );
}

// Register toolbar formatting commands and their keyboard shortcuts.
function FormattingShortcutsPlugin() {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        // Treat a mixed-format selection as needing the format enabled throughout.
        const unregisterFormat = editor.registerCommand(
            TOGGLE_TEXT_FORMAT_COMMAND,
            (format) => {
                const selection = $getSelection();
                if (!$isRangeSelection(selection)) {
                    return false;
                }

                const selectedTextNodes = selection.getNodes().filter($isTextNode);
                const alreadyApplied = selection.isCollapsed()
                    ? selection.hasFormat(format)
                    : selectedTextNodes.length > 0 &&
                      selectedTextNodes.every((node) => node.hasFormat(format));

                $setTextFormat(selection, { [format]: !alreadyApplied });
                return true;
            },
            COMMAND_PRIORITY_HIGH,
        );

        const unregisterShortcut = editor.registerCommand(
            KEY_DOWN_COMMAND,
            (event) => {
                if (!(event.metaKey || event.ctrlKey) || event.altKey) {
                    return false;
                }

                const format = textFormatByShortcut[event.key.toLowerCase()];
                if (format) {
                    event.preventDefault();
                    editor.dispatchCommand(TOGGLE_TEXT_FORMAT_COMMAND, format);
                    return true;
                }

                if (event.key.toLowerCase() === "k") {
                    event.preventDefault();
                    editor.update(() => {
                        const selection = $getSelection();
                        if (!$isRangeSelection(selection) || selection.isCollapsed()) {
                            return;
                        }
                        const url = window.prompt("Link URL");
                        if (url !== null) {
                            editor.dispatchCommand(
                                TOGGLE_LINK_COMMAND,
                                url.trim() || null,
                            );
                        }
                    });
                    return true;
                }

                return false;
            },
            COMMAND_PRIORITY_HIGH,
        );

        return () => {
            unregisterFormat();
            unregisterShortcut();
        };
    }, [editor]);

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
    const [isSaving, setIsSaving] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [isSaved, setIsSaved] = useState(false);
    const [showLeaveWarning, setShowLeaveWarning] = useState(false);
    const [wordCount, setWordCount] = useState(0);
    const editVersion = useRef(0);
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
                        reason instanceof Error
                            ? reason.message
                            : "Unable to open this document.",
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
    }, [document]);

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
            setDocumentId(await saveDocument(documentId, title, content));
            onSaved();
            didSave = true;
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
        const handleSaveShortcut = (event: globalThis.KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLocaleLowerCase() === "s"
            ) {
                event.preventDefault();
                if (!isSaving && !isLoading && !(Boolean(document) && loadError)) {
                    void save();
                }
            }
        };

        window.addEventListener("keydown", handleSaveShortcut);
        return () => window.removeEventListener("keydown", handleSaveShortcut);
    });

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
                      undefined,
                      { shouldPreserveNewLines: true },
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

            const nextContent = $convertToMarkdownString(
                TRANSFORMERS,
                undefined,
                { shouldPreserveNewLines: true },
            );
            if (nextContent !== content) {
                setContent(nextContent);
                markEdited();
            }
        });
    };

    return (
        <div className="editor-screen">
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
                <button
                    className="editor-save-button"
                    type="button"
                    onClick={() => void save()}
                    disabled={isSaving || isLoading || Boolean(document && loadError)}
                >
                    {isSaving ? "Saving..." : "Save"}
                    <kbd aria-hidden="true">⌘ S</kbd>
                </button>
            </header>

            {isLoading ? (
                <main className="editor-workspace">
                    <p className="editor-loading" role="status">
                        Opening your document...
                    </p>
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
                            <Toolbar />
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
                                <FormattingShortcutsPlugin />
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
