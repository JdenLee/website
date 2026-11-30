# Wireframe scene transitions

Open `preview.html` and select any scene. The outgoing lines reshape into the selected scene in roughly 1.1 seconds. Ambient motion starts off in the preview so you can see the scene change clearly.

The renderer matches nearby segments by position, orientation, and length. Matched endpoints travel to their target positions. Extra lines contract to a point or extend from one. Every segment finishes at the destination artwork's original traced coordinates and color. The correspondence is temporary and derived from the two 2D images.

## Website integration

Use the four route mappings in `manifest.json`. Serve each scene's vertex/edge JSON and use the matching SVG for static fallback. Load `wireframe-renderer.js` as a browser script. Mount a single canvas behind the page content and size the canvas via CSS.

```js
const renderer = window.WireframeRenderer.mount(canvas);
renderer.setAmbient(false);

// Use on first load and whenever the active section changes.
renderer.setScene(routeKey, loadedGraph);
```

Route changes should call `setScene` as soon as the selected graph is available. Keep the current canvas visible while loading and verify the section is still active before applying an asynchronous response. An interrupted morph starts from the last frame already on screen. Keep the same canvas mounted across navigation and call `destroy()` on unmount.

To enable the subtle in-scene loop separately, call `setAmbient(true)`. Visitors who prefer reduced motion get an immediate switch and static wires.

The SVGs and JSON are the cleaned traces from the four reference PNGs. Pixel-grid steps and short spurs were reduced during tracing. Some source bends and ambiguous 2D junctions remain.
