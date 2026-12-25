# TileFlow figure composer: design

## Intent
Researchers from any field assemble, annotate and caption publication figures. The tool automates the
repetitive parts (layout, lettering, sizing, captions) and keeps figure and caption consistent.

Non-goals: image analysis, plotting (plots are imported as images), accounts, server-side storage.
Anti-goals: field-specific assumptions in the core; output size that depends on the window;
destructive edits to source images; silently losing work.

## Approaches
1. Hard-coded field profiles: simplest; every new field or journal needs a code change.
2. **Profiles as editable data (chosen by the user):** a few built-in, users copy, edit and share them.
   Needs an editor and validation.
3. Plugin system: most flexible; premature while extension points are unknown.

Rendering: own figure model (SVG on screen) rather than a canvas editor library, so that SVG/PDF
export can come from the same description.

## Data model (whole product)
- Project: `version`, figures[], assets[].
- Asset: source file (never modified), name, pixel size. Stage 2 adds metadata fields.
- Figure: name, style, layout tree, panels.
- Style: width (mm), gap (mm), dpi, background, letter style/size (pt)/position/colours.
  A stage 2 profile supplies these defaults plus metadata fields, caption template and checks.
- Layout tree: a panel leaf, or a row/column split of nodes. Rows share a height, columns share a width;
  total height follows from the width. No overlap, no empty space, no distortion.
- Panel: asset, non-destructive crop (aspect, zoom, position). Stage 3 adds annotations stored in
  source-image coordinates, so they survive cropping and re-layout.
- Letters are derived from tree order, never stored.

All data stays in the browser (IndexedDB) and in project files the user saves.

## Stages
1. **Project, layouts, letters, saving** (this spec's detail).
2. Metadata, profiles (with editor), caption generator, GBIF name check, consent and credit fields.
3. Annotations, legends, calibrated scale bars, insets, anonymisation.
4. Pre-submission checks, TIFF, SVG/PDF.

## Stage 1
- Replaces the gallery UI (Row/Packery, sorting, gallery settings); the previous app remains in git history.
- Several figures per project: add, rename, delete, switch.
- Add images (formats the browser can decode). The first batch forms a grid; later ones add a row below.
- Drag a panel onto another: near an edge puts it on that side; in the middle swaps them.
- Templates: one row, grid, large left + stack, large top + row.
- Per panel: crop aspect, zoom, position; remove; effective DPI readout.
- Letters: `A`, `A)`, `(a)`, `a` or none; four corners; size in pt.
- Figure width in mm, gap in mm, DPI, background. PNG export with DPI written into the file.
- Autosave; save and open a `.tileflow` file (zip: project.json + originals). Undo and redo.
- UI in English.

## Failure behaviour
- Unreadable image: skipped and named.
- Invalid project file: rejected with a reason; current work untouched.
- Layout impossible at the chosen width and gap: message instead of a broken figure.
- Export too large for the browser, or autosave failure: visible message.

## Left to the builder
Module layout, component structure, styling.

## Note for stage 2
Project files hold original images including EXIF (possibly GPS). PNG export carries none.
