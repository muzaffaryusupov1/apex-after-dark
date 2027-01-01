# APEX: AFTER DARK

A browser-based 3D street-racing game set in Urgench, with an Uzbek interface. Built with Three.js, vanilla JavaScript ES modules, and Vite.

## Requirements

- Node.js 18+
- npm

## Development

```bash
npm install
npm run dev
npm test      # physics, collision, AI and full-race tests
```

## Production build

```bash
npm run build
npm run preview
```

Vite outputs the production site to `dist/`. For Vercel, use the Vite preset, `npm run build`, and `dist` as the output directory.

## Source architecture

Simulation has no rendering code, so it runs in Node tests:

- `src/world/Track.js` — track geometry: spline, curvature, road <-> world coordinates
- `src/world/tracks/urgench.js` — the lap, landmarks and signs; `urgench-map.json` holds its streets and buildings
- `tools/textures/build.mjs` — packs the CC0 photo textures and sky from Poly Haven
- `tools/map/build.mjs` — makes that map from OpenStreetMap (© OpenStreetMap contributors, ODbL)
- `src/vehicle/VehicleController.js` — vehicle dynamics: grip, drift, handbrake, nitro
- `src/vehicle/VehicleConfig.js`, `VehicleCatalog.js` — handling values, cars and prices
- `src/vehicle/Tuning.js` — upgrades, paint and prices
- `src/race/LaunchStart.js` — start timing bonus
- `src/race/Collision.js` — walls and car-to-car contact
- `src/race/RivalAI.js` — racing line, corner braking, overtaking
- `src/race/RaceSimulation.js` — fixed-step race: progress, places, finish

Presentation:

- `src/boot.js` — loading screen, then starts `main.js`
- `src/main.js` — connects modules, game states and the frame loop
- `src/world/WorldBuilder.js`, `Landmarks.js`, `Textures.js` — road, city, landmarks, procedural textures
- `src/vehicle/ModelLibrary.js`, `VehicleFactory.js`, `src/race/RivalFleet.js` — car models and meshes
- `src/camera/`, `src/effects/`, `src/audio/`, `src/graphics/` — camera, smoke and sparks, sound, quality presets
- `src/ui/`, `src/input/`, `src/mobile/`, `src/garage/`, `src/progression/` — HUD and minimap, controls, garage, economy

Drifting refills nitro quickly. Landmarks and streets are stylised, not a map of the real city. Save data stays in the browser.

## Car models

`public/models/*.glb` are generated from downloaded models: badges removed, simplified, repainted, wheels separated.

1. Put the original GLB in `assets/source-models/` (not committed; see the links below).
2. Describe its materials and wheels in `CARS` in `tools/models/build.mjs`.
3. Run `cd tools/models && npm install && npm run build`.
4. Add the car to `src/vehicle/VehicleCatalog.js` with `model: '<file name>'`, and credit the author here and in the settings panel in `index.html`.

All three are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and were modified as described above:

- `nexia.glb` — ["Daewoo - Nexia\\Cielo"](https://sketchfab.com/3d-models/daewoo-nexiacielo-90006f59fd594d2b95f1469f651491f1) by sMoKi
- `damas.glb` — ["Daewoo Damas 1"](https://sketchfab.com/3d-models/daewoo-damas-1-bf0bdb9b48e74bed9771c2f25f137f1e) by ItsDiyor
- `lacetti.glb` — ["Lacetti"](https://sketchfab.com/3d-models/lacetti-d3c32dfa9aea435b838a907394e4f0d2) by uzb_rx7

## Race modes and sounds

- `src/race/RaceModes.js` lists every mode: rivals, laps, rewards and medal limits. The menu, HUD and results read from it.
- `src/race/DriftScore.js` and `src/race/Ghost.js` hold the drift points and the time trial ghost; `src/progression/Records.js` stores best results.
- `src/audio/EngineProfiles.js` describes each engine; the sound itself is synthesised.
- `public/sounds` is built by `sh tools/sounds/build.sh` (needs ffmpeg) from CC0 recordings on Freesound: [tyres](https://freesound.org/people/audible-edge/sounds/71738/) by audible-edge, [crash](https://freesound.org/people/squareal/sounds/237375/) by squareal, [hit](https://freesound.org/people/dslrguide/sounds/321482/) by dslrguide. The originals go to `assets/source-sounds` as `tire-squeal.wav`, `crash-heavy.wav` and `hit-light.wav` (not committed).
