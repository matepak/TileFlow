# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TileFlow composes publication figures for researchers of any field.
Design: `docs/superpowers/specs/2026-12-25-figure-composer-design.md`.

**Live Demo**: https://tiling.webgrove.pl/

## Commands

```bash
npm start          # Vite dev server (port 3000, app at /tile/)
npm run build      # Type check + production build into build/
npm test           # Vitest
node server.cjs    # Express server (serves landing + React app)
```

## Architecture

TypeScript + React, built with Vite. Node 22+.

- **src/figure/** - pure core, units in mm: `types`, `model` (panel operations), `layout` (row/column tree),
  `compose` (the `Scene` that screen and export share), `appearance` (CSS-like style sheet for marks; a new property must be drawn by all renderers), `annotations` (marks, scale bars; points in source pixels), `profile`, `caption`, `csv`, `checks`, `tiff`, `vector` (raster plan and SVG), `history`, `projectFile`, `storage`
- **src/app/** - React UI: `App` (tabs), `Home`, one `Editor` per open project (`LeftPanel`, `Canvas`, `Toolbar`, inspector); `FigureView` draws the scene in SVG, `renderPng` on canvas (`Shapes.tsx`, `drawShape.ts`, `figure/vector.ts` and `exportPdf.ts` draw the same shapes and must change together)

Source images are never modified; letters are derived from reading order.

## Key Patterns

- `handle*` prefix for event handlers, `on*` for callbacks
- Pure utility functions for testability
- Tests in `__tests__/` folders (Vitest + Testing Library)

## Server Architecture

Express server (server.cjs) serves:
- Landing page at `/`
- React app at `/tile` with client-side routing support
- Static assets from `/tile/static`
