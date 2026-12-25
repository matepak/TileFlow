# Editor UI in the style of design tools

Reference: the user's OpenPencil screenshots (editor and file browser). Behaviour of figures is unchanged.

- **Home**: recent projects with thumbnails, search, new, open file, delete.
- **Tabs**: home plus open projects; each keeps its undo history while open.
- **Left panel**: File (figures, layers) and Assets (project images, reusable as panels).
- **Canvas**: dark, rulers in mm, wheel pan, Ctrl+wheel zoom, hand tool or Space to drag, Shift+1 fit.
- **Toolbar**: floating at the bottom, icons with names, V H A R O T shortcuts.
- **Right panel**: Export; tabs Design (selection, else figure), Image (details), Caption.
- **Storage**: many projects in IndexedDB sharing images; the single autosave of earlier versions
  becomes the first project. Pending changes are written when a tab closes or the page hides.

Not included: cloud, rooms, collaboration, light theme.
