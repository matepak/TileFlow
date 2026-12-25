# Stage 4: pre-submission checks, TIFF, SVG, PDF

## Behaviour
- **Checks**, listed with the caption warnings: resolution of each panel and inset at print size, figure height,
  letter size, missing scale information, width differing from the profile. Limits are profile settings,
  editable; journal values are starting points.
- **TIFF import**: converted to an 8-bit PNG for display and export; the original file is kept in the project.
  Only the first page is read, and the app says so.
- **Export** as PNG, TIFF (LZW, DPI tags), SVG or PDF. In SVG and PDF, text and marks are vectors and
  images are rasters at the figure DPI, never upsampled.
- **Safety**: vector files embed only the cropped area with masks burned into the pixels, so nothing hidden can
  be recovered from them.
- PDF embeds its font (Liberation Sans Bold, OFL), as journals require.
- The size of the exported file is shown.

## Not in this stage
CMYK, 16-bit output, PDF/A or PDF/X conformance.

## Plan
1. `figure/checks.ts`, profile limits. 2. `figure/tiff.ts` encoder. 3. `figure/vector.ts`: raster plan, SVG.
4. `app/exportPdf.ts`, rasterising, TIFF import, export UI.
