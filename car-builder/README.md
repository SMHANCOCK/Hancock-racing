# Hancock Racing Car Builder
A standalone, browser-only garage tool. Open `car-builder/index.html` on GitHub Pages. This does not modify existing game modes or change the live vehicle roster.

## Workflow
1. Add a clear right-facing side profile (prefer transparent PNG or a plain contrasting background with all four tyres visible). Toggle the left-facing option if needed.
2. Upload front/rear/3-quarter pictures as references. A clean front photo can estimate width; rear/3-quarter views are retained for review, not reconstructed automatically.
3. Select the closest body type, set actual vehicle length if known, and click **Fit photo & build model**. The tool estimates a nine-station silhouette, height, and wheelbase/radius if the lower tyre shapes are separable. Busy photos fall back to manual editing.
4. Refine paint, proportions, lights, doors, wheels, roof rails and roof profile. Use the 3D preview or side overlay to inspect.
5. Download a **game model** (`*.hancock-car.json`) or **project + photos** (`*.hancock-project.json`). Reopen a project from the input in the export panel. OBJ for generic 3D tools and transparent PNG for garage card are optional exports.
6. To add a car to the live game, send the project/game JSON to Dot. It supports our original game coordinate convention and paint layers. Bespoke bodywork, traffic/roster compatibility and multiplayer version gates still need review and integration.

All reference files remain in the browser unless you explicitly export and share the project. A clear two-view estimate is not photogrammetry, does not infer hidden details, and should not be treated as an exact replica.

## Mesh integration
Each game pack `hancock.vehicle.v1` has `id`, `vehicle` (name, color, length/width/height, thumb), `faces`, `config` and `triangles`. Faces use the same polygon representation as `rawVehicleFaces` in `vehicle-roster.js`: positions `p` in blueprints (+X forward, +Y upward, +Z side), color `c`, `unlit`, and wheel group. The racing transform is `(-z,y,x)*.89`, as in the existing game. `paint` metadata identifies only paint surfaces and their shade.

```js
import {recolor,createVisual} from './car-builder/model.mjs';
const car = /* load the reviewed hancock.vehicle.v1 JSON */;
const faces = recolor(car.faces, '#cc2222');
const mesh = createVisual(THREE, faces); // Same BufferGeometry vertex colors as existing game.
```
Keep the pack code-owned and validated before including it in the garage, motorway traffic, LAN and online room allowlists. No automatic live updates from untrusted photo uploads.

## Tests
The included tests use the same Three.js module version as the game. In a fresh local checkout:
```sh
curl -fsSL https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js -o /tmp/hancock-three.mjs
THREE_MODULE=/tmp/hancock-three.mjs node car-builder/test.mjs
```
Checks all seven presets, finite mesh bounds, triangle limits, four wheel groups, color-only repaint, OBJ format, and synthetic image silhouette/wheel fitting.
