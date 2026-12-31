# Dunsfold visual enhancement

Visual-only scenery update to `topgear-track.js`, including mild Dunsfold-specific warm key light and cooler fill adjustments in the existing lighting setup, integrated over v19.172. The original track layout, lap/sector progression, route guide and obstacle coordinates remain unchanged. No new image downloads or external runtime dependencies. All textures are deterministic procedural artwork.

- Warm, weathered runway tarmac with multi-octave noise, small aggregate detail and contraction cracks. Painted lines have subtle weathering.
- Mown green grass, irregular layered Surrey farmland and textured woodland hedgerows with irregular leafy silhouettes and small visible trunks (one alpha-tested crossed-quad instance batch, replacing the distant geometry).
- Blue gradient panoramic sky with soft sunlit/shaded cumulus clouds, baked into one texture rather than dynamic clouds.
- Soft ground shading beneath trees, tyres, hangars and aircraft. One instanced transparent batch. Pitched hangar roofs and corrugated cladding; smoother jumbo fuselage and engine materials.
- No postprocessing, shadow map pass, dynamic reflection pass, physics edits or changes to adaptive rendering.

## Verification

Chrome/SwiftShader screenshot fixture opens actual main game at 844×390 mobile using local sources, runs Dunsfold Time Trial and captures the same camera positions before and after. Median CPU submission time of eight warmed renderer.render calls; this is *not* physical-device GPU render time or a 60 FPS guarantee.

| Camera | Draw calls before / after | Triangles before / after | CPU submit before / after (ms) |
|---|---:|---:|---:|
| Runway | 124 / 130 | 30,405 / 23,651 | 0.6 / 0.6 |
| Aircraft | 89 / 94 | 35,268 / 28,550 | 0.6 / 0.5 |
| Hammerhead | 26 / 28 | 25,392 / 18,674 | 0.2 / 0.2 |
| Aerial | 305 / 311 | 118,724 / 111,952 | 1.3 / 0.8 |

All three `topgear-track.test.mjs` cases pass (registered UK figure-eight continuity, AI navigation and standalone online relay/legacy capability). Actual in-engine legal lap traversal counted one lap before and after with identical maximum projection step 0.003333. Actual WebGL screenshots completed without page errors. Physical mobile frame rate remains to be checked.

## v19.174 corrective pass

The v19.173 hill ellipse encroached onto Hammerhead and the runway. The
flat inner ring now uses a fourth-power rounded rectangle (400 × 270),
enclosing every paved surface without changing terrain mesh density or
collision geometry. Actual terrain-to-pavement raycasts: 1,565 obstructed
of 20,963 before, zero after. The entire racing corridor and runway aprons
remain flat.

Kerb ribbons and course boundary stripes no longer cross adjacent
driving lanes or the other figure-eight leg. Chicago and Bentley use clear
outer kerbs; folded inside segments at tight bends are omitted. Five
golden on-road arrows share one instanced mesh and follow only the active
corner through the tarmac junction. Existing neon signs, route, grass
runoff, cone/tyre collision footprints and lap validation are retained.
