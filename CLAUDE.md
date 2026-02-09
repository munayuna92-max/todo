# CLAUDE.md - WorkFlow App

## Project Overview

WorkFlow is a productivity web application featuring a Pomodoro-style work timer with main/sub task cycles, task management, timeline tracking, and a settings panel. The UI is in Korean. It is a fully client-side, single-page application with no backend, no build system, and no external dependencies.

## File Structure

```
/
├── index.html    # Single HTML page with all UI sections (sidebar, 5 pages, modals, toasts)
├── app.js        # All application logic in a single IIFE (state, timer, tasks, audio, UI)
├── styles.css    # Complete design system with CSS variables, responsive breakpoints, animations
└── test.js       # Node.js test suite (file checks, HTML/CSS/JS validation, HTTP serving tests)
```

There is no `package.json`, no bundler, no framework, and no external libraries.

## Technology Stack

- **Frontend:** Vanilla HTML5, CSS3, ES6 JavaScript
- **State:** In-memory object persisted to `localStorage` (key: `workflow_data`)
- **Audio:** Web Audio API (phase-specific melodies)
- **Haptics:** Vibration API
- **Testing:** Custom Node.js test runner (`test.js`)

## Running the App

Serve the project root with any static HTTP server on port 8080:

```bash
# Using Python
python3 -m http.server 8080

# Using Node.js (npx)
npx http-server -p 8080
```

Then open `http://localhost:8080` in a browser.

## Running Tests

```bash
node test.js
```

Tests are split into two phases:
1. **Offline tests** (always run): file existence, HTML structure (24 checks), CSS features (20 checks), JS logic (20 checks)
2. **HTTP tests** (require server on port 8080): validates serving of `index.html`, `styles.css`, `app.js` with 200 status

To run the full suite including HTTP tests, start a server first:

```bash
npx http-server -p 8080 &
node test.js
```

Exit code is 0 on all-pass, 1 on any failure.

## Architecture & Key Patterns

- **IIFE wrapping:** `app.js` is wrapped in `(function() { 'use strict'; ... })()` to avoid global pollution. Only `window.navigateTo` is exported.
- **Central state object:** A single `state` object holds all app data (tasks, timer, settings, timeline, activities, focusMinutes, completedCycles).
- **localStorage persistence:** `saveState()` serializes `state` to JSON; `loadState()` restores it on startup.
- **Single-page navigation:** All 5 pages (dashboard, tasks, timer, timeline, settings) are sections in `index.html` toggled by adding/removing CSS classes via `navigateTo(page)`.
- **Timer state machine:** Phases cycle as `idle -> main -> sub -> break -> main -> sub -> break -> ...` with configurable durations (default: 40/10/10 minutes). `timerTick()` runs via `setInterval` every 1 second.
- **Event delegation:** DOM event listeners are attached at the document level for task actions.

## Data Model

Tasks:
```js
{ id, name, type: 'main'|'sub', priority: 'high'|'medium'|'low', note, completed, createdAt }
```

Settings:
```js
{ mainTime: 40, subTime: 10, breakTime: 10, soundEnabled, vibrationEnabled, volume: 70, userName }
```

## CSS Design System

CSS variables are defined on `:root` for theming. Key color assignments:
- **Main phase:** purple (`#7c5cfc`)
- **Sub phase:** orange (`#f59e42`)
- **Break phase:** green (`#34d399`)
- **Priority levels:** red (high), orange (medium), blue (low)

Responsive breakpoints: 1024px, 768px (tablet/sidebar collapse), 480px (mobile).

## Coding Conventions

- Pure vanilla JavaScript; do not introduce frameworks or package dependencies.
- All app logic stays inside the IIFE in `app.js`.
- UI text is in Korean.
- Inline SVG icons are used throughout `index.html` (no icon library).
- CSS animations: `fadeIn`, `slideIn`, `modalIn`, `toastIn`/`toastOut`, `pulse`.
- No TypeScript, no linting config, no formatter config. Follow the existing code style (2-space indentation, single quotes in JS, semicolons).

## Common Tasks

**Add a new page/section:** Add HTML section in `index.html` with a `page-*` id, add a nav item with `data-page` attribute, add corresponding styles in `styles.css`, and handle rendering in `app.js` within the `navigateTo` function.

**Add a new task field:** Update the task creation logic in `addTask()`/`editTask()`, the modal form in `index.html`, the render function `renderTasks()`, and include the field in the state serialization.

**Modify timer durations:** Default values are in `state.settings` in `app.js`. The UI controls are in the settings section of `index.html`. `getPhaseSeconds()` converts minutes to seconds for the timer.
