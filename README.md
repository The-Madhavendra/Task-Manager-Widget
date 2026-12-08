# Task Tracker Widget

A lightweight, borderless Windows desktop widget built with **Next.js** and **Tauri** for keeping your active priorities, daily checklists, focus timers, and goal deadlines right on your desktop without cluttering your workspace.

---

## Download & Install

The Windows installer is saved directly in the root of this repository:

- **Installer:** [`Task-Tracker-Widget_0.1.0_x64-setup.exe`](./Task-Tracker-Widget_0.1.0_x64-setup.exe) (`./Task-Tracker-Widget_0.1.0_x64-setup.exe`)

Download and run `Task-Tracker-Widget_0.1.0_x64-setup.exe` to install and launch the widget on Windows.

---

## Screenshots

### Compact Desktop Widget
Pinned to the desktop showing active cards per priority layer, live focus timers, and expandable task checklists:

![Compact Desktop Widget View](./Screenshots/Screenshot%202026-12-08%20175957.png)

### Expanded Kanban Board
Full priority map for managing layers, creating/reordering cards, tracking deadline trails, and marking projects complete:

![Expanded Kanban View](./Screenshots/Screenshot%202026-12-08%20180015.png)

---

## Local-First & Desktop Behavior

- **100% Local & Offline:** No accounts, no cloud sync, no external API calls, and no telemetry. All goals, layers, checklists, timers, theme settings, and daily logs are stored locally on your machine (`%APPDATA%\com.madhavendra.taskmanagerwidget` as `priority_map_data.json`, `master_config.json`, `card_timers.json`, and `daily_log.csv`).
- **System Tray Integration:** Runs discreetly as a borderless desktop widget hidden from the Windows taskbar. Closing or minimizing hides it to the system tray—left-click the tray icon to show/hide, or right-click to toggle or quit.
- **Starts on Boot by Default:** Automatically registers to launch on Windows startup so your priority board is ready whenever you log in (can be toggled anytime in **Settings → Themes & Style → Desktop Widget & Startup Integration**).

---

## Features

- **Compact & Expanded Views:** Toggle between a minimal desktop widget (showing the active focus card per layer) and a full Kanban board.
- **Priority Layers & Connected Groups:** Create color-coded layers with time budgets, hide/unhide layers from Compact View, or connect layers into switchable carousel groups.
- **Focus Timers & Quota Alerts:** Per-card circular play/pause timer tracking daily, weekly, or monthly time commitments, with editable session time logs and desktop quota notifications.
- **Task Checklists & Daily Tracking:** Expandable per-card checklists with smooth drag-to-reorder, **Today (✓)** daily completion pills, and **Project (✓)** completion tracking with day counts and customizable stamps.
- **Deadline Trails:** Set deadlines and record extension history directly on each project card.
- **Drag & Drop Organization:** Reorder cards within or across layers and rearrange layers in Expanded View.
- **Live Theme & Backup Controls:** Switch between *Floating*, *Glass*, and *Opaque* presets with live transparency, blur, border, and corner sliders, plus one-click JSON backup/import and CSV log export.

---

## Build from Source

Requires **Node.js** and **Rust** (Tauri v2 prerequisites):

```bash
npm install
npm run tauri dev    # Run in development mode
npm run tauri build  # Build & save the setup .exe to the project root
```
