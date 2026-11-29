# Wireframe extraction report

## Delivered mapping

| Page | Scene | Vector paths | Graph vertices | Graph edges | Local contrast captured* |
|---|---|---:|---:|---:|---:|
| Home | Alpine Peaks | 4,820 | 11,283 | 12,400 | 97.28% |
| Experiences | Canal City (Bruges) | 3,651 | 8,882 | 9,405 | 97.72% |
| Projects | Crater Lake | 5,862 | 12,027 | 13,494 | 99.23% |
| Contact | Matterhorn Village | 4,134 | 9,543 | 10,485 | 95.21% |

\* “Local contrast captured” is a pipeline diagnostic: the share of positive high-frequency image contrast above the noise floor that lies in or immediately beside the retained line mask. It is not a claim of semantic or geometric accuracy.

## Method

The same image-led process was used for all four references:

1. Estimate the slowly varying dark background with a Gaussian blur.
2. Measure positive per-channel local contrast to reveal faint colored wires.
3. Use hysteresis thresholds so weak line pixels survive only when connected to a stronger ridge.
4. Thin the retained ridges to one-pixel centerlines.
5. Trace connected centerlines into polylines, then simplify conservatively at 0.72 pixel tolerance.
6. Sample each path color from the corresponding source pixels.
7. Convert the traced polylines into transparent SVG paths and normalized vertex/edge graphs.

No buildings, terrain, trees, bridges, boats, or other semantic geometry were added by hand.

## Bruges validation

Bruges was used as the extraction baseline because it combines architecture, irregular rooflines, a tree, multiple bridge arches, a boat, and reflection strokes. The validation image shows the original, detected centerlines, and extracted-vector render side by side. The major composition and distinctive features remain aligned because the vector paths are traced from source pixels rather than reconstructed from scene descriptions.

## Preview behavior

`preview.html` is self-contained and can be opened directly. It includes:

- Direct controls for Home, Experiences, Projects, and Contact.
- Arrow-key scene navigation.
- Optional automatic cycling.
- A subtle grouped opacity pulse and sub-pixel drift for ambient motion.
- Crossfade/scale transitions between different scene topologies.
- Reduced-motion support.

## Limitations

- The sources are flattened 2D raster projections. The assets do not recover 3D depth, occlusion, camera data, or hidden surfaces.
- Intersections are pixel-adjacency junctions, not semantic 3D vertices. Lines that merely cross in the image may appear connected in the graph.
- Extremely faint strokes at the background-noise level may be omitted; isolated texture or compression ridges can occasionally survive as short paths.
- Sampled SVG colors come from already composited raster pixels. Original pre-compositing stroke colors and alpha values cannot be separated.
- Curves are represented as short straight polyline segments. The 0.72-pixel simplification is intentionally conservative but is not mathematically identical to the antialiased raster contour.
- The preview transition is a direct visual crossfade with slight scale, not a one-to-one topology morph. A true morph would require inventing correspondence between unrelated edges, which would conflict with the no-invented-geometry constraint.
- The SVG backgrounds are transparent. The preview recreates a compatible dark field, not the source image’s exact textured background.

## Graph schema

Each JSON file contains:

- `source`: original filename, dimensions, and SHA-256.
- `coordinates`: normalization and origin details.
- `extraction`: thresholds and simplification settings.
- `vertices`: stable integer IDs plus normalized (`x`, `y`) and source-pixel (`px`, `py`) coordinates.
- `edges`: source/target vertex IDs, originating traced path, segment index, sampled color, and opacity.

The normalized coordinates allow the graph to scale independently of the original raster resolution.
