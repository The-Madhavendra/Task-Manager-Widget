/**
 * Tauri Bridge helper module
 * Provides borderless window management, always-on-top, resize and drag helpers
 * with graceful no-op fallbacks when running in a web browser.
 */

export function isTauriEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as any).__TAURI_INTERNALS__ ||
    (window as any).__TAURI__ ||
    (window as any).__TAURI_METADATA__ ||
    (window as any).__TAURI_IPC__
  );
}

export async function minimizeWindow(): Promise<void> {
  let executed = false;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    if (currentWin && typeof currentWin.hide === "function") {
      await currentWin.hide();
      executed = true;
    } else if (currentWin && typeof currentWin.minimize === "function") {
      await currentWin.minimize();
      executed = true;
    }
  } catch (err) {
    console.warn("Could not minimize/hide window via Tauri:", err);
  }

  // If running in web browser or Tauri minimize failed, dispatch UI fallback event
  if (!executed && typeof window !== "undefined") {
    console.log("[Tauri Bridge] Dispatched widget:minimize event");
    window.dispatchEvent(new CustomEvent("widget:minimize"));
  }
}

export async function closeWindow(): Promise<void> {
  let executed = false;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    if (currentWin && typeof currentWin.hide === "function") {
      // Hide to system tray instead of terminating widget process
      await currentWin.hide();
      executed = true;
    } else if (currentWin && typeof currentWin.close === "function") {
      await currentWin.close();
      executed = true;
    }
  } catch (err) {
    console.warn("Could not close/hide window via Tauri:", err);
  }

  // If running in web browser or Tauri close failed, dispatch UI fallback event
  if (!executed && typeof window !== "undefined") {
    console.log("[Tauri Bridge] Dispatched widget:close event");
    window.dispatchEvent(new CustomEvent("widget:close"));
    try {
      window.close();
    } catch {}
  }
}

export async function setAlwaysOnTop(enabled: boolean): Promise<boolean> {
  if (!isTauriEnvironment()) {
    console.log(`[Tauri Mock] Set always-on-top: ${enabled}`);
    return enabled;
  }
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setAlwaysOnTop(enabled);
    return enabled;
  } catch (err) {
    console.warn("Could not set always-on-top via Tauri:", err);
    return false;
  }
}

export async function setAlwaysOnBottom(enabled: boolean): Promise<boolean> {
  if (!isTauriEnvironment()) {
    console.log(`[Tauri Mock] Set always-on-bottom: ${enabled}`);
    return enabled;
  }
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().setAlwaysOnBottom(enabled);
    return enabled;
  } catch (err) {
    console.warn("Could not set always-on-bottom via Tauri:", err);
    return false;
  }
}

export async function resizeForViewMode(
  mode: 'compact' | 'expanded',
  customWidth?: number,
  customHeight?: number
): Promise<void> {
  if (!isTauriEnvironment()) {
    return;
  }
  try {
    const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    if (!currentWin) return;

    const targetW = customWidth || (mode === 'compact' ? 440 : 920);
    const targetH = customHeight || (mode === 'compact' ? 600 : 640);

    const monitor = await currentMonitor();
    if (monitor) {
      const scale = monitor.scaleFactor || 1;
      const monitorLeft = monitor.position.x / scale;
      const monitorTop = monitor.position.y / scale;
      const monitorWidth = monitor.size.width / scale;
      const monitorHeight = monitor.size.height / scale;
      const monitorRight = monitorLeft + monitorWidth;
      const monitorBottom = monitorTop + monitorHeight;

      let currentX = monitorLeft + 20;
      let currentY = monitorTop + 28;
      let currentW = targetW;
      let currentH = targetH;

      try {
        const [pos, size] = await Promise.all([
          currentWin.outerPosition(),
          currentWin.outerSize()
        ]);
        if (pos) {
          currentX = pos.x / scale;
          currentY = pos.y / scale;
        }
        if (size) {
          currentW = size.width / scale;
          currentH = size.height / scale;
        }
      } catch (e) {
        console.warn("Could not read window position/size:", e);
      }

      let newX = currentX;
      let newY = currentY;

      // Check if expanding to targetW would exceed right edge of active monitor
      if (currentX + targetW > monitorRight - 16) {
        // Shift left so the right edge stays neatly within the screen with a 20px margin
        newX = Math.max(monitorLeft + 16, monitorRight - targetW - 20);
      } else if (currentX + currentW >= monitorRight - 60 && targetW < currentW) {
        // If shrinking back to compact and was anchored to the right edge,
        // keep the right edge cleanly anchored to the right side of the screen
        newX = Math.max(monitorLeft + 16, monitorRight - targetW - 20);
      }

      // Keep window within top and bottom monitor boundaries
      if (newY + targetH > monitorBottom - 16) {
        newY = Math.max(monitorTop + 16, monitorBottom - targetH - 20);
      }
      if (newX < monitorLeft + 16) {
        newX = monitorLeft + 16;
      }
      if (newY < monitorTop + 16) {
        newY = monitorTop + 16;
      }

      const needsReposition =
        Math.round(newX) !== Math.round(currentX) ||
        Math.round(newY) !== Math.round(currentY);

      if (targetW > currentW) {
        // When expanding: reposition first so window never extends past the screen edge
        if (needsReposition) {
          await currentWin.setPosition(new LogicalPosition(Math.round(newX), Math.round(newY)));
        }
        await currentWin.setSize(new LogicalSize(Math.round(targetW), Math.round(targetH)));
      } else {
        // When collapsing: resize first, then reposition
        await currentWin.setSize(new LogicalSize(Math.round(targetW), Math.round(targetH)));
        if (needsReposition) {
          await currentWin.setPosition(new LogicalPosition(Math.round(newX), Math.round(newY)));
        }
      }
      return;
    }

    await currentWin.setSize(new LogicalSize(targetW, targetH));
  } catch (err) {
    console.warn("Could not resize window via Tauri:", err);
  }
}

export async function positionTopRight(): Promise<void> {
  if (!isTauriEnvironment()) {
    return;
  }
  try {
    const { getCurrentWindow, currentMonitor, LogicalPosition, LogicalSize } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    const monitor = await currentMonitor();
    if (monitor && currentWin) {
      const scale = monitor.scaleFactor || 1;
      const monitorLeft = monitor.position.x / scale;
      const monitorTop = monitor.position.y / scale;
      const monitorWidth = monitor.size.width / scale;
      const winWidth = 440;
      const x = Math.max(monitorLeft + 20, Math.round(monitorLeft + monitorWidth - winWidth - 28));
      const y = Math.round(monitorTop + 28); // Clean top margin from top edge of PC screen
      await currentWin.setPosition(new LogicalPosition(x, y));
      await currentWin.setMinSize(new LogicalSize(400, 220));
      console.log(`[Tauri Bridge] Window positioned at top-right of active monitor: (${x}, ${y}) with min-width: 400px`);
    }
  } catch (err) {
    console.warn("Could not position window to top-right via Tauri:", err);
  }
}

export async function ensureMinWindowSize(minW = 400, minH = 220): Promise<void> {
  if (!isTauriEnvironment()) return;
  try {
    const { getCurrentWindow, LogicalSize } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    if (currentWin && typeof currentWin.setMinSize === "function") {
      await currentWin.setMinSize(new LogicalSize(minW, minH));
    }
  } catch (err) {
    console.warn("Could not set window minSize via Tauri:", err);
  }
}

export async function setSkipTaskbar(skip: boolean = true): Promise<boolean> {
  if (!isTauriEnvironment()) return skip;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    if (currentWin && typeof (currentWin as any).setSkipTaskbar === "function") {
      await (currentWin as any).setSkipTaskbar(skip);
      console.log(`[Tauri Bridge] Set skipTaskbar: ${skip}`);
      return true;
    }
  } catch (err) {
    console.warn("Could not setSkipTaskbar via Tauri:", err);
  }
  return false;
}

export async function setMinimizable(minimizable: boolean = false): Promise<boolean> {
  if (!isTauriEnvironment()) return minimizable;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const currentWin = getCurrentWindow();
    if (currentWin && typeof (currentWin as any).setMinimizable === "function") {
      await (currentWin as any).setMinimizable(minimizable);
      console.log(`[Tauri Bridge] Set minimizable: ${minimizable}`);
      return true;
    }
  } catch (err) {
    console.warn("Could not setMinimizable via Tauri:", err);
  }
  return false;
}

export async function enableAutostart(): Promise<boolean> {
  if (!isTauriEnvironment()) {
    console.log("[Tauri Mock] Autostart enabled");
    return true;
  }
  try {
    const { enable, isEnabled } = await import("@tauri-apps/plugin-autostart");
    const active = await isEnabled();
    if (!active) {
      await enable();
      console.log("[Tauri Bridge] Autostart enabled via plugin-autostart");
    }
    return true;
  } catch (err) {
    console.warn("Could not enable autostart:", err);
    return false;
  }
}

export async function disableAutostart(): Promise<boolean> {
  if (!isTauriEnvironment()) {
    console.log("[Tauri Mock] Autostart disabled");
    return false;
  }
  try {
    const { disable, isEnabled } = await import("@tauri-apps/plugin-autostart");
    const active = await isEnabled();
    if (active) {
      await disable();
      console.log("[Tauri Bridge] Autostart disabled via plugin-autostart");
    }
    return false;
  } catch (err) {
    console.warn("Could not disable autostart:", err);
    return false;
  }
}

export async function isAutostartActive(): Promise<boolean> {
  if (!isTauriEnvironment()) return false;
  try {
    const { isEnabled } = await import("@tauri-apps/plugin-autostart");
    return await isEnabled();
  } catch {
    return false;
  }
}


