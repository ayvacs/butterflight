import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type NativeWindowState = {
    supported: boolean;
    isFullscreen: boolean;
};

/**
 * Read the current Tauri window fullscreen state.
 * Returns unsupported defaults when running outside the Tauri runtime.
 */
export async function getNativeWindowState(): Promise<NativeWindowState> {
    if (!isTauri()) {
        return {
            supported: false,
            isFullscreen: false,
        };
    }

    try {
        const appWindow = getCurrentWindow();
        const isFullscreen = await appWindow.isFullscreen();

        return {
            supported: true,
            isFullscreen,
        };
    } catch {
        return {
            supported: false,
            isFullscreen: false,
        };
    }
}

/**
 * Toggle native fullscreen mode on the current Tauri window.
 * Returns the resulting fullscreen state.
 */
export async function setNativeFullscreen(enabled: boolean): Promise<boolean> {
    if (!isTauri()) {
        return false;
    }

    const appWindow = getCurrentWindow();
    await appWindow.setFullscreen(enabled);
    return appWindow.isFullscreen();
}
