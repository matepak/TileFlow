# Figure composer stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Compose lettered, freely arranged figures at a physical size, with saving and undo.
**Architecture:** Pure model and layout in `src/figure/`; `composeFigure` yields one scene in mm that
the SVG view and the PNG export both draw.
**Tech Stack:** React, TypeScript, Vite, Vitest, fflate (project files), fake-indexeddb (tests).
**Spec:** docs/superpowers/specs/2026-12-25-figure-composer-design.md

## Global Constraints
Node 22+. Source images never modified. Nothing leaves the browser. English UI. Model units are mm.

## Review Focus
Gap/width that makes a row impossible; corrupt or inconsistent project file; removing the last panel;
dropping a panel onto itself; autosave overwriting stored work before it has loaded.

## Tasks (each: failing test, implement, pass)
- [ ] 1. `figure/types.ts`, `layout.ts`: `layoutTree(node, aspectOf, width, gap): {rects, height} | null`.
- [ ] 2. `figure/model.ts`: `addPanels`, `removePanel`, `movePanel(figure, id, targetId, zone)`, `applyTemplate`, `panelOrder`.
- [ ] 3. `figure/compose.ts`: `cropRect`, `letterFor`, `composeFigure(figure, assets, measure): Scene | null`, `hitTest`.
- [ ] 4. `figure/projectFile.ts`, `storage.ts`, `history.ts`.
- [ ] 5. UI (`App`, `FigureView`, `Sidebar`), `renderPng.ts`; remove the gallery code; component tests.
- [ ] 6. README/CLAUDE.md, build, browser and Docker verification.
