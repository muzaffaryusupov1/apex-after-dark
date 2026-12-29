# APEX: AFTER DARK

A browser-based 3D street-racing prototype built with Three.js, vanilla JavaScript ES modules, and Vite.

## Requirements

- Node.js 18+
- npm

## Development

```bash
npm install
npm run dev
```

## Production build

```bash
npm run build
npm run preview
```

Vite outputs the production site to `dist/`. For Vercel, use the Vite preset, `npm run build`, and `dist` as the output directory.

## Source architecture

- `index.html` — HTML entry point and HUD/menu markup
- `src/main.js` — application composition, game loop, and high-level game flow
- `src/world/WorldBuilder.js` — Three.js scene, road, lighting, and roadside environment composition
- `src/world/RoadsideEnvironment.js` — modular roadside building silhouettes, lit windows, and rooftop details
- `src/vehicle/VehicleCatalog.js` — vehicle catalog, prices, stats, and individual handling presets
- `src/progression/EconomyManager.js` — persistent credits, race payouts, vehicle ownership, and selected vehicle save data
- `src/audio/AudioManager.js` — procedural engine, wind, tire, boost, UI, countdown, and finish audio
- `src/graphics/GraphicsManager.js` — saved Low/Medium/High renderer and shadow quality presets
- `src/vehicle/VehicleFactory.js` — player car mesh construction and vehicle switching
- `src/vehicle/VehicleConfig.js` — centralized vehicle tuning values
- `src/vehicle/VehicleController.js` — acceleration, braking, steering, grip, drift, and boost physics
- `src/input/InputManager.js` — keyboard and touch controls
- `src/camera/CameraController.js` — chase and cockpit camera behavior
- `src/race/RaceManager.js` — rival car creation, AI progression, standings, and finish gate
- `src/ui/UIManager.js` — overlay, camera labels, and race HUD updates
- `src/garage/GarageScene.js` — dedicated 3D showroom and vehicle preview
- `src/styles/style.css` — game interface styling
- `src/core/` — reserved for future game lifecycle/state modules

The garage includes a persistent vehicle shop and race-reward economy. Audio uses the Web Audio API to generate prototype engine, tire, wind, boost, and interface sounds; master volume and Low/Medium/High graphics quality are adjustable and saved locally. Graphics presets control renderer pixel ratio and directional shadow quality. The starter car is free; additional cars are unlocked with credits earned from race placements. Save data is stored locally in the browser. The road scene now uses reusable segment-attached roadside building details so the environment moves with the looping road.

The project uses Three.js directly; React is not part of the runtime. `main.js` intentionally remains the composition layer that connects these modules and coordinates the current gameplay loop.
