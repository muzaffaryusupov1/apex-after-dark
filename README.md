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
- `src/world/WorldBuilder.js` — Three.js scene, road, lighting, and roadside environment
- `src/vehicle/VehicleCatalog.js` — three starter vehicles, stats, and individual handling presets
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

The project uses Three.js directly; React is not part of the runtime. `main.js` intentionally remains the composition layer that connects these modules and coordinates the current gameplay loop.
