# Project board redesign: one shell, one panel, fewer pages

_2026-12-22 · draft, waiting for approval. Nothing is built yet._

Reference: `uiarc.dev/components/screens/project-board` (Arc UI). Its source is paid (Arc Pro). We rebuild the
pattern with our own components and copy no code.

## The idea

Today, looking at a thing means leaving where you are. In the reference, **the list stays and the thing opens beside
it**. Three moves get us there:

1. **One shell.** One sidebar with your work and every project in it, instead of two modes with two sidebars.
2. **One right panel.** It shows the project's details, or the task you picked. It is the same on every page.
3. **Fewer pages.** A page survives only if it is a list you scan or a document you write. The rest become a tab,
   a panel or a section.

Not in scope: auth pages, the CEO page (`/r/[token]`), the agent API and MCP, notification rules, new task statuses.

## What is redundant today

| # | Today | Problem |
|---|---|---|
| 1 | Two sidebars (`OrgSidebar`, `ProjectSidebar`) plus a header project switcher | Three ways to pick a project. Going from one to another takes "All projects", then a row, or a menu |
| 2 | Home, the bell and `/activity` | Three places for "what changed": New for you, notifications, activity |
| 3 | Home tiles, the Projects subtitle and the Overview subtitle | The same "yours: in progress, due, overdue, blocked" line, three times |
| 4 | Your tasks across projects | **No page lists them.** Home only counts them. You open each project in turn |
| 5 | Opening a task | Replaces the list, so checking five tasks is ten navigations |
| 6 | New task and New project buttons | New project is in the sidebar, page head, switcher and Home. New task is in the sidebar, page head, ⌘K, Home and `C` |
| 7 | A task's feedback | Lives in three other pages. The task only has a "Give feedback" link out and never shows its own points |
| 8 | `/projects/<id>/edit` | A separate edit screen, though DESIGN.md §1.6 says "edit in place" |
| 9 | `/archive` | A whole page for a filter on Projects |
| 10 | Workspace drawers | A second build of project summary, task, new task and client updates (4 routes under `workspace/@panel`) |
| 11 | Task counts | Overview counts sub-tasks and Tasks does not. The demo's Vendor Portal says 12 on one and 6 on the other |

## New map

```
┌ Sidebar ───────────┐┌ Page ──────────────────────────────┐┌ Panel ────────────┐
│ Kinetic Studio  ⌄  ││ [Overview][Tasks 6][Activity]      ││ ← Vendor Portal   │
│ Search         ⌘K  ││ [Feedback 2]      Client update  ▥ ││ ○ Invoice PDF     │
│ My tasks        5  ││                                    ││   export          │
│ Inbox           3  ││ ● Vendor Portal   Behind    ◍◍◍+2  ││ Status   Progress │
│ Meetings           ││ ┌ 45% ▬▬▬── │ 8 open │ Due 29 ┐   ││ Assignee Rith     │
│                    ││ └───────────────────────────────┘  ││ Due      30 Oct   │
│ Projects        +  ││ Needs attention     All tasks  +New││ Description…      │
│ ● AsiaMode      ◔  ││ ◐ Invoice PDF export   30 Oct  ◍   ││ Sub-tasks    1/3  │
│ ● Vendor Portal ◑  ││ ◕ Payout report        25 Oct  ◍   ││ Feedback       2  │
│ ● Lotus Bank    ◔  ││ ○ Two-factor sign-in   29 Oct      ││ Comments       4  │
│ ◍ Sophea        ⇅  ││                                    ││                   │
└────────────────────┘└────────────────────────────────────┘└───────────────────┘
```

17 signed-in screens become 12, and four of those are tabs of one project page.

| Today | Becomes |
|---|---|
| Home `/` | **My tasks** `/`: your open work across projects, grouped by status, All / This week. Greeting, tiles and quick actions go |
| Bell, "New for you", `/activity` | **Inbox** `/inbox`, tabs For you / Everyone. The bell becomes its sidebar row and count. Push settings move to its head |
| `/projects`, `/archive` | Sidebar list for picking. **All projects** `/projects` stays for comparing, tabs Active / Archived |
| `/create`, `/projects/<id>/edit` | Same `ProjectForm`: in a dialog from the sidebar `+`, and in the panel for editing |
| Overview | **Overview** tab: status, one stat strip, next tasks |
| Overview's feed | **Activity** tab: posts and updates together, filters All / Posts / Updates |
| Tasks (table, cards, date, priority) | **Tasks** tab: **List** grouped by status (new default) and **Table**. Cards, Date and Priority retire |
| Task page | **Panel.** The page stays for "Open full page", shared links and long writing |
| New task page | **Panel** in draft mode |
| Feedback list | **Feedback** tab. A point opens in the panel |
| Feedback on a task | Also a **section in the task panel** |
| Give feedback page | Stays: it is a long document that splits into points |
| Client updates page | **Panel**, from a "Client update" button in the project head (the reference's Share spot) |
| Meetings, Team | Stay. Team moves to the workspace menu at the top |
| 3D Workspace | Stays, moves to the workspace menu. Uses the shared panel instead of its own drawers |

Every old URL redirects. Emails, Slack and push still build `/tasks/<id>` and `/feedback/<id>`, so those keep working.

## How the panel opens (the one real architecture choice)

| Way | Good | Bad |
|---|---|---|
| **A. `?task=<id>` on the current page** (recommended) | Filters, scroll and the active tab stay put. Works the same on every page. Back closes it. Uses our existing `setSearchParams` pattern, so nothing behind re-renders | Panel data comes from a new `GET /api/tasks/[id]`, so it needs a refetch after an edit |
| B. Intercepting routes, as the 3D workspace does | Canonical task URL, server-rendered | The URL changes to the task's, so `TaskBrowser` loses its `?status=&q=` and the list resets behind the panel. The sidebar highlights the wrong item. Slots stay open on unrelated pages without catch-all routes |
| C. React state only | Smallest | No link, no Back, lost on reload |

Rules for A:

- Selecting another task while the panel is open **replaces** the URL, so one Back always closes the panel.
- "Copy link" copies the canonical `/projects/<id>/tasks/<taskId>`, never the `?task=` one.
- The route loads through `loadTaskDetail(me, id)`, which already checks the workspace.
- One panel key at a time: `task`, `new`, `feedback`, `update`. With none, a project page shows project details.
- Width `22rem`, sticky, own scroll. Below 1080px it is the existing `Layer` drawer (a bottom sheet on phones).

**New task is a local draft, unlike the reference.** The reference saves an "Untitled task" on click. Ours must not:
`createTask` notifies the assignee and writes the client-facing activity log. We keep today's `draft` mode, which
saves on Enter or "Add task", and it looks the same.

## Look

- **One accent.** The reference uses blue for the primary button, selection and progress. DESIGN.md is monochrome, so
  this is a deliberate rule change: `--primary` becomes blue, plus a soft `--selected` fill. Colour still never
  decorates. White text on our current `--info` blue is only 3.8:1, so the button uses a deeper blue (`#155dfc` gives
  5.3:1, AA). Values live in `globals.css` only.
- **Status is a ring**, not coloured text: empty, half, three-quarter, tick, plus a red bar for Blocked. New
  `StatusRing` in `bits.tsx`, colours from `lib/labels.ts`. The ring is a button that completes or reopens. Today a
  table row can carry four hues; a list row will carry the ring and a red date only when late.
- **Quieter type.** Page titles go from `text-4xl` to `text-2xl`. The task title in the panel is `text-lg`.
- **Project ring** in the sidebar: progress as the arc, health as the colour, both in words for screen readers.
- The dot grid, icon tiles in `PageHead` and the white sidebar button go. Fonts, 14px radius and hairlines stay.

## Motion

Goal: motion says **what changed**, and never makes you wait. The reference is calm for the same reason: it
crossfades, and nothing flies between items.

| Moment | Effect | Spec |
|---|---|---|
| Panel opens (pointer) | **Slide in** + **fade in** | content `x: 8px → 0`, 200ms ease-out-expo. The column's width snaps; animating it would reflow the page every frame |
| Panel swaps task | **Crossfade** | opacity only, 120ms. The panel stays still |
| Panel closes | **Exit** | 120ms fade, faster than the entrance |
| Below 1080px | **Slide in**, **swipe to dismiss** | existing `Layer` drawer, unchanged |
| Panel by keyboard, ⌘K, `C`, `J`/`K` | none | used all day |
| Tabs, filters | none on content | the pill keeps its **layout animation** (`spring`) |
| Row hover and selection | none | background colour in place |
| Status ring | **Line drawing** of the arc | 200ms ease-out, tick at the end. **Press feedback** `scale(0.97)` |
| Row changes status group | **Layout animation** | `spring`, only that change, never on filter or paging |
| New row | **Fade in** + rise 6px | `spring`, once |
| Stats | **Number ticker**, **tabular numbers** | rolls only when a value changes, not on every visit |
| Popovers and menus | **Origin-aware animation** | already done by Animate UI |
| Reduced motion | opacity or instant | every row above |

Remove:

| Before | After | Why |
|---|---|---|
| `Reveal` renders `opacity: 0` on the server | Content visible in the HTML; entrance only on first load | Pages stay blank until JS runs. I saw it: panels were empty in a background tab |
| `Reveal` 500ms + 60ms stagger on every page | None between tabs and pages | Seen dozens of times a day |
| `ModeSwitch` sidebar slide, 350ms | Gone | There is only one sidebar |
| Sidebar hover fill gliding between rows, icons playing on hover | Fill in place, still icons | Constant movement in the most-used area |
| `CountUp` from 0 on each visit, 900ms | Roll from the old value, 400ms | The number is late every time you look |
| `ProgressBar` animates `width` | `scaleX`, origin left | Stays off layout |

## Phases

Each phase is its own branch and PR, ships on its own, and leaves the app whole. The order matters: the panel is
what everything else plugs into.

### Phase 0. Spike the panel (throwaway)

`?task=` panel on the Tasks page only, unstyled. It must prove:

- edit in the panel → the list row updates, and edit in the list → the open panel updates (actions already call
  `revalidatePath("/", "layout")`; the panel needs to refetch on it)
- Back, reload, a deep link, and selecting ten tasks quickly without a stale one winning
- filters, page and scroll survive opening and closing

**If refetching after edits is messy, stop and revisit the choice above before going on.**

### Phase 1. The right panel

- New `app/api/tasks/[id]/route.ts` and `components/detail-panel.tsx`.
- Split `components/task-detail.tsx` (814 lines): move `TaskFields`, `Subtasks`, `Comments` and `DateInput` out so the
  page and the panel share them. No behaviour change on the page.
- New task draft in the panel. `NewTaskHost` opens it; outside a project the draft's Project field asks, which
  replaces the "Pick a project first" toast.
- Feedback section in the task panel, using the existing feedback queries.
- Keyboard: Enter opens, Esc closes and returns focus to the row, `J`/`K` move.

Done when: you can triage a project's whole task list without leaving it, on desktop and at 375px.

### Phase 2. One shell

- One `Sidebar` in `app/(app)/layout.tsx`: workspace menu, search, My tasks, Inbox, Meetings, projects with rings.
- Merge the `(org)` and `(project)` layouts. Delete `OrgSidebar`, `ProjectSidebar`, `ModeSwitch`, `ProjectSwitcher`.
- Project tabs and panel toggle replace the header bar. Counts stream in their own `Suspense`.
- Projects list: active ones, 10 then "Show all". Collapsible.

Done when: any project is one click from any page, and `next build` still prerenders the shell.

### Phase 3. My tasks and Inbox

- `/` lists your work. `pageTasks` and `/api/tasks` already work without a project, so this is mostly UI.
- `/inbox` with For you / Everyone. Reuses `inbox()` and `recentActivity()`; the bell popover's list becomes the page.
- Delete Home, `/activity`, `QuickActions` and `UnseenList`. `StatTile` stays: the CEO page uses it.

### Phase 4. Project tabs

- Overview, Tasks (List + Table), Activity, Feedback. `StatusRing` lands here.
- List groups by status with completed ones collapsed. Paging: a group shows 25 then "Show more"; grouping one page of a
  deadline-sorted list would show misleading groups, so the query groups in SQL.
- One counting rule: **top-level tasks everywhere**, sub-tasks as `1/3` on their parent. Put it in `summarize()` with a
  test. Workload and Needs attention keep counting every task.
- Project details and editing in the panel. Client update in the panel. Archive becomes a tab. `/create` becomes a dialog.
- Old `?view=cards|date|priority` links fall back to List.

### Phase 5. Look and motion pass

- Tokens, type, motion table above. Rewrite DESIGN.md §1–§5 to match.
- 3D workspace opens the shared panel; delete its four `@panel` routes.
- `loading.tsx` skeletons redrawn to the new shapes. Dead components deleted.

Tokens could go first, but then every old screen gets restyled just before it is deleted.

### Phase 6, optional. Milestones

The reference groups tasks by milestone with a launch date. We have no milestones, but the `release` table is close: a
version with planned staging and production dates, already linked to tasks. It is only filled by the sheet import and
has no UI (spec milestone 3, "Planning"). Building that UI gives the milestone picker, the sidebar sub-row and "Launch".
Until then Overview groups by **Needs attention, then Up next**, and the strip shows the next due date.

## Checks for every phase

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, and a test for new `lib/` logic.
- Browser: desktop, 1080px, 375px, light and dark, keyboard only, reduced motion.
- Old links: `/tasks/<id>`, `/feedback/<id>`, `/tasks?project=`, `/archive`, `/activity`, `/create`, `/updates`.
- The colour and radius scan in CLAUDE.md, and DESIGN.md updated in the same PR.

## Risks

| Risk | Answer |
|---|---|
| Panel shows stale data after an edit | Phase 0 exists to settle it |
| Sidebar rings need every task on every page | A grouped SQL count per project, not `listTasks()` |
| People miss Cards, Date or Priority views | Table still sorts by deadline and priority. Bring one back if someone asks |
| Long descriptions feel cramped at `22rem` | "Open full page" stays, with the document layout |
| Two designs live side by side between phases | Phases 1 and 2 go out close together |

## Decisions I made for you

Change any of these before Phase 1:

1. Blue accent instead of monochrome.
2. My tasks is the landing page, not Projects.
3. Cards, Date and Priority task views retire.
4. The 3D workspace stays, but moves out of the main nav.
5. Milestones wait for Phase 6.
