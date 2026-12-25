# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TileFlow is a React-based image gallery application with advanced tiling and layout capabilities. It provides an interactive, responsive image grid system with two layout modes (Row-based and Packery masonry), customizable labels, intelligent sorting, and high-quality canvas export.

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

- **components/ImageGallery.tsx** - state hub: images, settings, layout type. Sorted order is derived, never stored.
- **components/RowDisplay.tsx** - renders the `Scene` computed by `utils/layoutCalculator.ts`
- **components/PackeryDisplay.tsx** - masonry layout owned by Packery (`hooks/usePackery.ts`); dragging writes the order back and switches sorting to `none`
- **utils/exportImage.ts** - draws a `Scene` to PNG at a physical width (mm) and DPI, with a pHYs chunk
- **utils/configUtils.ts** - save/load settings as JSON, validated against the defaults

Image objects hold only source data (`types.ts`); positions live in the `Scene`.

## Key Patterns

- `handle*` prefix for event handlers, `on*` for callbacks
- Pure utility functions for testability
- Tests in `__tests__/` folders (Vitest + Testing Library)

## Server Architecture

Express server (server.cjs) serves:
- Landing page at `/`
- React app at `/tile` with client-side routing support
- Static assets from `/tile/static`
