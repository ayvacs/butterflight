import { useEffect } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import {
    $getSelection,
    $isRangeSelection,
    $isTextNode,
    $setTextFormat,
    COMMAND_PRIORITY_HIGH,
    createCommand,
    KEY_DOWN_COMMAND,
    type TextFormatType,
} from "lexical";
import { TOGGLE_LINK_COMMAND } from "@lexical/link";

export const TOGGLE_TEXT_FORMAT_COMMAND =
    createCommand<TextFormatType>("TOGGLE_TEXT_FORMAT_COMMAND");

const textFormatByShortcut: Record<string, TextFormatType> = {
    b: "bold",
    i: "italic",
    u: "underline",
    x: "strikethrough",
};

export function EditorFormattingPlugin() {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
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
