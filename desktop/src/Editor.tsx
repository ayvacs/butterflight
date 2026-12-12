import { useState } from "react";
import { LexicalComposer } from "@lexical/react/LexicalComposer";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@lexical/react/LexicalHistoryPlugin";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { $getRoot, FORMAT_ELEMENT_COMMAND, FORMAT_TEXT_COMMAND, type ElementFormatType, type TextFormatType } from "lexical";
import { INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND, ListNode, ListItemNode } from "@lexical/list";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import type { EditorState } from "lexical";
import "./Editor.css";

const editorTheme = {
    paragraph: "editor-paragraph",
    heading: { h1: "editor-heading-one", h2: "editor-heading-two" },
    list: { ol: "editor-list-ol", ul: "editor-list-ul", listitem: "editor-list-item" },
};

function ToolbarButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
    return <button type="button" className="editor-tool-button" aria-label={label} title={label} onClick={onClick}>{children}</button>;
}

function Toolbar() {
    const [editor] = useLexicalComposerContext();
    const formatText = (format: TextFormatType) => editor.dispatchCommand(FORMAT_TEXT_COMMAND, format);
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

function BlankDocument({ onClose }: { onClose: () => void }) {
    const [title, setTitle] = useState("");
    const [wordCount, setWordCount] = useState(0);
    const config = {
        namespace: "ButterflightEditor",
        theme: editorTheme,
        nodes: [ListNode, ListItemNode],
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
            </header>
            <LexicalComposer initialConfig={config}>
                <main className="editor-workspace">
                    <div className="editor-document">
                        <input className="editor-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Untitled document" aria-label="Document title" />
                        <Toolbar />
                        <div className="editor-writing-area">
                            <RichTextPlugin
                                contentEditable={<ContentEditable className="editor-content" aria-label="Document text" />}
                                placeholder={<div className="editor-placeholder">Start writing...</div>}
                                ErrorBoundary={LexicalErrorBoundary}
                            />
                            <HistoryPlugin />
                            <ListPlugin />
                            <OnChangePlugin onChange={updateWordCount} />
                        </div>
                    </div>
                </main>
            </LexicalComposer>
        </div>
    );
}

export function Editor({ onClose }: { onClose: () => void }) {
    return <BlankDocument onClose={onClose} />;
}
