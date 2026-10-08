# Task Manager Widget — Development Plan

## 1. Project Goal

Build a small, borderless Windows desktop widget that acts as a personal **priority map** rather than a conventional task manager.

The widget should answer three questions at a glance:

1. **What am I actively working toward?**
2. **What larger direction gives that work meaning?**
3. **What possibilities am I exploring without committing to them?**

The application is organized into three conceptual layers by default:

- **High Priority** — active work that currently deserves most of the user's time and attention.
- **Dream / Growth** — personal development and long-term direction that supports the high-priority work.
- **Exploration** — possibilities, opportunities, and ideas that are being watched without becoming active commitments.

The implementation must remain data-driven so the number, names, colors, order, and contents of layers can change without rewriting the UI.

---

# 2. Development Philosophy

Build the application in **three broad phases** rather than implementing every feature independently.

Each phase should leave the application in a working state before the next phase begins.

Core principles:

- **JSON-driven UI:** layers, colors, names, cards, ordering, active state, deadlines, and other state come from data rather than hard-coded UI.
- **Local-first:** no backend server or remote database is required.
- **Persistent state:** meaningful UI changes are written to local persistent data so the application resumes where it was left.
- **Simple mental model:** this is a priority/goal map, not a feature-heavy task-management system.
- **Flexbox-first layout:** use flexbox as the primary layout mechanism wherever practical so compact and expanded views resize naturally with the Tauri window.
- **TypeScript-first application logic:** Rust is only introduced when Tauri/native functionality actually requires it.
- **Incremental implementation:** finish and test a phase before adding the next layer of complexity.

---

# 3. Three-Phase Development Workflow

## Phase 1 — Desktop Shell + Dynamic UI Foundation

Build the complete visual foundation and prove that the widget behaves correctly as a desktop application.

### Scope

- Borderless Tauri window.
- Appropriate widget-like default dimensions.
- Native window movement/drag region where required for a borderless window.
- Dynamic resizing using the normal Windows window resize mechanism.
- Always-on-top behavior where appropriate.
- JSON-driven layers rendered dynamically.
- JSON-driven cards rendered dynamically.
- Compact three-layer view.
- Expanded Kanban-style view.
- Responsive layout driven primarily by flexbox.
- Layer-specific colors, titles, and ordering sourced from JSON.
- Active-card display.
- Initial visual treatment for cards, layer headings, and layer-derived card accents.

### Expanded View Requirement

The expanded view should **expand horizontally** into a Kanban-style layout rather than simply becoming a tall vertical list.

The layout should display **up to three cards per layer at once** in the available horizontal space.

Conceptually:

```text
HIGH PRIORITY

┌────────────┐ ┌────────────┐ ┌────────────┐
│ Card A     │ │ Card B     │ │ Card C     │
│            │ │            │ │            │
└────────────┘ └────────────┘ └────────────┘
```

If more than three cards exist, additional cards should remain accessible through the appropriate horizontal interaction/overflow behavior.

The layout must **not depend on hard-coded pixel widths for a fixed monitor size**. It should respond to the current Tauri window width.

When the user manually enlarges or shrinks the window using the standard Windows drag-resize handles, the card layout should adapt automatically.

Use flexbox aggressively for:

- Overall widget layout.
- Layer rows/sections.
- Kanban columns/cards.
- Card content sections.
- Action areas.
- Header/footer alignment.
- Responsive spacing.

Use CSS grid only when it genuinely simplifies a particular local layout; flexbox should be the default.

### Explicitly deferred from Phase 1

- Full drag-and-drop behavior.
- Card creation/editing forms.
- Cross-layer card movement.
- Completion state mutation.
- Deadline editing/extension workflow.
- Deadline history trail behavior.
- Layer creation/editing UI.
- Startup/autostart.
- Final packaging.

The goal is to finish Phase 1 with a polished **read-only visual model** of the application.

---

## Phase 2 — State, Persistence + Core Editing

Turn the visual foundation into a functional local application.

### Scope

- Establish the canonical JSON data structure.
- Load the JSON state when the application starts.
- Keep the UI synchronized with React state.
- Persist meaningful changes locally.
- Restore the same state after application/laptop restart.
- Create cards.
- Edit cards.
- Delete cards.
- Mark cards complete.
- Set/change the active card.
- Reorder cards within a layer.
- Display and edit per-card time commitment.
- Drag cards between layers.
- Reorder layers.
- Change layer title.
- Change layer color.
- Add new layers through the UI.
- Make all of these changes persist immediately or at appropriate mutation boundaries.

### Core State Principle

React holds the live runtime state.

Persistent local JSON/data is the durable representation that survives application shutdown.

Expected flow:

```text
User action
    ↓
React state changes
    ↓
State is validated
    ↓
Persistent data is updated
    ↓
Application closes
    ↓
Application launches
    ↓
Persistent data is loaded
    ↓
UI reconstructs the previous state
```

### Drag-and-Drop Requirements

Cards must be movable:

- Within their current layer.
- Across layers.
- To different positions within the destination layer.

When a card moves between layers:

1. Remove it from the source layer.
2. Insert it into the destination layer at the dropped position.
3. Preserve its ID and all card metadata.
4. Resolve active-card references when necessary.
5. Persist the resulting structure.

The data structure should rely on ordered arrays so visual ordering is naturally represented by array position.

---

## Phase 3 — Deadlines, History, Native Behavior + Final Polish

Complete the system with temporal tracking, richer editing, native startup behavior, and production polish.

### Deadline System

Cards may optionally have a deadline.

The current deadline is stored directly on the card.

Example:

```json
"deadline": "2026-10-18"
```

The UI must provide an **Extend Deadline** action.

When a deadline is extended:

1. Select a new date.
2. Optionally enter a reason.
3. Update the current deadline.
4. Append a history entry.
5. Update the visual deadline trail.
6. Persist the change.

Previous deadlines must never be discarded.

### Deadline History Trail

Deadline history should be represented visually as a trail of points.

Conceptually:

```text
Oct 10 ●────────● Oct 15────────● Oct 18
       extension          extension
```

There may be any number of extensions.

Hovering an individual historical point should reveal:

- Previous deadline.
- New deadline.
- Extension date.
- Reason, when one was supplied.

The current/final deadline should remain visually distinguishable from historical extension points.

### Native Windows Behavior

- Configure Windows startup/autostart through Tauri.
- Ensure the widget launches without a terminal.
- Preserve intended default size and position.
- Preserve borderless behavior.
- Maintain normal Windows resizing behavior.
- Verify always-on-top/focus behavior.

### Final Polish + Packaging

- Refine typography, spacing, hover states, transitions, and shadows.
- Improve the compact/expanded transition.
- Verify the layout at different window widths.
- Verify cards remain usable when the window is enlarged beyond the default size.
- Validate persistence after forced closing/restarting.
- Validate invalid/missing JSON data handling.
- Build the production Tauri executable/installer.
- Test the packaged application independently of development mode.

---

# 4. UI Architecture

The application has two primary presentation states: **Compact** and **Expanded**.

## Compact View

The widget remains small and glanceable.

Each layer occupies one primary row and uses its configured color identity.

Conceptually:

```text
┌─────────────────────────────────────┐
│ 🔴 High Priority                    │
│    Research                         │
│    AI safety evaluation project     │
├─────────────────────────────────────┤
│ 🟡 Dream / Growth                   │
│    Japanese                         │
│    Build long-term ability          │
├─────────────────────────────────────┤
│ 🔵 Exploration                      │
│    Career / Japan                   │
│    Watch opportunities               │
└─────────────────────────────────────┘
```

The compact view should primarily expose:

- Layer title.
- Layer color.
- Active card title.
- Short description.
- Time commitment.
- A control to enter the expanded view.

The compact view should not attempt to show every card simultaneously.

---

## Expanded View — Horizontal Kanban

Expanded mode should behave like a lightweight Kanban board.

Each layer has a heading and a horizontal card area.

Conceptually:

```text
HIGH PRIORITY

┌────────────┐ ┌────────────┐ ┌────────────┐
│ Research   │ │ Job Search │ │ Freelance  │
│            │ │            │ │            │
│ 3-4 hrs    │ │ 1-2 hrs/wk │ │ 2 hrs      │
└────────────┘ └────────────┘ └────────────┘

DREAM / GROWTH

┌────────────┐ ┌────────────┐ ┌────────────┐
│ Japanese   │ │ Reading    │ │ Fitness    │
└────────────┘ └────────────┘ └────────────┘

EXPLORATION

┌────────────┐ ┌────────────┐ ┌────────────┐
│ Career     │ │ MSc        │ │ Freelance  │
└────────────┘ └────────────┘ └────────────┘
```

### Horizontal sizing behavior

The design should aim to show **three cards at a time per layer** at the normal expanded width.

However, this is a responsive target, not a fixed pixel rule.

The implementation should allow the browser/Tauri window width to determine card sizing using flexbox. For example, conceptually:

```text
Layer row
    ↓
flex container
    ↓
card 1 + card 2 + card 3
    ↓
remaining cards available through horizontal overflow/scroll
```

When the user drags the normal Windows resize handle:

- The Tauri window becomes wider/narrower.
- The flex container recalculates available space.
- Cards resize or the overflow behavior changes naturally.
- No separate breakpoint-specific card coordinate system should be required.

The UI should avoid absolute positioning for the primary structure.

### Flexbox-first implementation principle

Prefer flexbox for nearly all major layout relationships:

```text
Widget
└── flex column
    ├── Header
    └── Layers
        ├── Layer
        │   ├── Layer header
        │   └── Card row → flex
        ├── Layer
        │   └── Card row → flex
        └── Layer
            └── Card row → flex
```

Cards should use flexible sizing and minimum/maximum constraints rather than fixed coordinates.

---

# 5. Drag-and-Drop Behavior

Drag-and-drop operates at two levels.

## Card Reordering

Cards can be reordered within their current layer.

The array order becomes the visual order.

Example:

```text
[A, B, C, D]

Move C before A

[C, A, B, D]
```

## Card Transfer

Cards can be dragged into another layer.

Example:

```text
Exploration → Dream / Growth → High Priority
```

The card retains:

- ID.
- Title.
- Description.
- Completion state.
- Deadline history.

Only its parent layer changes.

---

# 6. Active Card Model

Each layer should have one optional active card.

Use:

```json
"active_id": "research"
```

rather than an `active: true/false` property on every card.

A layer can use `null` when no card is active.

This keeps the active-card concept separate from ordering and completion.

---

# 7. Time Commitment

Each card may optionally specify the expected time commitment for the current work. This is intentionally lightweight display text rather than a time-tracking system.

Examples:

```json
"time_commitment": "3-4 hrs"
```

or

```json
"time_commitment": "30 min/day"
```

The UI should show this value on the card in both compact and expanded views where space allows. The value is editable through the card editing UI.

Time commitment should describe the expected effort for the card, not automatically calculate progress or actual time spent.

---

# 8. Card Completion

Completion must be independent from activity.

A card can be:

- Active and incomplete.
- Inactive and incomplete.
- Completed.
- Completed but retained in the layer for history.

Example:

```json
"completed": false
```

Active status is still represented by the parent layer's `active_id`.

---

# 9. Dynamic Layer Structure

Layers must be data-driven rather than hard-coded.

The application should conceptually render:

```text
layers.map(layer => renderLayer(layer))
```

not separate hard-coded components for specific layers.

A future JSON configuration such as:

```json
"layers": [
  { "id": "high_priority", ... },
  { "id": "dream_growth", ... },
  { "id": "exploration", ... },
  { "id": "health", ... }
]
```

should automatically render a fourth layer without changing the core rendering logic.

Each layer controls its own:

- ID.
- Title.
- Color.
- Ordering.
- Active card.
- Cards.

---

# 10. Proposed JSON Structure

The JSON should be the central application data model.

A complete conceptual example:

```json
{
  "layers": [
    {
      "id": "high_priority",
      "title": "High Priority",
      "color": "#ef4444",
      "active_id": "research",
      "cards": [
        {
          "id": "research",
          "title": "Research",
          "description": "AI safety evaluation project",
          "time_commitment": "3-4 hrs",
          "completed": false,
          "deadline_history": [
            {
              "deadline": "2026-10-10",
              "reason": "Initial deadline",
              "created_on": "2026-10-01T09:00:00+05:30"
            },
            {
              "deadline": "2026-10-15",
              "reason": "Needed more baseline testing",
              "created_on": "2026-10-08T14:30:00+05:30"
            },
            {
              "deadline": "2026-10-18",
              "reason": "Prompt evaluation criteria changed",
              "created_on": "2026-10-15T18:00:00+05:30"
            }
          ]
        },
        {
          "id": "job_search",
          "title": "Job Search",
          "description": "Find suitable data science opportunities",
          "time_commitment": "1-2 hrs/week",
          "completed": false,
          "deadline_history": []
        }
      ]
    },
    {
      "id": "dream_growth",
      "title": "Dream / Growth",
      "color": "#eab308",
      "active_id": "japanese",
      "cards": [
        {
          "id": "japanese",
          "title": "Japanese",
          "description": "Build long-term Japanese ability",
          "time_commitment": "30-60 min/day",
          "completed": false,
          "deadline_history": []
        }
      ]
    },
    {
      "id": "exploration",
      "title": "Exploration",
      "color": "#3b82f6",
      "active_id": "career_options",
      "cards": [
        {
          "id": "career_options",
          "title": "Career Options",
          "description": "Explore opportunities and alternative paths",
          "time_commitment": "1 hr/week",
          "completed": false,
          "deadline_history": []
        }
      ]
    }
  ]
}
```

---

# 11. JSON Field Definitions

## Root

### `layers`

Array containing every layer in display order.

## Layer

### `id`

Stable unique identifier for the layer. Should not depend on the displayed title.

### `title`

Human-readable layer heading.

### `color`

Color used by the layer's UI.

### `active_id`

ID of the currently active card in the layer, or `null`.

### `cards`

Ordered array of cards belonging to the layer. Array order is UI order.

Layer color is inherited by all cards in the layer; card objects should not store their own color.

## Card

### `id`

Stable unique identifier.

### `title`

Primary card heading.

Card color is derived from the parent layer `color` at render time.

### `description`

Short description.

### `time_commitment`

Optional human-readable expected effort, such as `3-4 hrs`, `30-60 min/day`, or `1 hr/week`.

### `completed`

Boolean completion state.

### `deadline_history`

Array of deadline states recorded over time. The most recent entry by `created_on` is the current deadline. An empty array means the card has no deadline.

Each entry contains the deadline value, the optional reason for setting/changing it, and when that entry was created.

---

# 12. Deadline Model

The deadline system should use a single append-only `deadline_history` array as its source of truth. There should be **no separate current-deadline field**.

Example:

```json
"deadline_history": [
  {
    "deadline": "2026-10-10",
    "reason": "Initial deadline",
    "created_on": "2026-10-01T09:00:00+05:30"
  },
  {
    "deadline": "2026-10-15",
    "reason": "Needed more baseline testing",
    "created_on": "2026-10-08T14:30:00+05:30"
  },
  {
    "deadline": "2026-10-18",
    "reason": "Prompt evaluation criteria changed",
    "created_on": "2026-10-15T18:00:00+05:30"
  }
]
```

### Current deadline

The UI should determine the current deadline by finding the entry with the most recent `created_on` value. That deadline is what should be prominently displayed on the card.

### Setting or changing a deadline

Whenever the user creates a deadline, extends it, or moves it earlier, append a new entry to `deadline_history`. Do not overwrite or delete previous entries.

This means the same mechanism handles all deadline changes:

```text
Oct 10 → Oct 15 → Oct 18

```

or even moving the deadline backward:

```text
Oct 18 → Oct 15
```

The latter is simply another new history entry with a later `created_on` value.

### Deadline trail

The deadline trail should be ordered by `created_on`, from oldest to newest. Each history entry becomes a visual point on the trail.

Conceptually:

```text
Oct 10 ●────────● Oct 15────────● Oct 18
        change          change
```

Hovering an individual point should show:

- The deadline represented by that point.
- When it was created.
- The reason, when one was provided.

The newest point represents the current deadline and should be visually distinguishable from historical points.

### Extending the deadline

The UI should provide an **Extend / Change Deadline** action.

The user chooses:

1. A new deadline.
2. An optional reason.

The application then creates a new `deadline_history` entry with the current timestamp in `created_on`. The same control should allow moving the deadline earlier as well as later; the interface should not assume every change is an extension.

# 13. State Update Rules

Whenever a UI operation changes the data:

1. Update React state.
2. Validate the resulting structure.
3. Persist the updated JSON/data.
4. Re-render from the new state.

Relevant mutations include:

- Create card.
- Edit card.
- Delete card.
- Mark complete.
- Change active card.
- Reorder card.
- Move card across layers.
- Add/change deadline.
- Append deadline-history entry.
- Change time commitment.
- Change layer order.
- Change layer title/color.
- Add/remove layer.

Avoid maintaining separate sources of truth for these values.

---

# 14. Suggested Component Breakdown

The exact component structure can evolve, but a reasonable logical decomposition is:

```text
App
├── WidgetWindow
├── WidgetHeader
├── CompactView
│   └── LayerRow
├── ExpandedView
│   └── LayerSection
│       ├── LayerHeader
│       └── KanbanCardRow
│           └── GoalCard
│               ├── CardHeader
│               ├── CardDescription
│               ├── TimeCommitment
│               ├── DeadlineTrail
│               └── CardActions
├── AddCardDialog
├── EditCardDialog
├── AddLayerDialog
└── ExtendDeadlineDialog
```

The structure should remain flexible; do not create abstractions prematurely.

---

# 15. Tauri Responsibilities

Tauri is the native desktop shell.

Use it for:

- Borderless/native window behavior.
- Window sizing and movement.
- Always-on-top behavior.
- Windows integration.
- Startup/autostart.
- Local filesystem/native persistence where appropriate.
- Packaging.

Keep application logic in TypeScript unless the desired capability genuinely belongs in Rust.

---

# 16. Next.js / React Responsibilities

The frontend handles:

- Rendering arbitrary layers from JSON.
- Rendering cards.
- Compact/expanded state.
- Flexbox-based responsive layout.
- Horizontal Kanban presentation.
- Editing forms.
- Drag-and-drop interactions.
- Deadline interactions.
- React state management.
- Data validation and transformation.
- User interaction logic.

The UI must never assume that exactly three layers exist.

Three layers are simply the initial configuration.

---

# 17. Persistence Strategy

The application should use a simple local persistent representation.

Preferred conceptual source of truth:

```text
Local JSON / persistent file
```

The application should load data on startup and write it whenever a meaningful mutation occurs.

The following should survive application and laptop restarts:

- Card ordering.
- Layer ordering.
- Active cards.
- Card content.
- Completion state.
- Deadline history and the current derived deadline.
- Time commitments.
- Layer names.
- Layer colors.

---

# 18. Design Consistency + Data-Derived Visuals

The following rules keep the UI and data model from drifting apart:

- Layer title and layer color always come from the layer object.
- Card color is derived from its current parent layer and is never stored separately on the card.
- Moving a card between layers therefore automatically updates its visual color.
- Changing a layer color immediately updates the color treatment of all cards currently belonging to that layer.
- Time commitment is stored on the card and rendered directly from JSON.
- Active state is determined by the parent layer's `active_id`, not a duplicated card-level flag.
- Card order is determined by array order rather than separate position fields.
- Deadline history is append-only; the current deadline is derived from the most recent `created_on` entry.
- UI components should render from the data model rather than contain layer-specific business rules.

This keeps editing, drag-and-drop, persistence, and future additional layers consistent.

---

# 19. First Working Milestone

The first meaningful milestone is:

> A borderless Tauri desktop widget that reads JSON, dynamically renders any number of colored layers, shows each layer's active card in compact mode, and expands into a horizontally flexible Kanban-style view capable of showing approximately three cards at a time and adapting to normal Windows window resizing.

Once this works, use the actual widget before adding deeper editing behavior.

---

# 20. Three-Phase Delivery Summary

```text
PHASE 1 — FOUNDATION

Tauri shell
+ Borderless window
+ Dynamic JSON-driven layers
+ Compact view
+ Horizontal Kanban expanded view
+ Flexbox-first responsive layout
+ Active card display

             ↓

PHASE 2 — CORE STATE + EDITING

JSON state
+ Persistence
+ Create/edit/delete cards
+ Completion
+ Active-card changes
+ Card reordering
+ Cross-layer drag/drop
+ Dynamic layer editing

             ↓

PHASE 3 — HISTORY + NATIVE POLISH

Deadlines
+ Deadline extension UI
+ Extension history
+ Hoverable deadline trail
+ Startup/autostart
+ Window behavior refinement
+ Visual polish
+ Packaging
```

---

# 21. Product Definition in One Sentence

**A small personal desktop widget that keeps one clear active direction for each layer of life, while allowing goals to move, evolve, expire, and be extended without losing their history.**
