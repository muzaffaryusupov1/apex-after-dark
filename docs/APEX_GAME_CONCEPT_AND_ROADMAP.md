# APEX: AFTER DARK — Game Concept & Technical Roadmap

**Document status:** v1.0 — direction approved  
**Project type:** Browser-based 3D street racing game  
**Current source:** `apex_after_dark_v3_handling.html`  
**Technology baseline:** Three.js 0.160.0, JavaScript ES modules, HTML/CSS

## 1. Approved creative direction

- **Genre:** Night-time street racing.
- **Driving model:** Simcade — accessible arcade controls with readable vehicle weight, grip, braking, traction loss and recoverable slides.
- **Camera:** Both third-person chase and cockpit. The player can switch between them during gameplay.
- **Initial release scope:** Single-player.
- **Opponents:** AI-controlled racers in race modes.
- **Not in MVP:** Open world, online multiplayer, complex traffic simulation, licensed real-world cars or brands.

### High-level fantasy

The player enters an underground night-racing scene, competes in events, earns rewards, unlocks cars and improves vehicle performance. The atmosphere is nocturnal and cinematic, but the driving and race readability always take priority over visual effects.

## 2. Core gameplay loop

1. Enter the garage and select an available car.
2. Choose an event.
3. Race against AI opponents or set a time-trial record.
4. Receive results and rewards.
5. Unlock or upgrade cars.
6. Enter a more challenging event.

## 3. Planned game modes

| Mode | Description | Priority |
|---|---|---|
| Quick Race | Short race against AI opponents | MVP |
| Time Trial | Beat a target time / personal best | Post-MVP |
| Free Drive | Practice driving without race pressure | Post-MVP |
| Career | Event progression, rewards and unlocks | Later |
| Multiplayer | Online competition | Out of current scope |

The first playable milestone is a complete Quick Race on a temporary test course. The current endless night-drive prototype remains a handling testbed until race flow is ready.

## 4. Technical development roadmap

### Phase 0 — Stabilize the prototype
- Preserve the current HTML prototype and Git history.
- Verify start, restart, keyboard input, mobile steering and resize behavior.
- Record known bugs and establish a repeatable test checklist.
- Avoid adding map art or new environments during this phase.

**Exit criteria:** The prototype starts and restarts reliably; controls do not get stuck; no console-breaking runtime errors are present.

### Phase 1 — Vehicle controller (highest priority)
- Separate vehicle state and update logic from UI and rendering.
- Implement throttle, service brake, reverse and speed limits.
- Improve steering response across low, medium and high speeds.
- Implement grip, traction loss, handbrake drift and recovery.
- Add boost with clear charge / consumption / recharge behavior.
- Add wheel rotation, steering angle visuals and basic suspension/body response.
- Tune handling using a temporary flat test area and repeatable maneuvers.

**Exit criteria:** The car feels predictable, controllable and fun; braking, reversing, drifting and recovery all work consistently.

### Phase 2 — Camera system
- Third-person chase camera with smooth follow and collision-aware positioning where feasible.
- Cockpit camera anchored inside the vehicle.
- A single camera-switch input (suggested: C).
- Camera-specific field of view and smoothing.
- Preserve steering visibility and horizon stability.

**Exit criteria:** Both views are usable during driving and can be switched without a camera jump or control disruption.

### Phase 3 — Game flow and UI
- Main menu: Play, Garage, Settings, Credits.
- Pause menu: Resume, Restart, Settings, Main Menu.
- Settings: volume, camera sensitivity / smoothing, graphics quality and control hints.
- Race countdown: 3, 2, 1, GO.
- Race HUD: speed, position, lap, timer, boost and current objective.
- Results screen: finishing position, time and reward placeholder.

**Exit criteria:** A player can launch the game, start a session, pause, restart and return to the menu without refreshing the page.

### Phase 4 — Race mechanics and AI
- Define a race route using ordered checkpoints.
- Detect checkpoint progression and prevent shortcut exploits.
- Add lap counting, start/finish logic and race completion.
- Add a small number of AI opponents.
- Start with waypoint-following AI; tune speed and cornering before adding advanced overtaking.
- Add position tracking and finish order.

**Exit criteria:** A complete race can be started and finished against AI, with correct checkpoint, lap and result tracking.

### Phase 5 — Garage and progression
- Car selection data model.
- Vehicle stats: acceleration, top speed, braking, handling and grip.
- Upgrade categories and simple tuning effects.
- Currency and event rewards.
- Save progression locally for the first browser release.

**Exit criteria:** Race results affect progression, and selected cars / upgrades persist across reloads.

### Phase 6 — Content and presentation
Only after the core loop works:
- Build a small set of distinct race routes, not an open world.
- Add night-time street atmosphere, lighting, signs and roadside detail.
- Add engine, tire, boost, UI and race-start audio.
- Add visual polish, optimized shadows and quality settings.
- Test performance on target desktop and mobile browsers before deciding support scope.

### Phase 7 — Release readiness
- Test keyboard and touch input.
- Test multiple screen sizes and aspect ratios.
- Validate save/load and reset behavior.
- Add loading / error states and a basic credits screen.
- Profile frame rate and memory usage.
- Fix high-impact bugs before adding new features.

## 5. Proposed code architecture

Keep the current project runnable while gradually extracting responsibilities into modules. Do not rewrite the entire prototype in one step.

Suggested structure when modularization begins:

```text
apex-after-dark/
├── index.html
├── src/
│   ├── main.js
│   ├── core/
│   │   ├── Game.js
│   │   ├── InputManager.js
│   │   └── GameState.js
│   ├── vehicle/
│   │   ├── Vehicle.js
│   │   ├── VehicleController.js
│   │   └── VehicleConfig.js
│   ├── camera/
│   │   └── CameraController.js
│   ├── race/
│   │   ├── RaceManager.js
│   │   ├── Checkpoint.js
│   │   └── RaceResults.js
│   ├── ai/
│   │   └── RacerAI.js
│   ├── ui/
│   │   ├── MainMenu.js
│   │   ├── HUD.js
│   │   └── PauseMenu.js
│   └── systems/
│       └── AudioManager.js
└── styles/
    └── main.css
```

This is a target structure, not a requirement to create all files immediately. Extract modules only when the related feature is being implemented. Keep a stable playable version at each milestone.

## 6. Development rules

1. Mechanics before map art.
2. One meaningful feature or bug fix per iteration.
3. Preserve the current working behavior unless a change is intentional.
4. Test every change in the browser before calling it complete.
5. Do not claim a feature works until it has been tested.
6. Prefer small, reviewable Git commits.
7. Do not introduce multiplayer or open-world scope into the MVP.
8. Keep controls configurable where practical.

## 7. Immediate next task

**Phase 0: Stabilize and inspect the existing v0.3 prototype.**

First run the current file in a browser and test:
- Start Engine and restart (R).
- Acceleration, braking and steering at low / high speed.
- Handbrake drift and recovery.
- Boost behavior.
- Road boundary behavior.
- Mobile steering buttons and window resize.
- Browser console errors.

Record the results before changing vehicle physics. After this baseline, begin Phase 1 with a focused vehicle-controller improvement.
