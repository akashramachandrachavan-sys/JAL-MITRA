---
name: web-design-guidelines
description: "Review UI files for compliance with Web Interface Guidelines (accessibility, layout, typography, and interaction)."
---

# Web Interface Guidelines

Review files for compliance with Web Interface Guidelines.

## How It Works

1. Fetch the latest guidelines from: https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md (or apply the core checklist below when offline).
2. Read the specified UI/frontend files.
3. Check against all rules in the guidelines.
4. Output findings in terse `file:line` format and apply fixes when requested.

## Core Checklist (Vercel Web Interface Guidelines)

### 1. Accessibility & Semantics
- Icon-only buttons must have an explicit `aria-label`.
- Every form control requires an associated `<label>` or `aria-label`.
- Use `<button>` for actions and `<a>` / `<Link>` for navigation — never `<div onClick>`.
- Decorative icons must carry `aria-hidden="true"`; meaningful images need descriptive `alt` text (`alt=""` when decorative).
- Async status updates, inline validation summaries, and search results use `aria-live="polite"` or `role="status"` / `role="alert"`.
- Maintain strict heading order (`<h1>` -> `<h2>` -> `<h3>`), provide a skip-to-main-content link, and set `scroll-margin-top` / `scroll-padding-top` for sticky headers.

### 2. Focus States
- Every interactive control must have a crisp `:focus-visible` indicator.
- Never apply `outline-none` without an explicit replacement focus ring (exception: programmatic `tabIndex={-1}` containers).
- Sticky headers, bottom bars, and sheets must not obscure focused elements.

### 3. Forms & Inputs
- Match `type` (`email`, `tel`, `search`, `url`, `number`) and `inputMode` (`numeric`, `decimal`, `email`, `search`) to expected input.
- Include accurate `autoComplete` tokens (`username`, `current-password`, `tel-national`, `off` on non-auth codes/tickets) and `spellCheck={false}` on IDs, emails, and codes.
- Never block paste (`onPaste` + `preventDefault`).
- Placeholders must show concrete examples ending with an ellipsis `…` where appropriate (e.g., `e.g. JM-7K4Q2X…`).
- Keep submit buttons enabled until submission begins; show a loading spinner and disable duplicate clicks while in flight.
- Radio/checkbox labels and controls must share a single generous hit target (`>= 44px` on touch).

### 4. Typography, Numbers & Truncation
- Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) on all KPI counters, SLA timers, table figures, phone numbers, and step badges.
- Apply `text-wrap: balance` on headings and `text-pretty` on body copy; constrain reading width (`max-w-prose` / `60–75ch`) so paragraphs never stretch across ultra-wide viewports.
- Flex/grid children that contain `truncate` text must set `min-w-0` so long names/landmarks never blow out horizontal layout.

### 5. Motion, Touch & Containment
- Respect `prefers-reduced-motion: reduce`.
- Never use `transition-all`; transition specific properties (`transition-colors`, `transition-opacity`, `transition-transform`).
- Apply `touch-action: manipulation` on interactive controls and `overscroll-behavior: contain` on modal/drawer scroll containers.
