# Task Tracker Widget — Comprehensive Technical Documentation

---

## 1. Executive Summary & Overview

**Task Tracker Widget** (internally known as the **Priority Map**) is a specialized, lightweight, desktop-native productivity widget engineered for high-agency personal task management, deep focus, and strategic goal tracking. 

Built with **Next.js 16 (React 19)**, **Tailwind CSS v4**, and **Tauri v2 (Rust)**, the application combines the modern aesthetics of web interfaces with the low-overhead performance, system tray persistence, autostart integration, and frameless desktop presence of a native Windows desktop widget.

### Core Objectives & Design Philosophy
1. **Layered Priority Mapping**: Tasks are categorized into custom priority tiers (e.g., *High Priority*, *Dream / Growth*, *Exploration*). Each layer maintains an explicit **Active Goal** that commands single-focus attention.
2. **Dual-Mode Ergonomics**:
   - **Compact View**: Sits cleanly on the desktop (defaulting to the top-right corner) as an ambient widget showing only the active focus goal for each layer.
   - **Expanded Kanban View**: Unfolds with a single click or keyboard shortcut into an expansive multi-column priority board for strategic planning, card reorganization, and layer management.
3. **Habit & Daily Task Auditing**: Daily completion tracking is decoupled from overall project completion. Daily check-ins feature a 3D bouncy flip-card animation and are persisted into an audit-ready **CSV log** that can be exported or synced across sessions.
4. **Deadline Progression Trails**: Deadlines are not static timestamps; they record an immutable historical trail of extensions, original targets, and user-provided rationales displayed as an interactive visual node graph.
5. **Desktop Native Presence**:
   - Runs borderless and transparent without intrusive taskbar presence (`skipTaskbar`).
   - Resides quietly in the **System Tray** with a custom tray menu to toggle visibility or exit.
   - Automatically registers for Windows startup via `tauri-plugin-autostart`.
   - Adapts to user-driven resizing with internal card scrolling and window scrolling.

---

## 2. System Architecture & Technology Stack

```
+--------------------------------------------------------------------------------+
|                             Windows Desktop Host                               |
|                                                                                |
|  +---------------------------+             +--------------------------------+  |
|  |       System Tray         |             |       Windows Startup          |  |
|  |  (TrayIcon, Context Menu) |             |  (Registry / Launch Agent)     |  |
|  +-------------+-------------+             +---------------+----------------+  |
|                |                                           |                   |
|  +-------------v-------------------------------------------v----------------+  |
|  |                    Tauri v2 Native Rust Core (src-tauri)                 |  |
|  |  - tauri::Builder & Manager APIs        - tauri-plugin-autostart        |  |
|  |  - Custom Frameless Window Controller   - tauri-plugin-log              |  |
|  |  - Window Positioning & Taskbar Bypass  - TrayIconBuilder & MenuBuilder  |  |
|  +------------------------------------+-------------------------------------+  |
|                                       | IPC / Native Bridge                    |
|  +------------------------------------v-------------------------------------+  |
|  |                      WebView2 Frontend Environment                       |  |
|  |  +--------------------------------------------------------------------+  |  |
|  |  |                     Next.js 16 (React 19 / App Router)             |  |  |
|  |  |  - State Orchestrator: app/page.tsx                                |  |  |
|  |  |  - Presentation: CompactView, ExpandedView, GoalCard, Headers      |  |  |
|  |  |  - Modals: AddCard, EditCard, ExtendDeadline, Layer, MasterSettings|  |  |
|  |  |  - Storage & Utilities: storage.ts, dailyLog.ts, theme.ts          |  |  |
|  |  +--------------------------------------------------------------------+  |  |
|  |  |                     Styling & Rendering Engine                     |  |  |
|  |  |  - Tailwind CSS v4, CSS 3D Transforms, Custom Sleek Scrollbars     |  |  |
|  |  |  - Acrylic Backdrop Blur, Specular Bezel Rim, Hex-to-RGBA Themes   |  |  |
|  |  +--------------------------------------------------------------------+  |  |
|  |  |                     Persistent Browser Storage                      |  |  |
|  |  |  - localStorage (Hierarchy JSON, Master Dimensions, CSV Daily Log) |  |  |
|  |  +--------------------------------------------------------------------+  |  |
|  +--------------------------------------------------------------------------+  |
+--------------------------------------------------------------------------------+
```

### Technology Highlights
- **Frontend**: Next.js 16.3.8, React 19, TypeScript 5.
- **Styling**: Tailwind CSS v4, custom utility classes for acrylic glassmorphism, 3D card flips, and custom scrollbars.
- **Native Shell**: Tauri 2.12.1 with plugins & capabilities:
  - `tauri-plugin-single-instance` (version 2): Enforces strict single-instance lifecycle; subsequent launches focus the active window and terminate without creating duplicate tray icons.
  - `tauri-plugin-autostart` (version 2): Manages Windows startup registry / launch agent.
  - `tauri-plugin-log` (version 2): Structured logging in debug builds.
  - `tray-icon` (Tauri feature enabled): System tray resident icon and menu.
  - Window immunity: `"minimizable": false` and `on_window_event` listener ensuring immunity against "Show Desktop" (Win+D) and laptop trackpad gestures.
- **Data Persistence**:
  - `task_manager_priority_map_data_v1`: JSON string of all layers, cards, active targets, and deadline history.
  - `task_manager_master_config_v1`: JSON string of theme presets, custom glass parameters, card dimensions, and completed stamp variables.
  - `task_manager_daily_log_csv_v1`: Structured CSV string logging daily completions with date stamps.
  - `task_manager_daily_subtasks_v1`: JSON string storing `{ [date]: { [layerId]: DailySubtask[] } }` maintaining daily checklist history and refreshing automatically each calendar day.
- **Micro-Interactions & Physics**:
  - Zero-dependency HTML5 Canvas Confetti Engine (`lib/confetti.ts`) spawning 45+ physics-modeled particles from mouse coordinates upon completing tasks.
  - Checkbox-to-green-arrow spring bounce animation (`animate-spring-pop`) with SVG arrow conversion.

---

## 3. High-Level Workflow

### 3.1 Lifecycle & User Journey Flowchart

```mermaid
flowchart TD
    Start([System Startup / Launch]) --> InitTauri[Tauri Rust Core Initializes]
    InitTauri --> SysTray[Register System Tray Icon & Menu]
    InitTauri --> SkipTaskbar[Set skipTaskbar = true]
    InitTauri --> Autostart[Verify & Enable Windows Startup]
    InitTauri --> LoadWindow[Create Frameless Transparent Window]
    
    LoadWindow --> MountApp[Mount Next.js Frontend app/page.tsx]
    MountApp --> LoadStorage[Load LocalStorage JSON & Master Config]
    MountApp --> SyncCSV[Sync Daily Log CSV for Current Date]
    MountApp --> PosWin[Position Window Top-Right of Desktop]

    PosWin --> CompactMode{Current View Mode?}

    CompactMode -- "Compact (Default)" --> RenderCompact[Render CompactView]
    RenderCompact --> ShowActiveCards[Display Only Active Focus Goal per Layer]
    ShowActiveCards --> DailyInteraction[User Marks Daily Goal as Completed]
    DailyInteraction --> Flip3D[Trigger 3D Bouncy Flip Animation]
    Flip3D --> AppendCSV[Log Timestamp in Daily Log CSV]

    CompactMode -- "Expanded" --> RenderExpanded[Render ExpandedView]
    RenderExpanded --> MultiKanban[Display Horizontal Multi-Layer Kanban]
    MultiKanban --> DragCards[Drag & Drop Cards across Layers]
    MultiKanban --> DragLayers[Drag & Drop to Reorder Layers]

    RenderCompact -. Click Expand / Shortcut .-> RenderExpanded
    RenderExpanded -. Click Compress / Shortcut .-> RenderCompact

    subgraph Window Controls
        ClickMinimize[User Clicks Minimize / Close] --> HideToTray[Window Hides to System Tray]
        ClickTray[User Clicks Tray Icon] --> ToggleWin[Toggle Window Show / Focus]
        TrayQuit[User Selects Quit from Tray Menu] --> ExitApp[Terminate Application]
    end
```

### 3.2 Key Operational Workflows

#### A. Startup and Ambient Positioning
1. When launched manually or via Windows startup, `tauri::Builder` initializes.
2. The window is marked with `skipTaskbar: true` and `transparent: true`.
3. The frontend invokes `positionTopRight()` from `tauriBridge.ts`, which queries the monitor's screen dimensions and moves the window to the upper right corner (leaving a standard 28px margin from the top edge).
4. `syncDailyLogOnStartup()` checks if all active cards have an entry in the daily CSV log for today's calendar date (`YYYY-MM-DD`). If any card is missing, an entry is created with `completed: false`.

#### B. Daily Task Execution (Compact View)
1. The user observes their active goals in the ambient widget.
2. Checking the box beside an active goal triggers `handleToggleCompletedToday()`.
3. The card immediately plays a CSS 3D bouncy flip animation, revealing the centered green celebration backface: *"Well Done!! Daily Task Completed ✓"*.
4. The daily completion state is recorded in `task_manager_daily_log_csv_v1` with an ISO-8601 timestamp (`completed_at`).

#### C. Strategic Planning (Expanded Kanban View)
1. Toggling the view mode expands the window (via `resizeForViewMode()`) to the configured `expandedWidth` and `expandedHeight`.
2. All priority layers are rendered in full with horizontal card lanes.
3. Users can:
   - Reorder layers via drag handle grips on the layer headers.
   - Drag and drop cards between layers or reorder them within a layer.
   - Set any card as the active focus goal using the `"★ Active / ☆ Focus"` button.
   - Complete an entire project card, which moves the card to the end of the list and applies the configured graphical stamp.

#### D. Deadline Management & History Trails
1. When creating a card, a deadline can be specified.
2. If a deadline needs to be extended, the user opens the **Extend Deadline Modal**.
3. A mandatory or optional extension rationale is entered along with the new target date.
4. The card's `deadline_history` array is appended. The UI visualizes each historical deadline as a node along a horizontal trail, pulsing on the newest target. Hovering over any point displays a rich tooltip detailing when it was scheduled and why it was modified.

---

## 4. Data Architecture & Data Flow

### 4.1 Data Models (`types/priorityMap.ts`)

#### `DeadlineHistoryEntry`
```typescript
export interface DeadlineHistoryEntry {
  deadline: string;   // ISO date string format: YYYY-MM-DD
  reason?: string;    // User rationale for extension (e.g., "Dependency delayed")
  created_on: string; // ISO-8601 creation timestamp
}
```

#### `Card`
```typescript
export interface Card {
  id: string;
  title: string;
  description: string;
  time_commitment?: string; // e.g., "3-4 hrs", "30-60 min/day", "1 hr/week"
  completed: boolean;       // Overall project completion status
  deadline_history: DeadlineHistoryEntry[];
}
```

#### `Layer`
```typescript
export interface Layer {
  id: string;
  title: string;
  color: string;            // Hex color code, e.g. "#ef4444"
  active_id: string | null; // ID of the currently active card
  cards: Card[];
}
```

#### `PriorityMapData`
```typescript
export interface PriorityMapData {
  layers: Layer[];
}
```

#### `DailyLogEntry` (`lib/dailyLog.ts`)
```typescript
export interface DailyLogEntry {
  date: string;         // YYYY-MM-DD
  card_id: string;
  card_title: string;
  layer_id: string;
  layer_title: string;
  completed: boolean;
  completed_at: string; // ISO-8601 timestamp or empty
}
```

### 4.2 End-to-End Data Flow Diagram

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as React UI (Page/Components)
    participant Bridge as lib/tauriBridge.ts
    participant Rust as Tauri Core (lib.rs)
    participant Storage as lib/storage.ts
    participant Daily as lib/dailyLog.ts
    participant LocalStorage as Browser localStorage

    User->>UI: Interacts with Card / Layer / Settings
    alt Daily Task Completion
        UI->>Daily: setCardDailyCompletion(cardId, ...)
        Daily->>LocalStorage: Update task_manager_daily_log_csv_v1
        Daily-->>UI: Return updated completedCardIdsForToday
        UI->>UI: Trigger 3D Card Flip Animation
    else Update Priority Hierarchy
        UI->>Storage: savePriorityMapData(data)
        Storage->>LocalStorage: Update task_manager_priority_map_data_v1
        UI->>UI: Re-render updated state
    else Window Action (Minimize / Close)
        UI->>Bridge: minimizeWindow() / closeWindow()
        Bridge->>Rust: window.hide()
        Rust-->>User: Window hides into System Tray
    else View Mode Toggle
        UI->>Bridge: resizeForViewMode(mode, width, height)
        Bridge->>Rust: window.setSize(LogicalSize(w, h))
        Rust-->>UI: Native window resized
    end
```

---

## 5. Component Deep-Dive & Functionality

### 5.1 Root Application Controller (`app/page.tsx`)
- **Role**: Central orchestrator managing primary state hooks: `data` (layers and cards), `masterConfig` (visual parameters), `viewMode` (`compact` | `expanded`), `completedTodayCardIds`, and modal visibility toggles.
- **Key Responsibilities**:
  - Initializes native window positioning (`positionTopRight()`).
  - Enforces taskbar suppression (`setSkipTaskbar(true)`).
  - Triggers autostart registration (`enableAutostart()`).
  - Synchronizes daily logs on startup via `syncDailyLogOnStartup()`.
  - Dispatches drag-and-drop state between layers and cards.
  - Implements keyboard shortcuts and window fallback handlers.
  - Wraps content in a resilient flex container with `overflow-hidden` at the root and `overflow-y-auto` in scroll areas to prevent window distortion during resize.

---

### 5.2 Widget Header (`components/WidgetHeader.tsx`)
- **Role**: Top draggable title bar and quick control center.
- **Key Responsibilities**:
  - Declares `data-tauri-drag-region` on non-interactive areas so users can drag the frameless window freely across monitors.
  - Houses the **Branding Icon** and customizable widget title.
  - Provides quick action buttons:
    - **Add Card**: Opens card creation targeting the top layer.
    - **View Mode Toggle**: Switches between Compact widget and Expanded Kanban.
    - **Pin (Always on Top)**: Toggles window topmost level using Tauri's native `setAlwaysOnTop()`.
    - **Master Settings**: Opens the master customization modal.
    - **Hide / Collapse Title Bar**: In compact view, allows hiding the header entirely for a pure floating-layer look.
    - **Minimize & Close**: Hides the widget to the system tray.

---

### 5.3 Compact View (`components/CompactView.tsx`)
- **Role**: Ambient desktop widget presentation.
- **Key Responsibilities**:
  - Iterates over all layers and finds the active card (`layer.cards.find(c => c.id === layer.active_id)`).
  - If no active card exists, renders a clean dashed placeholder with a shortcut to select from available cards or create a new one.
  - **Layout Resilience & Unified Layer Box**:
    - Each layer box is a single consolidated `<section>` container enforcing `flex-shrink-0 min-h-[142px]` with dynamic expansion up to `max-h-[480px]`.
    - When cards or checklists grow, the layer box scrolls smoothly with an internal custom scrollbar (`overflow-y-auto custom-scrollbar`).
    - The layer header remains stickily pinned (`sticky top-0 bg-inherit z-20`) so the title and add button remain visible while scrolling.
  - **Sleek Accordion Expansion Drawer**:
    - Embedded at the bottom of the active goal card is an arrow button labeled `"DAILY TASKS"` accompanied by a completion badge (`[completed]/[total]`) and a chevron icon (`⌄`).
    - Clicking the arrow toggles a smooth CSS grid accordion drawer (`grid-template-rows: 0fr -> 1fr`, `transition: grid-template-rows, opacity 300ms ease-out`).
    - The drawer slides open smoothly without abrupt layout jumps or scrollbar flashing, naturally expanding the layer box to reveal today's checklist.
    - The chevron arrow smoothly rotates 180° (`rotate-180`).

---

### 5.4 Expanded Kanban View (`components/ExpandedView.tsx`)
- **Role**: Strategic multi-column horizontal priority workspace.
- **Key Responsibilities**:
  - Displays all priority layers as horizontal rows with scrollable card columns.
  - **Layer Reordering**: Layer headers have drag handles (`draggable`, `cursor-grab`) enabling users to reorder layers dynamically via HTML5 drag-and-drop.
  - **Card Organization**:
    - Displays cards in strict priority order: Active focus card first, remaining incomplete cards, and completed cards last.
    - Cards can be dragged across layers or reordered within the same layer.
  - **Layer Options Menu**:
    - Dropdown menu offering: Edit Layer, Move Up, Move Down, Delete Layer.
    - Boundary-aware positioning: Automatically flips upward (`bottom-7`) on the bottom-most layer so it never spills outside the window.
  - **Custom Card Dimensions**: Respects user-configured `cardMinWidth`, `cardMaxWidth`, and `layerMinHeight` from the master settings.

---

### 5.5 Goal Card (`components/GoalCard.tsx`)
- **Role**: Universal task card component with distinct compact and expanded presentations.
- **Compact View (3D Flip Card)**:
  - Uses CSS perspective (`perspective: 1200px`) and `transform-style: preserve-3d`.
  - **Front Face**: Contains the completion checkbox, card title, active badge, time commitment chip, description, options button, and deadline trail.
  - **Back Face**: Bouncy green completion face (`rotateY(180deg)`) displaying *"Well Done!! Daily Task Completed ✓"*.
- **Expanded View**:
  - Elevated card with layer color accent bar (`border-left: 4px solid [layerColor]`).
  - Active toggle button (`"★ Active / ☆ Focus"`).
  - Multi-line descriptions are constrained to `max-h-24 overflow-y-auto custom-scrollbar` to prevent uneven card heights.
- **Project Completed Stamp**:
  - When marked as completed for the overall project, an authentic rubber-stamp graphic (`/completed.png`) is positioned over the card based on master config offsets, rotation, and opacity.
- **Smart Boundary-Aware Dropdown Menu**:
  - Rendered via React Portal (`createPortal(..., document.body)`) to bypass layer clipping.
  - **Upward Flipping**: Compares available space below (`window.innerHeight - rect.bottom`) against menu height. If space is insufficient, it automatically flips upward (`rect.top - menuHeight - 4px`).
  - **Strict Window Clamping**: Enforces horizontal and vertical boundaries (`Math.max(8, ...)` and `Math.min(..., window.innerHeight - menuHeight - 8)`).
  - Constrained by `maxHeight: calc(100vh - 16px)` with internal scrolling to guarantee it never extends outside the window.
  - Keeps active while the mouse hovers over either the card or the menu, closing smoothly with a 350ms buffer timer upon mouse exit.

---

### 5.6 Deadline History Trail (`components/DeadlineTrail.tsx`)
- **Role**: Visual timeline visualization of a card's deadline history.
- **Key Responsibilities**:
  - Sorts all historical deadline entries chronologically.
  - Renders a horizontal connector line with circular milestone nodes.
  - **Milestone Node States**:
    - Past deadlines: Dimmed neutral nodes.
    - Current active deadline: Highlighted with layer color and an animated pulse ring (`deadline-pulse`).
  - **Interactive Hover Tooltips**:
    - Hovering over any point displays a rich tooltip showing creation date, scheduled deadline, and the exact extension reason.
    - Boundary alignment: Aligns left on the first node (`left-0`), right on the latest node (`right-0`), and centered on intermediate nodes to eliminate horizontal window spill.
  - **Action Button**: If no deadlines exist, displays an `"+ Add Deadline"` button; if deadlines exist, displays an `"+ Extend"` button triggering the extension modal.

---

### 5.7 Daily Subtasks Section (`components/DailySubtasksCard.tsx`)
- **Role**: Seamless integrated checklist rendered directly within the respective layer box in Compact View.
- **Key Responsibilities**:
  - Displays daily subtasks for the selected layer on the current calendar date (`YYYY-MM-DD`).
  - **Dynamic Simple Stack Sorting**:
    - Uncompleted tasks stay at the top in their existing order.
    - Completed tasks sit below the uncompleted section, with the **most recently completed task at the top** of the completed section (directly beneath the last uncompleted task).
    - Older completed tasks sit below in reverse chronological completion order.
    - **No-Move Rule for Last Uncompleted Task**: If the user completes the last uncompleted task in the list, it is already situated at the boundary between uncompleted and completed tasks, so it stays right where it is without any glide or position jump.
  - **Dynamic Checkbox to Green Tick Mark Conversion**:
    - Uncompleted State: Minimalist rounded-square checkbox (`border-zinc-600 bg-zinc-900/80 hover:border-emerald-400`).
    - Completed State: Converts into a vibrant emerald-500 rounded badge with a crisp white tick mark (`✓`), executing the `.animate-spring-pop` spring bounce animation.
  - **Celebratory Confetti Burst**:
    - Checking any subtask triggers `fireConfetti(e.clientX, e.clientY)` from `lib/confetti.ts`, launching an explosive burst of 45+ physics particles originating directly from the clicked checkbox coordinates.
  - **Clean Typography (No Strikethrough)**:
    - Completed tasks maintain clean, unobstructed text without any crossing line-through, subtly softening text color to `text-zinc-400`.
  - **Post-Confetti Glide-Down Animation**:
    - If a task is not the last uncompleted task, it stays in place for 1000ms while confetti particles fly.
    - Once confetti finishes (~1000ms), it smoothly glides down (`.animate-glide-down`) to the top of the completed section right beneath the uncompleted tasks.
  - **Inline Task Creation**:
    - Minimalist text input (`+ Add`) allows typing subtasks and pressing Enter for rapid task logging.
  - **Progress Visualizer & Rollover**:
    - Shows `[completed]/[total] done` alongside a smooth 2px accent progress bar matching the layer color.
    - If yesterday had uncompleted tasks, provides a one-click shortcut (`+ Copy yesterday's unfinished tasks`) to roll over work.
  - **Deletion**:
    - Subtle trash icon appears on row hover for fast, clean subtask removal.

---

### 5.8 Modal Dialogs

#### 1. Add Card Modal (`components/AddCardModal.tsx`)
- Allows selecting the target priority layer via a dropdown selector.
- Inputs for Title, Description, Time Commitment (with quick presets like `30 min`, `1 hr`, `2-3 hrs`), and an optional initial deadline date.

#### 2. Edit Card Modal (`components/EditCardModal.tsx`)
- Supports in-place editing of title, description, time commitment, and moving the card to a different layer.
- Provides a danger zone button to permanently delete the card.

#### 3. Extend Deadline Modal (`components/ExtendDeadlineModal.tsx`)
- Displays the current deadline and an interactive date picker for the new target date.
- Provides a text area for recording the extension reason (e.g., *"Scope increased after user feedback"*).
- Appends the new entry to `card.deadline_history`.

#### 4. Layer Modal (`components/LayerModal.tsx`)
- Used for creating new priority tiers or modifying existing layers.
- Inputs for Layer Title and an interactive color palette selector with presets (Rose, Amber, Emerald, Blue, Indigo, Purple, Pink, Cyan).

#### 5. Master Settings Modal (`components/MasterSettingsModal.tsx`)
The comprehensive administrative control center, split into 4 tabs:
- **Tab 1: Themes & Glass Styling**:
  - Choose between presets: **Pure Floating Layers**, **Frosted Glasspane**, and **Deep Opaque Stealth**.
  - Real-time customizers for Window Background Color, Opacity (0–100%), Blur (0–40px), Border Color, Border Width (0–3px), Border Opacity, and Glass Bezel Rim toggle.
  - Real-time live preview widget matching the user's exact current configuration.
- **Tab 2: Completed Stamp Graphic**:
  - Customizable stamp graphic URL, width, height, top offset, right offset, rotation angle (-45° to +45°), and opacity.
- **Tab 3: Master Dimensions**:
  - Configure Compact Width/Height, Expanded Width/Height, Card Min/Max Widths, and Layer Min Heights.
- **Tab 4: JSON Data & Daily Log CSV**:
  - Real-time editable JSON textarea to export or import complete priority hierarchy backups with format validation.
  - **Daily Log CSV Table & Download**: Live table view of the daily audit log with a `"Download CSV Log"` button.
  - Factory reset action to restore initial mock data.

---

## 6. Helper Modules & Native Tauri Bridge

### 6.1 Native Tauri Bridge (`lib/tauriBridge.ts`)
Provides seamless, safe access to Tauri APIs with automatic graceful fallbacks when executed inside standard browser environments:
- `isTauriEnvironment()`: Checks for the existence of `__TAURI_INTERNALS__` or `__TAURI__`.
- `positionTopRight()`: Queries the active monitor via `currentMonitor()`, calculates monitor width taking into account OS scale factors, and positions the widget at the top-right corner.
- `resizeForViewMode(mode, customWidth?, customHeight?)`: Calls `getCurrentWindow().setSize(LogicalSize(w, h))` to animate between compact and expanded sizes.
- `setAlwaysOnTop(enabled)`: Calls `getCurrentWindow().setAlwaysOnTop(enabled)`.
- `setSkipTaskbar(skip)`: Ensures the widget does not appear in the Windows taskbar.
- `setMinimizable(minimizable)`: Sets runtime window minimizability (defaults to `false` on startup).
- `enableAutostart()` / `disableAutostart()` / `isAutostartActive()`: Interacts with `@tauri-apps/plugin-autostart`.
- `minimizeWindow()` / `closeWindow()`: Invokes `getCurrentWindow().hide()` so closing or minimizing the window sends the widget to the system tray rather than killing the process.

### 6.2 Native Rust Backend (`src-tauri/src/lib.rs`)
- **Single Instance Control (`tauri-plugin-single-instance`)**:
  - Registered as the very first plugin in the `tauri::Builder` chain.
  - When the user launches the application while an instance is already active (e.g., clicking the desktop icon again), the secondary process passes focus to the primary window via `window.show(); window.unminimize(); window.set_focus()` and exits immediately.
  - Guarantees only one active process and a single icon in the Windows system tray.
- **Gesture & "Show Desktop" Immunity**:
  - Window creation enforces `"minimizable": false`, stripping `WS_MINIMIZEBOX` from the window style so Windows Shell does not target the widget during "Minimize All" (Win+M).
  - An `on_window_event` listener intercepts `WindowEvent::Minimized(true)`. If the OS attempts to minimize the widget (e.g., via 3-finger touchpad swipe down or Win+D), it immediately invokes `window.unminimize()` and `window.show()`, leaving the widget active and unaffected on the desktop.
- **Autostart & Taskbar Suppression**:
  - Registers `tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, Some(vec!["--autostart"]))`.
  - Sets `window.set_skip_taskbar(true)` on window creation.
- **System Tray Management**:
  - Builds the **System Tray** using `TrayIconBuilder`:
    - Icon: App default window icon (`app.default_window_icon()`).
    - Tooltip: `"Task Tracker"`.
    - Menu items: `"Show / Hide Widget"` and `"Quit"`.
    - Left Click Handler: Toggles window visibility (`window.is_visible() ? window.hide() : window.show() + window.set_focus()`).
    - Menu Event Handler: Executes show/hide toggle or clean termination (`app.exit(0)`).

### 6.3 Daily Task Logging (`lib/dailyLog.ts`)
- Implements RFC 4180-compliant CSV parsing and generation (`parseCsvLine`, `escapeCsvValue`, `formatDailyLogCsv`).
- Standard CSV Header: `date,card_id,card_title,layer_id,layer_title,completed,completed_at`.
- `syncDailyLogOnStartup()`: Automatically populates entries for active cards on application launch.
- `setCardDailyCompletion()`: Modifies today's completion status and writes back to `localStorage`.

### 6.4 Theme & Window Style Resolver (`lib/theme.ts`)
- Manages preset metadata for `floating`, `glass`, and `opaque`.
- Converts Hex color strings to RGBA (`hexToRgba(hex, alpha)`).
- `resolveWindowShellStyle()`:
  - Generates inline CSS for `background`, `backdropFilter`, `WebkitBackdropFilter`, `border`, and `boxShadow`.
  - **Window Border Policy**: Outer window shell enforces straight edges (`borderRadius: "0px"`, `clipPath: "none"`) to eliminate WebView2 corner clipping and blur bleed. Rounded corners (`rounded-2xl`) are strictly applied to inner layer boxes and cards.

### 6.5 Daily Subtask Storage Manager (`lib/dailySubtasks.ts`)
- **JSON Storage Schema**:
  - Saved under `localStorage` key `task_manager_daily_subtasks_v1`.
  - Hierarchical structure:
    ```typescript
    interface DailySubtasksData {
      [date: string]: {            // e.g. "2026-10-08"
        [layerId: string]: Array<{ // e.g. "layer-focus"
          id: string;
          text: string;
          completed: boolean;
          createdAt: string;
          completedAt?: string;
        }>;
      };
    }
    ```
- **Lifecycle & Daily Refresh**:
  - `getDailySubtasks(data, date, layerId)` queries the current date key (`YYYY-MM-DD`).
  - When the date rolls over to a new calendar day, querying today's date returns `[]` by default, giving the user a clean, fresh slate for the new day while automatically preserving the historical JSON log of all previous days.
- **Operations**:
  - `addDailySubtask`: Appends a new subtask to today's layer array and commits to storage.
  - `toggleDailySubtask`: Toggles `completed` boolean, records `completedAt` timestamp, and persists.
  - `deleteDailySubtask`: Removes the specified subtask ID from storage.
  - `rolloverYesterdaySubtasks`: Inspects yesterday's date key (`getYesterdayDateKey`) and copies unfinished tasks into today's list without duplicating existing items.

### 6.6 Particle Confetti Physics Engine (`lib/confetti.ts`)
- **Zero-Dependency Architecture**:
  - Implemented entirely in native HTML5 Canvas without relying on third-party npm packages.
  - Generates a transient full-viewport canvas (`pointer-events: none; z-index: 999999`) and cleans up the DOM automatically after particles finish decaying (~1.2s).
- **Physics Modeling**:
  - Originates from exact click coordinates `(e.clientX, e.clientY)`.
  - Spawns 45+ particles with random velocity vectors (`vx`, `vy`) and an upward explosion bias.
  - Simulates gravity (`vy += 0.24`), atmospheric drag (`vx *= 0.95`), and 3D rotational tumble (`rotation += rotSpeed`).
  - Supports dual geometric particle shapes (rectangles and circles) rendered in curated vibrant emerald, mint, amber, cyan, violet, and rose hues.
  - High-DPI screen scaling using `window.devicePixelRatio`.

---

## 7. Build, Run & Deployment Guide

### 7.1 Prerequisites
- **Node.js**: v18.0.0 or higher.
- **Rust & Cargo**: Latest stable Rust toolchain (`rustup default stable`).
- **Windows Build Tools**: Visual Studio 2019/2022 Build Tools with C++ workload (required for Windows WebView2 linking).

### 7.2 Development Mode
Run the development environment with hot-reloading for both Next.js and Tauri:
```bash
# In the project root:
npx tauri dev
```
*Note: Tauri dev automatically spins up the Next.js dev server on port `9025` as defined in `src-tauri/tauri.conf.json`.*

### 7.3 Building Production Packages
To create an optimized, standalone Windows executable installer:
```bash
# 1. Build Next.js static production export
npm run build

# 2. Compile Tauri Windows binary & installer (.exe / .msi)
npx tauri build
```
The compiled release executable and installer will be generated in `src-tauri/target/release/bundle/`.

---

## 8. Maintenance, Troubleshooting & FAQ

### Q: Why doesn't clicking the desktop icon open multiple icons in the system tray?
**A**: The application utilizes `tauri-plugin-single-instance`. Only a single instance is permitted. When a user clicks the desktop shortcut while the widget is already running, the secondary instance automatically signals the existing instance to unminimize, restore visibility, and gain focus, then cleanly terminates itself.

### Q: Why does the tracker remain visible when using laptop touchpad gestures to minimize all windows?
**A**: When a laptop trackpad gesture (e.g. 3-finger swipe down) or Windows shortcut (Win+D / Win+M) triggers "Show Desktop" or "Minimize All", standard applications minimize to the taskbar. Task Tracker is configured with `"minimizable": false` and an automated `on_window_event` listener that immediately unminimizes and restores the window. This ensures it functions like a true desktop widget that remains anchored on your desktop workspace.

### Q: Why doesn't the widget appear in the Windows taskbar?
**A**: This is intentional desktop widget behavior. The application is configured with `"skipTaskbar": true` in `tauri.conf.json` and `src-tauri/src/lib.rs`. It resides in your Windows **System Tray** (near the clock). You can click the tray icon to show/hide the widget at any time.

### Q: How do I completely close the application?
**A**: Clicking the `"×"` button on the widget header hides the window to the system tray so you never lose your active workspace. To exit the application completely, right-click the Task Tracker icon in the system tray and select **Quit**.

### Q: What prevents blur leaking or black boxes on Windows?
**A**: Windows WebView2 transparent windows can suffer from edge artifacts when CSS `borderRadius` or `clip-path` is applied to the outermost window container. The window shell uses straight rectangular boundaries (`borderRadius: 0`), while the inner priority layer boxes and cards use Tailwind's `rounded-2xl`.

### Q: What happens when the window height is resized very small?
**A**: Layer boxes enforce a minimum height (`min-h-[142px]`) so they never squash. The window's scroll container activates automatically with a custom scrollbar (`overflow-y-auto custom-scrollbar`), and tooltips flip upward when near the screen bottom to remain 100% visible inside the window.

---

## 9. Focus Circular Timer & Robust Time Commitment System

### 9.1 Hubstaff-Style Circular Focus Timer (`components/CircularTimer.tsx`)
In the Compact View, the legacy daily completion checkbox is replaced by a desktop-grade circular timer component designed for high-focus task tracking. The timer tracks daily active focus time toward the card's target quota, continuing into overtime without interruption.

```
                    CIRCULAR TIMER — 7 VISUAL STATES
 ─────────────────────────────────────────────────────────────────────────────
 1. Not Started          2. Running               3. Running + Hover
    Layer-color ring        Light-green arc          Light-green arc
    White ▶ in center       "1:30 / 3:00" in center  White ⏸ in center
                            (Minute pulse)
 ─────────────────────────────────────────────────────────────────────────────
 4. Paused               5. Paused + Hover        6. Quota Reached
    Layer-color arc         Layer-color ring         100% light-green ring
    "1:30 / 3:00" + tiny ▶  White ▶ in center        Green text "3:00 / 3:00"
 ─────────────────────────────────────────────────────────────────────────────
 7. Overtime Running
    Full light-green base ring + Darker-green arc starting from 0 (12 o'clock)
    Green text "3:25 / 3:00"
```

#### Timer Geometry & Proportions
- **Fixed Dimensions**: Strictly $56 \times 56\text{ px}$ in every state.
- **Radius**: $R = 23\text{ px}$, Center $= (28, 28)$, Stroke width $= 3.5\text{ px}$.
- **Circumference**: $C = 2 \times \pi \times 23 \approx 144.513\text{ px}$.
- **Light Green (Base Progress)**: `#22c55e` (Emerald-500) with subtle drop-shadow glow.
- **Darker Green (Overtime Arc)**: `#15803d` (Emerald-700) overlaid on top of the 100% light-green ring.
- **Minute Pulse**: CSS `@keyframes timer-minute-pulse` executes a gentle, breath-like scale pulse ($1.05\times$) and glow once every 60 seconds while running.

### 9.2 Robust Time Commitment Architecture (`lib/timeCommitment.ts`, `components/TimeCommitmentInput.tsx`)

#### Periodicity & Schedule Rules (Quotas As Per Time Period)
Quotas are calculated directly as per their defined time period without dividing into daily slices:
- **Daily**: Day cycle runs from `00:00:00` to `23:59:59` and resets at midnight local time (`YYYY-MM-DD`). Target quota = total configured duration (e.g. 3:00 / day).
- **Weekly**: Week cycle begins every **Monday** at 00:00:00 (`week_YYYY-MM-DD`). Target quota = total weekly duration (e.g. 14:00 / week), accumulating throughout the week until next Monday.
- **Monthly**: Month cycle begins on the **1st** of each month (`month_YYYY-MM-01`). Target quota = total monthly duration (e.g. 30:00 / month), accumulating until the 1st of the next month.

#### Layer-Level Variable & Header Presentation
Time commitment is configured as a **Layer-level variable**:
- Configurable when creating or editing a layer in `LayerModal`.
- Displayed toward the right of the layer heading in both **Compact View** and **Expanded View** with a sleek pill badge (`⏱ 3:00 / day`, `⏱ 14:00 / week`, `⏱ 30:00 / month`).
- Compact cards for that layer inherit and utilize the layer's time commitment as their timer quota.

#### Partitioned Frequency Input UI
In `LayerModal`, `AddCardModal`, and `EditCardModal`, time commitment is entered via `TimeCommitmentInput`:
1. **Period Dropdown**: `Daily` (resets 00:00), `Weekly` (resets Monday), or `Monthly` (resets 1st).
2. **Partitioned Frequency Box**:
   - Left partition: Numeric input for **Hours** (`hrs`).
   - Right partition: Numeric input for **Minutes** (`min`, 0–59, step: 5).
3. **Live Target Quota Feedback**: Instantly displays computed period target (e.g. `Target Quota: 14:00 / week` or `Target Quota: 3:30 / day`).
4. **Quick Presets**: Fast-click chips for `30 min/day`, `1 hr/day`, `2 hrs/day`, `3 hrs/day`, `7 hrs/wk`, `14 hrs/wk`, `30 hrs/mo`.

#### Data Schema
```typescript
export type TimeCommitmentPeriod = "daily" | "weekly" | "monthly";

export interface TimeCommitmentConfig {
  period: TimeCommitmentPeriod;
  hours: number;
  minutes: number;
}

export interface Layer {
  id: string;
  title: string;
  color: string;
  time_commitment?: string; // Formatted display string, e.g. "3:00 hrs / day"
  time_commitment_config?: TimeCommitmentConfig; // Layer-level time commitment
  active_id: string | null;
  cards: Card[];
}

export interface Card {
  id: string;
  title: string;
  description: string;
  time_commitment?: string;
  time_commitment_config?: TimeCommitmentConfig;
  completed: boolean;
  deadline_history: DeadlineHistoryEntry[];
}
```

### 9.3 Persistence & Desktop Notifications (`lib/cardTimers.ts`)
- **Storage Key**: `task_manager_card_timers_v1` in `localStorage`, partitioned by period key (`YYYY-MM-DD` for daily, `week_YYYY-MM-DD` for weekly, `month_YYYY-MM-01` for monthly).
- **Single Active Focus Rule**: Starting a timer on one card automatically pauses any other actively running timers across the widget.
- **Continuity across Restarts**: When a timer is running, `lastStartedAt` timestamp is saved. If the user closes and re-opens the widget, the elapsed time accurately calculates the difference without loss.
- **Native Quota Alert**: When a card's elapsed time reaches its period target quota, `sendQuotaReachedNotification()` triggers a native Windows desktop toast notification alerting the user that their goal has been achieved.

### 9.4 Layer-Level Time Commitment & Hover Tooltip Architecture

#### Architectural Principles
1. **Layer Ownership**: Time commitment quotas are strictly configured and owned at the **Priority Layer** level, rather than on individual goal cards. Cards in a layer track their focus timer against their layer's overarching quota.
2. **Configuration Workflow in Expanded Kanban View**:
   - Time commitment is managed exclusively via the **Layer Card 3-Dot Menu** (`⋮`) in the Expanded Kanban View -> **Edit Layer** (`LayerModal.tsx`).
   - `LayerModal` embeds `TimeCommitmentInput` allowing users to configure:
     - **Time Period**: `Daily` (resets 00:00), `Weekly` (resets Monday 00:00), or `Monthly` (resets 1st of month).
     - **Frequency Target**: Partitioned numeric inputs for hours and minutes.
     - **Quick Presets**: Fast-select chips (`30 min/day`, `1 hr/day`, `2 hrs/day`, `3 hrs/day`, `7 hrs/wk`, `14 hrs/wk`, `30 hrs/mo`).
3. **Card-Level Time Selection Removal**:
   - Removed `TimeCommitmentInput` and time commitment form fields from `EditCardModal.tsx` and `AddCardModal.tsx`.
   - The card 3-dot options menu in Compact View (`GoalCard.tsx`) no longer displays card-specific time commitments.
4. **Time Commitment Pill with 2-Second Hover Tooltip & Unit Formatting (`components/TimeCommitmentPill.tsx`)**:
   - Positioned in the layer header in Compact View (and Expanded View) beside the layer title.
   - Dynamically reflects the exact configured period target formatted with human-readable units as `hr` and `min`:
     - Hours only: `${hours} hr / ${period}` (e.g. `⏱ 2 hr / day`, `⏱ 7 hr / week`, `⏱ 10 hr / month`).
     - Minutes only: `${minutes} min / ${period}` (e.g. `⏱ 30 min / day`, `⏱ 45 min / day`).
     - Both hours & minutes: `${hours} hr ${minutes} min / ${period}` (e.g. `⏱ 1 hr 30 min / day`).
   - Features a **2-second hover timer** (`2000ms` delay): when the user hovers over the pill for 2 seconds, a floating tooltip appears with the message: `"Can be edited in layer menu"`.
   - Also sets the native HTML `title="Can be edited in layer menu"` attribute so standard OS/WebView2 default labels display the same guidance.
   - Cleans up and hides immediately on `mouseleave`.
5. **Storage Deserialization & Migration Fix (`lib/storage.ts`)**:
   - Resolved the issue where the commitment pill previously displayed a static fallback of `3:00 / day` for all layers.
   - `lib/storage.ts` now retains and validates `layer.time_commitment` and `layer.time_commitment_config` during `loadPriorityMapData` and `validateAndParseImport`.
   - Seamlessly migrates existing `localStorage` data lacking `time_commitment_config` by seeding initial layer targets (`High Priority` $\to$ `3 hr / day`, `Dream / Growth` $\to$ `7 hr / week`, `Exploration` $\to$ `10 hr / month`).
6. **Tauri v2 Native Window Event Fix (`src-tauri/src/lib.rs`)**:
   - Removed an invalid `tauri::WindowEvent::Minimized` variant match in `src-tauri/src/lib.rs`. In Tauri v2, `WindowEvent` does not have a `Minimized` enum variant; minimization prevention is handled natively via `"minimizable": false` in `tauri.conf.json` and `setMinimizable(false)` in `app/page.tsx`.

### 9.5 Compact View Polishing: Enlarged Timer, Fraction Line UI, Mark (✓) Confetti & Interactive Deadline Trail

#### 1. Enlarged Circular Timer & Fraction Line UI (`components/CircularTimer.tsx`)
- **Dimension Expansion**: Scaled outer diameter from 56x56 px to **68x68 px** (`size = 68`, `strokeWidth = 3.5`, `radius = 29`, `circumference = ~182.21`, `center = 34`), enhancing readability and click target ergonomics.
- **Fraction Line Layout**:
  - Replaced the inline slash format (`0:21 / 2:00`) with a clean, stacked fraction display:
    ```
      0:21
     ------
      2:00
    ```
  - **Top Value**: Bold mono elapsed time (`text-[12px] font-mono font-bold tracking-tight`).
  - **Fraction Divider**: Sleek horizontal pill divider (`w-7 h-[1px] my-0.5 rounded-full`) rendered in subtle zinc or vibrant emerald when quota is reached.
  - **Bottom Value**: Semibold mono target quota (`text-[10px] font-mono font-semibold tracking-tight text-zinc-400`).
  - **Icons**: Enlarged center play and pause SVG glyphs to `w-6 h-6`.

#### 2. Clean Native Tooltip on Time Commitment Pill (`components/TimeCommitmentPill.tsx`)
- **Eliminated Synthetic Duplicate Tooltip**: Removed the custom floating `<div>` popup and timeout state that caused a double tooltip overlay when hovering over the pill in compact view.
- **Preserved Clean Native Tooltip**: Maintained the standard HTML `title="Can be edited in layer menu"` attribute for lightweight, native OS/browser display.

#### 3. Date Input Calendar Icon Visibility & Sizing (`components/ExtendDeadlineModal.tsx`, `app/globals.css`)
- **Calendar Icon Dark Theme Visibility**: Added `style={{ colorScheme: "dark" }}` to `<input type="date">` elements and added a global CSS rule:
  ```css
  input[type="date"]::-webkit-calendar-picker-indicator {
    cursor: pointer;
    filter: invert(1);
    opacity: 0.85;
    transition: opacity 0.15s ease;
  }
  ```
  This ensures Chromium/WebKit renders the calendar picker glyph brightly in crisp white against dark `bg-zinc-950` backgrounds.
- **Width Correction**: Replaced full-width styling with a well-proportioned `w-52` (`208px`) width for natural form balance.

#### 4. 'Mark (✓)' Complete Button with Festive Confetti (`components/DeadlineTrail.tsx`, `components/GoalCard.tsx`)
- **Dedicated Completion Button**: Added a `'Mark (✓)'` button in the action row of both compact and expanded card views:
  - **Styling**: Styled in simple, understated gray identical to the extension pill (`text-[10px] text-zinc-400 bg-zinc-800/60 hover:bg-zinc-700/60 px-1.5 py-0.5 rounded border border-zinc-700/40`).
  - **Dynamic State**: Switches to `'Marked (✓)'` in subtle emerald text once completed.
  - **Confetti Trigger**: Integrates `@/lib/confetti` (`fireConfetti(e.clientX, e.clientY)`), launching a celebratory canvas particle explosion directly from the click origin before toggling completion.

#### 5. Interactive Compact Deadline Trail Expander (`components/DeadlineTrail.tsx`)
- **Component Preservation Confirmed**: The visual deadline trail component (`DeadlineTrail.tsx`) with node points, connecting progress bars, active pulse rings, and hover tooltips is 100% intact.
- **Converted '1 ext' Pill to Interactive Toggle**: Converted the previously static `<span>` pill in compact view into an interactive button (`{trail.length - 1} ext ▼ / ▲`) sharing the same gray badge aesthetics.
- **Card Expansion**: Clicking the button toggles `showFullTrail`. When active, the project card smoothly expands to reveal the full interactive visual node graph and historical extension reasons underneath the compact card.

### 9.6 Polishing: Isolated Trail Tooltips, Accordion Expansion, Always-on-Bottom Window & Persistent Tasks

#### 1. Isolated Deadline Trail Tooltips (`components/DeadlineTrail.tsx`, `app/globals.css`)
- **Bug Fix**: Resolved the issue where hovering over the project card caused all deadline node tooltips to appear simultaneously and stack on top of each other.
- **Root Cause**: The ancestor card element had the CSS class `.group`, which triggered the broad CSS selector `.group:hover .tooltip-bubble` on all child tooltips inside the card.
- **Resolution**:
  - Managed tooltip visibility with explicit React state `hoveredIdx: number | null`.
  - Added `onMouseEnter={() => setHoveredIdx(idx)}` and `onMouseLeave={() => setHoveredIdx(null)}` to each node.
  - Rendered tooltips conditionally only when `hoveredIdx === idx`, ensuring exactly one tooltip is shown exclusively when hovering over its specific trail node point.
  - Removed the overly broad `.group:hover .tooltip-bubble` CSS rule from `app/globals.css`.

#### 2. Fixed Project Card Elements & CSS Accordion Trail (`components/DeadlineTrail.tsx`, `components/GoalCard.tsx`)
- **Stationary Top Elements**: Changed the card container to `items-start` with the 68px circular timer anchored at `self-start pt-0.5`. The timer, title, description, and primary deadline badge row remain completely fixed and never shift vertically.
- **CSS Accordion Drawer with Divider**:
  - Implemented a smooth CSS accordion grid transition (`grid-rows-[0fr] opacity-0` $\leftrightarrow$ `grid-rows-[1fr] opacity-100`) spanning full width underneath the card.
  - Opens with a subtle divider line (`border-t border-zinc-800/80 mt-2.5 pt-2`) revealing the node graph cleanly without displacing card content.

#### 3. Desktop Widget "Always at Back" Mode (`src-tauri/tauri.conf.json`, `src-tauri/src/lib.rs`, `lib/tauriBridge.ts`, `app/page.tsx`)
- **Requirement**: The widget must remain at the back of the desktop layer and never pop up in front of active windows (browsers, IDEs, file managers).
- **Native Implementation**:
  - Enabled `"alwaysOnBottom": true` in `tauri.conf.json`.
  - Added `window.set_always_on_bottom(true)` in `src-tauri/src/lib.rs` on setup and removed focus-stealing calls from the system tray and single-instance events.
  - Implemented `setAlwaysOnBottom(enabled)` in `lib/tauriBridge.ts`.
  - Called `setAlwaysOnBottom(true)` on widget startup in `app/page.tsx`.

#### 4. Persistent Tasks Checklist (`lib/dailySubtasks.ts`, `components/CompactView.tsx`, `components/DailySubtasksCard.tsx`)
- **Label Change**: Renamed all instances of "Daily Tasks" to **"Tasks"** across the Compact View toggle button and checklist headers.
- **Persistent Storage**:
  - Tasks are no longer reset or cleared on a daily schedule. Checklist items persist indefinitely across days per priority layer.
  - Automatically migrates any legacy date-keyed task maps into the persistent per-layer storage (`task_manager_daily_subtasks_v1`).
- **Creation & Deletion Date Tracking**:
  - Records `createdAt: ISOString` when a task is created.
  - Records `completedAt: ISOString` when a task is completed.
  - Records `deletedAt: ISOString` in `task_manager_deleted_subtasks_v1` audit log upon task deletion.
- **Date Metadata Display**:
  - For incomplete tasks: displays `created on: <date>` (e.g., `created on: Oct 8`) in small mono text (`text-[9px] text-zinc-400 font-mono`) beneath the task name.
  - For completed tasks: displays `completed on: <date>` (e.g., `completed on: Oct 8`) in small mono text.
  - Cleaned up obsolete `hasYesterdayUnfinished` and date rollover props in `components/CompactView.tsx`, fixing the runtime `ReferenceError`.

#### 5. Downward Deadline Trail Tooltip & Clipping Fix (`components/DeadlineTrail.tsx`)
- **Downward Tooltip Placement**:
  - Repositioned the deadline node tooltip from `bottom-7` (which previously popped above the node and got clipped by the card's top elements) to `top-full mt-1.5`, positioning it directly beneath the trail point and date label.
  - Added an upward caret indicator (`-top-1 w-2 h-2 rotate-45`) directed precisely at the corresponding node circle.
- **Overflow Visibility Prevention**:
  - In the CSS accordion drawer, set `className={showFullTrail ? "overflow-visible min-h-0" : "overflow-hidden min-h-0"}` for both compact and expanded card views.
  - Ensured that when the trail drawer is open, tooltips can extend naturally downward without being clipped by parent drawer boundaries, while maintaining a clean `overflow-hidden` collapse when closed.
- **Node Hover Elevation**:
  - Elevated the hovered node wrapper to `z-40` (with tooltip at `z-50`) to ensure the tooltip renders cleanly above adjacent trail nodes, lines, and labels.

### 9.7 Full-Width Project Card Trail & Scrollable Clutter Fallback (`components/DeadlineTrail.tsx`, `components/GoalCard.tsx`)

#### 1. Full-Width Project Card Trail Expansion
- **Architectural Separation (`renderSummaryOnly` vs `renderTrailOnly`)**:
  - Previously, `<DeadlineTrail />` rendered both the compact deadline status row and the visual trail accordion drawer inside the right-hand text column next to the 68px CircularTimer, restricting the trail width to only ~220px.
  - Refactored `GoalCard.tsx` and `DeadlineTrail.tsx` with controlled `showFullTrail` / `onToggleFullTrail` state and two distinct rendering modes:
    1. **Summary Row Mode (`renderSummaryOnly={true}`)**: Renders neatly inside the right text column next to the timer: `Deadline: Oct 18  10d left  Mark (✓)  2 ext ▲`.
    2. **Trail Drawer Mode (`renderTrailOnly={true}`)**: Renders directly below the top horizontal flex container, spanning the **complete width of the project card** (`w-full`) underneath both the CircularTimer and the text column.
  - The top divider line (`border-t border-zinc-800/80`) and the connecting progress lines now stretch edge-to-edge across the entire card (~380px), giving deadline points generous breathing room.

#### 2. Horizontal Scroll Fallback for Cluttered Trails (>4 Points)
- **Automatic Density Detection**: Detects when extensions exceed 4 points (`isCluttered = trail.length > 4`).
- **Smooth Horizontal Scrolling**:
  - For $\le 4$ points: The trail lines use `flex-1` to expand evenly across the full card width with zero scrolling needed (`overflow-visible`).
  - For $> 4$ points: The container activates horizontal scrolling (`overflow-x-auto overflow-y-visible custom-scrollbar px-2 pb-1.5`) with `min-w-max`, giving each segment a fixed comfortable width (`w-20 sm:w-24 flex-shrink-0`) so date labels and nodes never crowd or squash.
- **Auto-Scroll to Current Target**: When expanding a cluttered trail, `trailScrollRef` automatically scrolls smoothly to the far right (`scrollLeft = scrollWidth`) so the user immediately views the latest target deadline while remaining free to scroll left to inspect previous extension milestones.

#### 3. Zero-Clipping Portaled Tooltips (`createPortal`)
- **Fixed Portaled Overlay**: Portals the rich deadline detail tooltip directly into `document.body` via `createPortal`, completely freeing it from any container bounding boxes, horizontal scroll overflow, or accordion drawer borders.
- **Precise Under-Node Placement**:
  - Computes coordinates from `getBoundingClientRect()`, placing the tooltip directly below the hovered node at `rect.bottom + 6px`.
  - Automatically clamps horizontally within window bounds (`window.innerWidth - 10px`) and dynamically computes the upward diamond caret position pointing directly at the center of the hovered node point.
  - Clears tooltips smoothly on trail horizontal scroll (`onScroll={() => setHoveredNode(null)}`).

### 9.8 Sleek Minimalist Trail Tuning & User Configuration Variables (`components/DeadlineTrail.tsx`)

#### 1. 60%+ Height Reduction & Sleek Aesthetics
- **Proportional Downsizing**: Reduced total vertical footprint by more than 60% (from ~70px down to ~26px), making the trail an understated, discreet element that blends seamlessly into the project card.
- **Micro Milestone Dots**:
  - Reduced past extension dots from `14px` (`w-3.5 h-3.5`) down to `8px` (`w-2 h-2`).
  - Reduced the active deadline dot to `10px` (`w-2.5 h-2.5`) with a 1px ring and `4px` inner white dot.
- **Hairline Connecting Line**: Replaced 2px bar with a sleek `1px` hairline (`h-[1px]`), using soft opacity (`0.25` for history, `0.7` for active segment).
- **Tight Typography & Padding**:
  - Replaced 10px dates with subtle `text-[8.5px]` monospace labels (`mt-0.5`). Past dates render in low-contrast `text-zinc-500` and the current deadline in `text-zinc-300`.
  - Reduced drawer spacing to `mt-1` (4px margin) and `pt-1` (4px padding) with a softer divider line (`border-zinc-800/40`).

#### 2. Manual Customization Variables (`TRAIL_STYLE_CONFIG`)
- Exported a dedicated, fully commented configuration object at the top of [`components/DeadlineTrail.tsx`](file:///d:/Task-Manager-Widget/components/DeadlineTrail.tsx#L14-L65):
  ```ts
  export const TRAIL_STYLE_CONFIG = {
    drawerMarginTop: "mt-1.5",        // Top margin above divider
    drawerPaddingTop: "pt-1.5",       // Top padding below divider
    trailPaddingTop: "pt-0",          // Inner trail padding top
    trailPaddingBottom: "pb-0",       // Inner trail padding bottom

    // Divider Line Styling
    dividerWidth: "border-t",         // Divider thickness ("border-t", "border-t-[1.5px]", "border-t-2")
    dividerColor: "border-zinc-800/40", // Divider color & opacity ("border-zinc-800/40", "border-zinc-700/60")

    lineThickness: "h-[1px]",         // Connecting line thickness
    lineInactiveOpacity: 0.6,         // Past segment opacity
    lineActiveOpacity: 0.6,           // Active segment opacity
    lineMarginX: "mx-1.5",            // Spacing between line and dots
    lineVerticalOffset: "mt-[3.5px]", // Vertical alignment offset to center line with dots
    pastNodeSize: "w-2 h-2",          // Past milestone dot size
    activeNodeSize: "w-2 h-2",        // Current deadline dot size
    activeInnerDotSize: "",           // Current inner dot (empty "" to disable)
    dateFontSize: "text-[8.5px]",     // Date label size
    dateMarginTop: "mt-0.5",          // Space between dot and date
    pastDateColor: "text-zinc-500",   // Historical date color
    activeDateColor: "text-zinc-300 font-medium",
    maxPointsBeforeScroll: 3,         // Threshold before horizontal scrolling
    scrollSegmentWidth: "w-16",       // Minimum segment width when scrollable
  };
  ```
- Allows anyone to manually fine-tune divider color/thickness, spacing, sizing, typography, or opacity in seconds without touching core component logic.

#### 3. Vertical Central Alignment of Connecting Line (`components/DeadlineTrail.tsx`)
- **Problem Fixed**: Previously, the parent flex container used `items-center` across both the dot and the date label underneath, causing the 1px connecting line to sit low at ~10.5px (between the dot and the text) instead of passing directly through the center of the milestone dots.
- **Solution**:
  - Switched the trail items row to `items-start`.
  - Wrapped milestone dots in a dedicated `h-2 flex items-center justify-center` anchor container (center at 4.0px).
  - Offset the 1px connecting line by `lineVerticalOffset: "mt-[3.5px]"` (center at 4.0px), achieving exact mathematical collinearity directly through the center of the circle dots.
  - Kept drawer section height 100% unchanged with zero layout shift.

### 9.9 Full-Width Deadline Summary Row & Left-Aligned Due Pill (`components/GoalCard.tsx`, `components/DeadlineTrail.tsx`)

#### 1. Relocating Below the Play Button
- **De-cluttering the Top Row**:
  - Previously, the compact deadline row was crammed inside the right text column under the card description, squeezing it next to the 68px CircularTimer into a narrow ~150px space. This caused the date ("Oct 9") and due pill ("Due tomorrow") to awkwardly wrap onto two vertical lines.
  - Moved `<DeadlineTrail ... />` out of the top horizontal flex container in `GoalCard.tsx` and placed it directly below the play button row (`mt-2 w-full`), allowing it to occupy the **full width of the project card** (~380px).
  - The top row now cleanly hosts the CircularTimer beside the card title and description with abundant breathing room.

#### 2. Left-Aligned Deadline & Due Pill with No Wrapping
- **Left-Aligned Grouping**:
  - Grouped the deadline dot indicator, "Deadline:", the formatted target date, and the due pill on the left side of the full-width row (`flex items-center gap-1.5 flex-shrink-0`).
  - Added `whitespace-nowrap` across all date text and pill badges, preventing text from breaking across multiple lines.
- **Right-Aligned Action Buttons**:
  - Positioned the `'Mark (✓)'` button and extension toggle button (`'{N} ext ▼'`) on the right side (`flex items-center gap-1.5 flex-shrink-0`), creating a balanced, professional `justify-between` layout across the full card width.
### 9.10 Tooltip Milestone Deletion, Dynamic 3-Dot Deadline Label, Dual-Monitor Boundary Clamping & Tauri Capabilities

#### 1. Delete Option in Deadline Trail Point Tooltip (`components/DeadlineTrail.tsx`, `components/GoalCard.tsx`, `app/page.tsx`)
- **Hover Retention & Interaction Management**:
  - Replaced immediate `onMouseLeave={() => setHoveredNode(null)}` with a smart 250ms debounced hide timer (`hideTimeoutRef`) when leaving milestone dots.
  - Enabled `pointer-events-auto` on the portaled tooltip container with `onMouseEnter` and `onMouseLeave` handlers, allowing the user to seamlessly move their mouse into the tooltip without it dismissing prematurely.
- **Delete Action in Tooltip**:
  - Added a sleek, danger-accented **"Delete Deadline"** button with a trash icon at the base of the tooltip.
  - On click, it stops event propagation, immediately dismisses the tooltip, and triggers `onDeleteDeadlinePoint(entry)`.
- **State & Hierarchy Persistence**:
  - `handleDeleteDeadlinePoint(cardId, entryToDelete)` in `app/page.tsx` filters out the targeted milestone by matching `created_on` and `deadline`.
  - Persists the updated card history to `localStorage` via `updateDataAndPersist` and shows toast feedback.
  - If all milestones are deleted, `card.deadline_history` becomes empty (`[]`), smoothly reverting the card to an unscheduled state with the "Add Deadline" button.

#### 2. Dynamic 3-Dot Menu Label in Project Cards (`components/GoalCard.tsx`)
- **Context-Aware Action Item**:
  - Evaluates whether the card already possesses an established deadline trail (`const hasDeadline = Boolean(card.deadline_history && card.deadline_history.length > 0)`).
  - Dynamically displays:
    - **"Add Deadline"** if no deadline exists yet (`deadline_history.length === 0`).
    - **"Extend Deadline"** if one or more deadlines are already logged.
  - Clicking either option opens `ExtendDeadlineModal`, which also adapts its title ("Set Initial Deadline" vs "Extend / Adjust Deadline").

#### 3. Dual-Monitor Window Clamping on View Expansion (`lib/tauriBridge.ts`)
- **Problem**:
  - In dual-monitor setups, expanding the compact view (width 440px → 920px) while positioned near the right screen edge caused the window to extend past the right boundary of the active monitor, cutting off the right portion of the tracker window or bleeding onto the adjacent screen.
- **Solution (`resizeForViewMode`)**:
  - Queries `currentMonitor()` from `@tauri-apps/api/window` to retrieve the active monitor's exact bounds (`position.x`, `position.y`, `size.width`, `size.height`, and `scaleFactor`).
  - Reads current window position and dimensions via `outerPosition()` and `outerSize()`.
  - **Screen Boundary Clamping**:
    - If `currentX + targetWidth > monitorRight - 16`, shifts `newX` leftward to `Math.max(monitorLeft + 16, monitorRight - targetWidth - 20)` (keeping a clean 20px margin from the screen edge).
    - If collapsing back to compact mode and the widget was docked to the right edge (`currentX + currentW >= monitorRight - 60`), preserves right-edge anchoring with `monitorRight - targetWidth - 20`.
    - Clamps `newY` against top and bottom monitor boundaries.
  - **Flash-Free Transition Order**:
    - When expanding (`targetWidth > currentWidth`), repositions the window to the left *first* before expanding width, eliminating off-screen clipping and window bezel jumping.
    - When collapsing, reduces size first and repositions after.
- **Multi-Monitor Position Correction (`positionTopRight`)**:
  - Updated default top-right positioning to calculate relative to `monitor.position.x / scale` and `monitor.position.y / scale`, ensuring proper positioning on the user's secondary monitor rather than defaulting coordinates to Monitor 1.

#### 4. Tauri Window Capabilities Expansion (`src-tauri/capabilities/default.json`)
- **Resolved Console Permission Error**:
  - Added missing `"core:window:allow-set-always-on-bottom"` permission, resolving the runtime warning `window.set_always_on_bottom not allowed`.
  - Added supplementary window control permissions:
    - `"core:window:allow-outer-position"`
    - `"core:window:allow-outer-size"`
    - `"core:window:allow-inner-position"`
    - `"core:window:allow-inner-size"`
    - `"core:window:allow-scale-factor"`
    - `"core:window:allow-available-monitors"`
    - `"core:window:allow-primary-monitor"`











