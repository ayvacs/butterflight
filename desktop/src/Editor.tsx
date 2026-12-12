import { useEffect, useState } from "react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { $getRoot, $getSelection, $isRangeSelection, $isTextNode, $setTextFormat, COMMAND_PRIORITY_HIGH, createCommand, FORMAT_ELEMENT_COMMAND, KEY_DOWN_COMMAND, type ElementFormatType, type TextFormatType } from "lexical";
import { INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND, ListNode, ListItemNode } from "@lexical/list";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import type { EditorState } from "lexical";
import { loadDocument, saveDocument, type SavedDocument } from "./documents";
import "./Editor.css";

const editorTheme = {
    paragraph: "editor-paragraph",
    heading: { h1: "editor-heading-one", h2: "editor-heading-two" },
    list: { ol: "editor-list-ol", ul: "editor-list-ul", listitem: "editor-list-item" },
    text: {
        bold: "editor-text-bold",
        italic: "editor-text-italic",
        underline: "editor-text-underline",
        strikethrough: "editor-text-strikethrough",
        underlineStrikethrough: "editor-text-underline-strikethrough",
    },
};

const TOGGLE_TEXT_FORMAT_COMMAND = createCommand<TextFormatType>("TOGGLE_TEXT_FORMAT_COMMAND");

function ToolbarButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return (
        <button
            type="button"
            className="editor-tool-button"
            aria-label={label}
            title={label}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

function Toolbar() {
    const [editor] = useLexicalComposerContext();
    const formatText = (format: TextFormatType) => editor.dispatchCommand(TOGGLE_TEXT_FORMAT_COMMAND, format);
    const formatElement = (format: ElementFormatType) => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, format);
    return (
        <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
            <ToolbarButton label="Bold" onClick={() => formatText("bold")}><strong>B</strong></ToolbarButton>
            <ToolbarButton label="Italic" onClick={() => formatText("italic")}><em>I</em></ToolbarButton>
            <ToolbarButton label="Underline" onClick={() => formatText("underline")}><u>U</u></ToolbarButton>
            <span className="editor-toolbar-divider" />
            <ToolbarButton label="Align left" onClick={() => formatElement("left")}>≡</ToolbarButton>
            <ToolbarButton label="Align center" onClick={() => formatElement("center")}>≡</ToolbarButton>
            <span className="editor-toolbar-divider" />
            <ToolbarButton label="Bulleted list" onClick={() => editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)}>• List</ToolbarButton>
            <ToolbarButton label="Numbered list" onClick={() => editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)}>1. List</ToolbarButton>
        </div>
    );
}

function FormattingShortcutsPlugin() {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        const unregisterFormat = editor.registerCommand(
            TOGGLE_TEXT_FORMAT_COMMAND,
            (format) => {
                const selection = $getSelection();
                if (!$isRangeSelection(selection)) return false;

                const selectedTextNodes = selection.getNodes().filter($isTextNode);
                const alreadyApplied = selection.isCollapsed()
                    ? selection.hasFormat(format)
                    : selectedTextNodes.length > 0 && selectedTextNodes.every((node) => node.hasFormat(format));
                $setTextFormat(selection, { [format]: !alreadyApplied });
                return true;
            },
            COMMAND_PRIORITY_HIGH,
        );
        const unregisterShortcut = editor.registerCommand(
            KEY_DOWN_COMMAND,
            (event) => {
                if (!(event.metaKey || event.ctrlKey) || event.altKey) return false;
                const formatByKey: Record<string, TextFormatType> = {
                    b: "bold",
                    i: "italic",
                    u: "underline",
                };
                const format = formatByKey[event.key.toLowerCase()];
                if (!format) return false;
                event.preventDefault();
                editor.dispatchCommand(TOGGLE_TEXT_FORMAT_COMMAND, format);
                return true;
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

function BlankDocument({ document, onClose, onSaved }: { document: SavedDocument | null; onClose: () => void; onSaved: () => void }) {
    const [title, setTitle] = useState(document?.title ?? "");
    const [initialContent, setInitialContent] = useState("");
    const [documentId, setDocumentId] = useState(document?.id ?? null);
    const [content, setContent] = useState("");
    const [isLoading, setIsLoading] = useState(Boolean(document));
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [wordCount, setWordCount] = useState(0);
    useEffect(() => {
        if (!document) return;
        let cancelled = false;
        void loadDocument(document.id).then((loaded) => {
            if (!cancelled) { setInitialContent(loaded.content); setContent(loaded.content); }
        }).catch((reason: unknown) => {
            if (!cancelled) setError(reason instanceof Error ? reason.message : "Unable to open this document.");
        }).finally(() => { if (!cancelled) setIsLoading(false); });
        return () => { cancelled = true; };
    }, [document]);
    const save = async () => {
        setIsSaving(true); setError(null);
        try { setDocumentId(await saveDocument(documentId, title, content)); onSaved(); }
        catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save this document."); }
        finally { setIsSaving(false); }
    };
    const config = {
        namespace: "ButterflightEditor",
        theme: editorTheme,
        nodes: [ListNode, ListItemNode],
        editorState: initialContent ? JSON.stringify({
            root: { children: initialContent.split(/\n/).map((line) => ({ children: line ? [{ detail: 0, format: 0, mode: "normal", style: "", text: line, type: "text", version: 1 }] : [], direction: null, format: "", indent: 0, type: "paragraph", version: 1 })), direction: null, format: "", indent: 0, type: "root", version: 1 },
        }) : undefined,
        onError(error: Error) { throw error; },
    };
    const updateWordCount = (state: EditorState) => {
        state.read(() => {
            const text = $getRoot().getTextContent().trim();
            setWordCount(text ? text.split(/\s+/).length : 0);
        });
    };
    return (
        <div className="editor-screen">
            <header className="editor-header">
                <button className="editor-back-button" type="button" onClick={onClose} aria-label="Back to documents">← <span>Library</span></button>
                <div className="editor-header-title">Butterflight</div>
                <div className="editor-header-meta">{wordCount} {wordCount === 1 ? "word" : "words"}</div>
                <button className="editor-save-button" type="button" onClick={() => void save()} disabled={isSaving || isLoading || Boolean(document && error)}>{isSaving ? "Saving..." : "Save"}</button>
            </header>
            {!isLoading && <LexicalComposer initialConfig={config}>
                <main className="editor-workspace">
                    <div className="editor-document">
                        <input className="editor-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Untitled document" aria-label="Document title" />
                        {isLoading ? <p>Loading document...</p> : null}
                        {error ? <p role="alert">{error}</p> : null}
                        <Toolbar />
                        <div className="editor-writing-area">
                            <RichTextPlugin
                                contentEditable={<ContentEditable className="editor-content" aria-label="Document text" />}
                                placeholder={<div className="editor-placeholder">Start writing...</div>}
                                ErrorBoundary={LexicalErrorBoundary}
                            />
                            <HistoryPlugin />
                            <ListPlugin />
                            <FormattingShortcutsPlugin />
                            <OnChangePlugin onChange={(state) => { updateWordCount(state); state.read(() => setContent($getRoot().getTextContent())); }} />
                        </div>
                    </div>
                </main>
            </LexicalComposer>}
        </div>
    );
}

export function Editor({ document = null, onClose, onSaved }: { document?: SavedDocument | null; onClose: () => void; onSaved: () => void }) {
    return <BlankDocument document={document} onClose={onClose} onSaved={onSaved} />;
}
