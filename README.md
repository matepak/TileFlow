# TileFlow

TileFlow composes publication figures from photographs, drawings and plots.

![TileFlow](tileflow.png)

App is available at https://tiling.webgrove.pl/


## Features

- **Editor like a design tool**: recent projects with thumbnails, project tabs, layers and assets, canvas with rulers in mm, zoom and pan, floating toolbar with keyboard shortcuts, light and dark theme
- **Figure layouts**: rows and columns of any depth; drag a panel beside, above or below another, or swap two
- **Templates**: one row, grid, large left, large top
- **Non-destructive crop** per panel, with the effective DPI at print size
- **Automatic panel letters** in several styles
- **Physical size**: width and gap in mm, letter size in pt
- **Preferences** (`Ctrl+,`): theme, rulers, export format, defaults for new projects, author credit
- **Colours**: full picker with transparency for letters, marks, scale bar and inset frame; optional box behind text annotations
- **Appearance of marks**: thin defaults, presets and a CSS-like style sheet (stroke, halo, opacity, dash, arrow head, fill, text size) applied to screen and every export
- **Export**: PNG, LZW TIFF, SVG and PDF with an embedded font; vector files carry only cropped, masked images
- **TIFF import** (first page; shown and exported from an 8-bit copy, original kept in the project)
- **Pre-submission checks**: resolution, height, text size, scale bars and width against the profile
- **Several figures per project**, autosaved in the browser, saved to and opened from `.tileflow` files
- **Undo and redo**
- **Image details and profiles**: editable fields, caption template and limits per field or journal, shared as JSON
- **Captions**: built from panel letters and image details; copy for Word, LaTeX or Markdown, plus alt text and a CSV table
- **CSV import** of image details, matched by file name
- **GBIF name check** on request (only the name is sent)
- **Consent and word-limit warnings**
- **Annotations**: arrows, boxes, ellipses, outlines, filled regions, text and north arrow, with a caption legend
- **Calibrated scale bars**, one magnified inset per panel, and opaque privacy masks

Images stay on your computer. Design and roadmap: [docs/superpowers/specs](docs/superpowers/specs).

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

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- All contributors who have helped shape TileFlow
- The React community for providing excellent tools and resources