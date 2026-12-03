---
name: interface-craft
description: "Eliminate crowded, generic layouts by enforcing visual hierarchy, spatial rhythm, deliberate density, progressive disclosure, and a single clear focal point per view."
---

# Interface Craft

Raise the structural, spatial, and visual quality of functional interfaces that feel crowded, generic, or overloaded.

## Core Principles

### 1. One Primary Focal Point Per Screen
- Every view must answer in under 2 seconds: **"What is the #1 thing I do or read here?"**
- Never place two competing hero blocks, multiple equal-weight primary CTAs, or marketing walls + operational dashboards + multi-step forms on the same page.
- Subordinate secondary tasks spatially (separate tabs/routes, drawers, or quiet secondary actions).

### 2. Progressive Disclosure Over "Everything on One Page"
- Give each user role and each distinct job its own dedicated view rather than stacking 5–6 sections vertically.
- Separate **reporting**, **tracking**, **regional status browsing**, and **help/how-it-works** so the user sees only what serves their immediate intent.
- Move creation/onboarding forms (e.g., "Add Field Worker" or "Publish Advisory") into clean drawers, collapsible panels, or dedicated sub-views when the primary job of the screen is scanning and operating a directory/list.

### 3. Controlled Hierarchy Vectors
- Establish hierarchy using **whitespace and scale first**, weight second, and accent color last.
- Reserve solid brand fills (`bg-brand-700`) strictly for the single primary action on a view and active navigation indicators. If every badge, card header, and button is saturated blue, nothing stands out.
- Use quiet surface contrast (`#ffffff` cards on `#f6f9fe` / `#f2f7ff` canvas with `1px` crisp borders) instead of heavy shadows or noisy nested boxes.

### 4. Deliberate Density & Spatial Rhythm
- Match density to task intent:
  - **Citizen / Public Portal:** Calm, spacious, low-cognitive-load, generous touch targets, zero administrative clutter.
  - **Department & Field Operations:** Structured, scannable, aligned tabular columns, instant filters, clear workload & dispatch actions.
- Enforce consistent vertical rhythm (`space-y-6` / `space-y-8` between major sections; `gap-3` / `gap-4` inside related groups) so related items cluster naturally by proximity.

### 5. Diagnostic Audit Before Editing
1. Identify sections competing for primary attention on the same page and split or collapse them.
2. Count nested card-inside-card borders; flatten unnecessary wrappers.
3. Verify portal navigation makes the primary audience's home immediate (`/` = Resident Portal) with a clean, unmistakable switcher to secondary portals (`Department Portal` -> including `Field Workers`).
