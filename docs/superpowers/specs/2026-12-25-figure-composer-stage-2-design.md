# Stage 2: metadata, profiles, captions

Refines the composer design. Enter data once per image; figure and caption stay consistent.

## Behaviour
- **Profile** (one per project, stored inside it): fields, style defaults (width, DPI, letter style and size),
  caption template, title and legend word limits. Built in: General, Natural history, Ethnobiology,
  Archaeology. Editable in the app; exported/imported as JSON; can be kept in this browser for reuse.
  Built-in journal numbers are starting points that the author checks.
- Choosing a profile applies its style to every figure (undoable).
- **Image details**: the profile's fields, per image, shared by all panels using it. Values of fields a
  profile does not have are kept. CSV import matches rows by file name; the panel table can be copied as CSV.
- **Caption**: `name. title: A panel; B panel. note credits`. Template syntax: `{field}`, `[optional part]`
  (dropped when a field in it is empty), `*italic*`. Typed values are never read as syntax.
  Copy as rich text, LaTeX, Markdown; plain alt text.
- **GBIF check** on taxon fields, only on request; it sends the name alone, shows match type and kingdom,
  and changes nothing until the author accepts.
- **Warnings**: missing required fields, consent not recorded or refused, title or legend too long.
  Export asks for confirmation when consent is refused or missing.
- Stage 1 projects (autosaved or files) open unchanged and get the General profile.

## Not in this stage
Reading EXIF, removing EXIF from project files, DPI and height checks, localisation.

## Plan
1. `figure/profile.ts`: types, built-ins, `parseProfile`; `upgradeProject`.
2. `figure/caption.ts`: `renderTemplate`, `buildCaption`, `toHtml/toLatex/toMarkdown/toPlain`, `checkFigure`.
3. `figure/csv.ts`: `parseCsv`, `toCsv`, `importMetadata`.
4. UI: profile picker and editor, image details with GBIF check, caption panel.
