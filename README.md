# APEX: AFTER DARK

A browser-based 3D street-racing game set in Tashkent, with an Uzbek interface. Built with Three.js, vanilla JavaScript ES modules, and Vite.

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
- `src/world/tracks/tashkent.js` — track data. A new city is a new file like this one
- `src/vehicle/VehicleController.js` — vehicle dynamics: grip, drift, handbrake, nitro
- `src/vehicle/VehicleConfig.js`, `VehicleCatalog.js` — handling values, cars and prices
- `src/race/Collision.js` — walls and car-to-car contact
- `src/race/RivalAI.js` — racing line, corner braking, overtaking
- `src/race/RaceSimulation.js` — fixed-step race: progress, places, finish

Presentation:

- `src/main.js` — connects modules, game states and the frame loop
- `src/world/WorldBuilder.js`, `Landmarks.js`, `Textures.js` — road, city, landmarks, procedural textures
- `src/vehicle/VehicleFactory.js`, `src/race/RivalFleet.js` — car meshes
- `src/camera/`, `src/effects/`, `src/audio/`, `src/graphics/` — camera, smoke and sparks, sound, quality presets
- `src/ui/`, `src/input/`, `src/mobile/`, `src/garage/`, `src/progression/` — HUD and minimap, controls, garage, economy

Drifting refills nitro quickly. Landmarks and streets are stylised, not a map of the real city. Save data stays in the browser.
