# TileFlow

A figure editor for research publications. Lay photographs and micrographs out as lettered panels at their
printed size, mark what matters, and copy a caption written from your notes. It runs in the browser, and
images are not uploaded.

**Open it: https://tile.webgrove.pl/**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/landing/editor-dark.webp">
  <img src="public/landing/editor-light.webp" alt="The TileFlow editor with a three-panel figure of fungi">
</picture>

A figure exported from TileFlow (photographs: CC0, from iNaturalist):

![Three panels of fungi with letters, an arrow, an ellipse and a scale bar](public/landing/figure.webp)

## Features

### Layout
- Rows and columns of any depth: drag a panel beside, above or below another, or swap two
- Templates, non-destructive crop, automatic panel letters in several styles
- Width and gap in mm, letter size in pt, effective DPI at print size

### Marks
- Arrows, boxes, ellipses, outlines, filled regions, text and north arrows, with a caption legend
- Calibrated scale bars, one magnified inset per panel, opaque privacy masks
- Colour picker with transparency; optional box behind text
- Thin defaults, presets and a CSS-like style sheet for marks, applied to screen and every export

### Captions and checks
- Image details entered once per image; editable profiles per field or journal, shared as JSON
- Captions copied as rich text, LaTeX or Markdown, plus alt text and a CSV table; CSV import
- Species names checked against GBIF on request (only the name is sent)
- Warnings for resolution, height, text size, scale bars, width, consent and word limits

### Files and editor
- Export to PNG, LZW TIFF, SVG and PDF with an embedded font; vector files carry only cropped, masked images
- TIFF import (first page; used as an 8-bit copy, the original is kept in the project)
- Several projects with several figures each, autosaved in the browser, saved to and opened from `.tileflow` files
- Project tabs, layers and assets, rulers in mm, zoom and pan, keyboard shortcuts, undo and redo
- Light and dark theme, preferences (`Ctrl+,`)

### Limits
- No CMYK, 16-bit output, PDF/A or PDF/X
- Made for a desktop screen; not tested on phones
- Project files contain the original images, including masked areas and camera data

Design notes: [docs/superpowers/specs](docs/superpowers/specs).

## Getting Started

### Installation

```bash
# Clone the repository
git clone https://github.com/matepak/TileFlow.git

# Navigate to the project directory
cd TileFlow

# Install dependencies
npm install

# Start the development server
npm start   # http://localhost:3000/tile/
npm test
```

### Building for Production

```bash
# Create a production build
npm run build

# The build files will be in the 'build' directory
npm run serve   # landing page + app, as in the Docker image
```

## Deployment

The `Dockerfile` builds an image that serves the landing page at `/` and the app at `/tile/` on port 3000.
`deploy/tileflow.container` is the rootless Podman Quadlet used for https://tile.webgrove.pl/ (loopback port
8095, published through a Cloudflare tunnel).

## Technical Details

- **React + TypeScript**, built with **Vite**, tested with **Vitest** (Node.js 22 or newer)
- **SVG** on screen; **Canvas**, **pdf-lib** and own TIFF/SVG writers for export; **utif2** for TIFF import
- Liberation Sans Bold is bundled for PDF export (SIL OFL, `src/assets/fonts`)
- **IndexedDB** autosave, **fflate** for project files

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see [LICENSE](LICENSE).
