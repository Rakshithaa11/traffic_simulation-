# Architecture and Execution Flow

This document explains how the Busy Intersection project is organized and how the browser turns the source code into a moving 3D scene.

## 1. Big picture

```mermaid
flowchart TD
    A[index.html] --> B[Load src/main.js]
    B --> C[Import Three.js, OrbitControls and style.css]
    C --> D[Create renderer, scene, camera and lights]
    D --> E[Build static environment]
    D --> F[Create vehicles and pedestrians]
    E --> G[Three.js scene]
    F --> G
    H[Animation loop] --> I[Update traffic signals]
    I --> J[Update vehicle occupancy]
    J --> K[Update vehicles]
    K --> L[Update pedestrians]
    L --> M[Update camera controls and light target]
    M --> N[Render scene]
    N --> H
    G --> N
    O[User input] --> P[Camera and day/night controls]
    P --> M
```

The diagram is a conceptual overview. It groups many functions together so a beginner can understand the order of work.

## 2. Main files

| File | Responsibility |
|---|---|
| `index.html` | Provides the HTML document, page title, HUD text, Night button and module script |
| `src/main.js` | Creates the 3D world and contains environment generation, traffic, pedestrian, camera and animation logic |
| `src/style.css` | Styles the full-screen canvas and the HUD/button |
| `package.json` | Defines the project package, dependencies and Vite scripts |

## 3. Startup sequence

### Step 1 — Browser loads HTML

The HTML page contains the page title, the small HUD, the day/night button and a module script pointing to `/src/main.js`.

### Step 2 — JavaScript imports libraries

At the top of `main.js`:

```js
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import './style.css'
```

- `THREE` gives the project access to Three.js classes such as `Scene`, `PerspectiveCamera`, `Mesh`, `BoxGeometry` and lights.
- `OrbitControls` provides mouse-based camera interaction.
- Importing `style.css` lets Vite include the page styling in the app.

### Step 3 — Renderer, scene and camera are created

- The **renderer** draws the 3D scene into a browser canvas.
- The **scene** is the container holding all visible 3D objects and lights.
- The **camera** determines the viewpoint.
- The **OrbitControls** instance connects mouse interaction to the camera.

### Step 4 — Environment is built

The script creates the ground and road surfaces, then adds road details, buildings, shop signs, stalls, wires, lamps and traffic signals. Many objects are generated inside loops using reusable helper functions.

### Step 5 — Moving agents are created

Vehicle objects are created and assigned to lanes. Pedestrian objects are created in different behavior groups: street walkers, groups, junction walkers and jaywalkers.

### Step 6 — The animation loop starts

The loop calculates a small time step (`dt`), updates simulation state, updates the camera controls and renders the frame. It repeats while the page is running.

## 4. The 3D rendering pipeline

A useful mental model is:

```text
Geometry + Material = Mesh
Mesh + Position/Rotation/Scale = Object in the scene
Scene + Camera + Renderer = Image on the browser canvas
```

For example, a road segment uses a plane geometry and a material with a road texture. A vehicle is a `THREE.Group` containing several meshes such as its body, windows, wheels and lights.

## 5. Simulation update order

The animation callback follows this general order:

1. Calculate elapsed time since the previous frame and cap unusually large time steps.
2. Increase the shared simulation time value.
3. Apply keyboard street travel if W/S or arrow keys are pressed.
4. Advance the traffic signal state.
5. Update the visible traffic-light materials.
6. Count vehicles currently occupying the junction.
7. Update every vehicle.
8. Update every pedestrian.
9. Update OrbitControls.
10. Move the directional light with the camera target.
11. Render the scene.

This order matters. For example, the signal state and junction occupancy are updated before vehicle movement is calculated.

## 6. How the two traffic directions are represented

The code uses two axis labels:

- `m`: the market-street direction.
- `c`: the cross-road direction.

Each lane stores a starting point, a direction vector, a stop-line position, a length and its own vehicle list. The vehicle's progress value (`s`) is converted into an X/Z world position using the lane's direction.

## 7. Signal state machine

The signal phases are stored in an array. Each phase specifies:

- How long it lasts (`t`).
- The market-street signal color (`m`).
- The cross-road signal color (`c`).

The `updateSignal(dt)` function adds elapsed time and advances to the next phase when the current phase duration has passed. After the final phase, the index wraps back to the first phase.

The configured durations are 12 seconds green, 2 seconds yellow and 3 seconds all-red for each direction's turn in the cycle.

## 8. Important design choice: procedural generation

“Procedural” means that the scene is assembled by instructions rather than being one manually modelled scene file.

Examples in this project:

- `shopRow()` repeatedly places shop buildings and their facade details.
- `addStall()` builds a stall from a table, pole, umbrella and goods.
- `makeVehicle()` assembles a vehicle from smaller meshes.
- `makePed()` assembles a pedestrian from simple body-part geometries.
- Random helper functions vary colors, positions, sizes and other details.

This approach makes it possible to create a visually varied environment with reusable code.

## 9. Performance considerations

The source contains settings near the top for vehicle counts, pedestrian counts and road mesh resolution. Lowering object counts or increasing road resolution spacing can reduce startup and rendering work.

The pedestrian update checks nearby pedestrians, vehicles and obstacles. As the number of agents increases, these repeated checks can become expensive. The code already limits many checks to nearby coordinate ranges, but it is still a simulation intended for a browser rather than a large-scale traffic solver.
