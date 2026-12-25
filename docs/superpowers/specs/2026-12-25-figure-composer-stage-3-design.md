# Stage 3: annotations, scale bars, insets, anonymisation

## Behaviour
- Tools above the figure: select, arrow, box, ellipse, outline and filled region (freehand), text, north arrow,
  calibrate, mask, inset. Drawing starts in the panel under the pointer.
- Annotations are stored in source-image pixels, so they survive cropping and re-layout; line width and text
  size are in pt at print size. Colours are a colour-blind safe set; lines carry a contrasting halo.
- Select tool: drag an annotation to move it; Delete removes it. Each has a colour and a meaning.
- The meanings build a legend in the caption; unexplained or cropped-away marks raise warnings.
- **Calibration** belongs to the image: draw a known length or type the pixel size. A panel scale bar
  (rounded length, corner, labelled or mute) is then exact; the caption lists bar lengths.
- **Inset**: one per panel, a marked region shown enlarged in a corner.
- **Masks** belong to the image, so they apply in every panel and inset: opaque boxes, not blur.
  The caption states that parts were masked. Project files keep unmasked originals; saving says so.
- Older projects open unchanged.

## Not in this stage
Editing single end points, brackets, rotated text, more than one inset per panel, scale bars inside insets.

## Plan
1. `figure/annotations.ts`: types, shapes, units, scale bar, legend. 2. `compose`: per-panel shapes.
3. Caption, warnings, persistence. 4. Tools, inspector, both renderers.
