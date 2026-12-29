# APEX: AFTER DARK

A browser-based 3D street-racing prototype built with Three.js and Vite.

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

## Source layout

- `index.html` — HTML entry point
- `src/main.js` — current game runtime; retained together for the safe first migration
- `src/styles/` — game styles
- `src/core/` — game lifecycle and shared state
- `src/vehicle/` — vehicle construction and handling
- `src/camera/` — chase and cockpit cameras
- `src/race/` — race flow and AI rivals
- `src/ui/` — menus and HUD
- `src/world/` — Three.js scene and environment

The feature folders are prepared for incremental extraction from `main.js`. This staged approach preserves the working prototype while reducing the risk of changing several tightly coupled gameplay systems at once.
