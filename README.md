# traffic_simulation-
A Three.js-based interactive 3D simulation of a busy Indian marketplace featuring dynamic traffic, pedestrian movement, traffic signals, collision avoidance, realistic road conditions, and day/night environments.

# Busy Intersection — 3D Indian Marketplace Traffic Simulation

A browser-based 3D simulation of a busy Indian marketplace street and road junction. The scene is built procedurally with **Three.js** and runs in the browser using **Vite**.

The project brings together a detailed street environment, moving vehicles, pedestrians, traffic signals, and a day/night lighting mode. It is intended as a visual simulation and learning project—not as a calibrated traffic-engineering or real-world traffic-prediction system.

> **Start here:** This README explains the project at a high level. If you are new to the code, continue with [`docs/code-explanation.md`](docs/code-explanation.md).

## Contents

- [Project overview](#project-overview)
- [What the simulation contains](#what-the-simulation-contains)
- [Technologies](#technologies)
- [How the project works](#how-the-project-works)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Controls](#controls)
- [Beginner learning path](#beginner-learning-path)
- [Important implementation notes](#important-implementation-notes)
- [Possible future improvements](#possible-future-improvements)

## Project overview

The project creates a 3D marketplace environment around a road intersection. Instead of loading a pre-made 3D city model, much of the environment is generated in JavaScript using Three.js geometries, materials, textures, and repeated objects.

The simulation includes two intersecting traffic directions:

- A market street approaching the junction.
- A cross road carrying traffic in both directions.

Vehicles move along defined lanes. Traffic lights alternate the right of way between the two road directions. Pedestrians move along the market street, travel in groups, use a simple walking graph near the junction, and include a separate group of jaywalkers that deliberately do not obey the pedestrian signal.

## What the simulation contains

| Area | What is implemented |
|---|---|
| 3D scene | Three.js scene, perspective camera, WebGL renderer, fog, hemisphere light and directional sunlight |
| Marketplace | Procedurally created shop rows, building facades, signs, banners, shutters, window textures, stalls and overhead wires |
| Road surface | Road markings, zebra crossings, stop lines, rough asphalt, potholes, puddles and broken asphalt pieces |
| Vehicles | Cars, taxis, auto-rickshaws, bikes, vans and trucks |
| Vehicle movement | Lane-based movement, acceleration/braking, following distance, traffic-light stopping, junction-clearance checks and slowing near potholes |
| Pedestrians | Individual walkers, families, friends, couples, children, junction crossers and jaywalkers |
| Pedestrian movement | Walking animation, group following, personal-space avoidance, obstacle avoidance and vehicle avoidance |
| Traffic signals | Alternating signal phases for the market-street direction and cross-road direction |
| Lighting | Day/night toggle, street lights, vehicle lights and emissive shop/sign materials |
| Camera | OrbitControls, street navigation using the mouse wheel and W/S or arrow keys |

## Technologies

- **JavaScript (ES modules):** simulation logic and procedural scene creation.
- **Three.js:** 3D objects, materials, lights, camera, rendering and animation.
- **WebGL:** browser graphics rendering through Three.js.
- **OrbitControls:** camera orbit and pan interaction.
- **HTML:** page structure and HUD.
- **CSS:** full-screen canvas and HUD styling.
- **Vite:** local development server and production build tooling.

The project package metadata previously shared identifies the package as `busy-street`, uses Three.js `^0.187.0`, and includes Vite scripts named `dev`, `build` and `preview`. Check your current `package.json` for the exact installed dependency versions before publishing.

## How the project works

At a high level:

1. `index.html` creates the page and loads the JavaScript entry point.
2. `src/main.js` imports Three.js, OrbitControls and the stylesheet.
3. The script creates the renderer, scene, camera and lights.
4. It procedurally builds the roads, shops, stalls, signs, street furniture, vehicles and pedestrians.
5. The simulation update functions calculate signal phases, vehicle movement and pedestrian movement.
6. The animation loop repeatedly updates the scene and asks Three.js to render the next frame.

See [`docs/architecture.md`](docs/architecture.md) for a diagram and [`docs/code-explanation.md`](docs/code-explanation.md) for a guided tour of the source.

## Project structure

The project files shared for this project were:

```text
busy-street/
├── index.html
├── package.json
├── src/
│   ├── main.js
│   └── style.css
└── docs/
    ├── architecture.md
    ├── code-explanation.md
    └── features.md
```

The `docs/` files in this documentation bundle are new documentation files. Add them to your project. A `screenshots/` folder is also useful once you capture images from your own running simulation.

## Run it locally

You need Node.js and npm installed.

```bash
# 1. Clone your repository
git clone YOUR_GITHUB_REPOSITORY_URL

# 2. Enter the project directory
cd busy-street

# 3. Install dependencies
npm install

# 4. Start the Vite development server
npm run dev
```

Vite prints a local URL in the terminal (commonly `http://localhost:5173`). Open that URL in your browser.

To create and preview a production build:

```bash
npm run build
npm run preview
```

If the folder name in your repository is different, use that folder name in the `cd` command.

## Controls

The JavaScript implementation provides these interactions:

| Input | Action |
|---|---|
| Drag with the mouse | Orbit the camera using OrbitControls |
| Right-drag | Pan the camera, if supported by the active OrbitControls configuration |
| Mouse wheel | Move along the street |
| Shift + mouse wheel or Ctrl + mouse wheel | Change camera distance (zoom) |
| W or Up Arrow | Move forward along the street |
| S or Down Arrow | Move backward along the street |
| N | Toggle night/day |
| Click the Night/Day button | Toggle night/day |

**Small UI/code note:** The HUD text in the shared HTML says “Scroll: zoom”, but `main.js` intercepts ordinary wheel scrolling and uses it to travel along the street. Use Shift or Ctrl with the wheel to change camera distance. Update the HUD wording if you want the on-screen instructions to match the actual behavior.

The JavaScript also looks for optional elements with IDs `goStart` and `goJunction`. Those camera preset listeners only work if matching buttons are added to `index.html`; the HTML shared earlier showed the Night button but did not show those two preset buttons.

## Beginner learning path

If you are new to Three.js, read the project in this order:

1. **HTML entry point:** understand how the browser loads `/src/main.js`.
2. **Renderer, scene and camera:** learn how a 3D world is displayed.
3. **Geometry and materials:** see how roads, buildings, vehicles and people are assembled.
4. **Procedural generation:** understand how loops and random values create variety.
5. **Traffic signals:** follow the signal phase array and timer.
6. **Vehicle update:** see how lane position, speed and stopping distance are updated.
7. **Pedestrian update:** see how target movement and avoidance forces are combined.
8. **Animation loop:** understand how all moving parts are updated every frame.

A short glossary is included in [`docs/code-explanation.md`](docs/code-explanation.md).

## Important implementation notes

- The scene is generated with code; it is not a GIS-accurate model of a specific real-world intersection.
- Vehicle and pedestrian behavior is rule-based. It is not trained using machine learning.
- The vehicle and pedestrian avoidance logic uses local distance checks and steering/braking adjustments. It should be described as heuristic simulation logic, not a guarantee of physically perfect collision-free behavior.
- Jaywalkers are intentionally included and ignore the pedestrian signal.
- The number of vehicles, pedestrians and road details can affect performance. The settings near the beginning of `src/main.js` are intended to be adjusted when the simulation runs slowly.
- The code uses random choices for many colors, building details and starting positions. The exact scene can vary between page loads.

## Possible future improvements

- Add screenshots and a short GIF of the running simulation.
- Add a visible legend explaining traffic-light phases.
- Add pause, resume and simulation-speed controls.
- Add sliders for vehicle and pedestrian density.
- Separate the large `main.js` file into modules for environment, vehicles, pedestrians, signals and controls.
- Add performance monitoring and quality settings.
- Add automated tests for signal transitions and movement rules.
- Add a clear on-screen control guide that matches the actual mouse and keyboard behavior.

## Documentation

- [Architecture and execution flow](docs/architecture.md)
- [Beginner-friendly code explanation](docs/code-explanation.md)
- [Feature-by-feature explanation](docs/features.md)
