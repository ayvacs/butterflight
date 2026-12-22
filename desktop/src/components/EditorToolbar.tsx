import { useEffect, useState, type ReactNode } from "react";
import { $createCodeNode } from "@lexical/code-core";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import {
    INSERT_ORDERED_LIST_COMMAND,
    INSERT_UNORDERED_LIST_COMMAND,
} from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
    $createHeadingNode,
    $isHeadingNode,
    $createQuoteNode,
    $isQuoteNode,
    type HeadingTagType,
} from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import {
    $createParagraphNode,
    $getSelection,
    $isElementNode,
    $isRangeSelection,
    FORMAT_ELEMENT_COMMAND,
    type ElementFormatType,
    type TextFormatType,
} from "lexical";
import { INSERT_HORIZONTAL_RULE_COMMAND } from "@lexical/react/LexicalHorizontalRuleNode";
import { TOGGLE_TEXT_FORMAT_COMMAND } from "./EditorFormattingPlugin";

type TextFormats = {
    bold: boolean;
    italic: boolean;
    underline: boolean;
    strikethrough: boolean;
    code: boolean;
    highlight: boolean;
};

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

export function EditorToolbar() {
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

    const formatText = (format: TextFormatType) => {
        editor.dispatchCommand(TOGGLE_TEXT_FORMAT_COMMAND, format);
    };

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
