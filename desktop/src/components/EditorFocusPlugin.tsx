import { useEffect, useRef } from "react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import {
    $getSelection,
    $isRangeSelection,
    COMMAND_PRIORITY_LOW,
    SELECTION_CHANGE_COMMAND,
} from "lexical";

type EditorFocusPluginProps = {
    isFocusMode: boolean;
};

const FOCUS_ACTIVE_ATTR = "data-focus-active";

/**
 * Highlight the active top-level block while Focus Mode is enabled.
 */
export function EditorFocusPlugin({ isFocusMode }: EditorFocusPluginProps) {
    const [editor] = useLexicalComposerContext();
    const activeKeyRef = useRef<string | null>(null);

    useEffect(() => {
        const clearActiveAttribute = () => {
            if (activeKeyRef.current) {
                const prevEl = editor.getElementByKey(activeKeyRef.current);
                prevEl?.removeAttribute(FOCUS_ACTIVE_ATTR);
                activeKeyRef.current = null;
            }
        };

        const syncFocusBlock = () => {
            if (!isFocusMode) {
                clearActiveAttribute();
                return;
            }

            let nextKey: string | null = null;

            editor.getEditorState().read(() => {
                const selection = $getSelection();
                if ($isRangeSelection(selection)) {
                    const topLevel = selection.anchor.getNode().getTopLevelElement();
                    nextKey = topLevel ? topLevel.getKey() : null;
                }
            });

            if (activeKeyRef.current !== nextKey) {
                if (activeKeyRef.current) {
                    editor
                        .getElementByKey(activeKeyRef.current)
                        ?.removeAttribute(FOCUS_ACTIVE_ATTR);
                }
                if (nextKey) {
                    editor
                        .getElementByKey(nextKey)
                        ?.setAttribute(FOCUS_ACTIVE_ATTR, "true");
                }
                activeKeyRef.current = nextKey;
            }
        };

        syncFocusBlock();

        const unregister = mergeRegister(
            editor.registerUpdateListener(() => {
                syncFocusBlock();
            }),
            editor.registerCommand(
                SELECTION_CHANGE_COMMAND,
                () => {
                    syncFocusBlock();
                    return false;
                },
                COMMAND_PRIORITY_LOW,
            ),
        );

        return () => {
            unregister();
            clearActiveAttribute();
        };
    }, [editor, isFocusMode]);

    return null;
}
