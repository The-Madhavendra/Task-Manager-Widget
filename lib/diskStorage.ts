import { isTauriEnvironment } from "./tauriBridge";

/**
 * Saves a string payload directly to a physical file on disk via Tauri IPC.
 * Falls back gracefully to false if running in a web browser.
 */
export async function saveToDisk(filename: string, content: string): Promise<boolean> {
  if (!isTauriEnvironment()) {
    return false;
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("save_disk_file", { filename, content });
    return true;
  } catch (err) {
    console.warn(`[DiskStorage] Failed to save ${filename} to disk:`, err);
    return false;
  }
}

/**
 * Loads a string payload directly from physical disk via Tauri IPC.
 * Returns null if running in browser or if file does not exist yet.
 */
export async function loadFromDisk(filename: string): Promise<string | null> {
  if (!isTauriEnvironment()) {
    return null;
  }
  try {
    const { invoke } = await import("@tauri-apps/api/core");
    const result = await invoke<string>("load_disk_file", { filename });
    return result;
  } catch (err) {
    return null;
  }
}
