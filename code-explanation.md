# Beginner-Friendly Code Explanation

This guide explains the main ideas in `src/main.js` in the same broad order as the source. You do not need to understand every line at once. Read one section, find the matching section comment in the JavaScript file, and then follow the variables it uses.

## 1. Imports

```js
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import './style.css'
```

- `THREE` is the Three.js library.
- `OrbitControls` adds mouse-based camera interaction.
- `style.css` controls the webpage appearance.

## 2. Settings and helper functions

The first section defines constants such as road dimensions, lane counts, pedestrian counts and signal durations.

Examples:

- `ROAD_HW` and `CROSS_HW` define half-widths of the two roads.
- `CARS_PER_LANE`, `BIKES_PER_LANE`, `CROSS_CARS` and `CROSS_BIKES` control traffic population.
- `SOLO_PEDS`, `FAMILIES`, `MOTHERS`, `FRIENDS`, `COUPLES`, `JUNCTION_PEDS` and `JAY_PEDS` control pedestrian populations.
- `GREEN`, `YELLOW` and `ALL_RED` define signal durations.

Helper functions:

| Helper | Simple explanation |
|---|---|
| `rand(a, b)` | Returns a random number between `a` and `b` |
| `pick(arr)` | Selects a random item from an array |
| `clamp(v, a, b)` | Keeps a number inside a minimum and maximum |
| `hash(x, z)` | Produces a repeatable pseudo-random value for a position |
| `std(color, options)` | Creates a standard Three.js material |
| `mkCanvas(w, h)` | Creates a small off-screen canvas for drawing a texture |
| `mkTex(canvas)` | Converts a canvas into a Three.js texture |

These helpers reduce repeated code and make the environment look less uniform.

## 3. Renderer, scene, camera and lights

Find the section marked `renderer, scene, camera`.

### Renderer

```js
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
document.body.appendChild(renderer.domElement)
```

The renderer creates the canvas that displays the 3D world. `antialias: true` smooths jagged edges. The canvas is added to the page.

### Scene

```js
const scene = new THREE.Scene()
scene.background = new THREE.Color(DAY_SKY)
scene.fog = new THREE.Fog(DAY_SKY, 35, 190)
```

The scene is like a container for all 3D objects. The background and fog help establish distance and atmosphere.

### Camera

```js
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.5, 600)
```

The perspective camera controls what the viewer sees. Its parameters define field of view, screen aspect ratio, and near/far clipping distances.

### OrbitControls

OrbitControls lets the user rotate and pan the view. In this project, normal wheel scrolling is intercepted for street travel, so Shift/Ctrl + wheel is used for camera-distance changes.

### Lighting

- `HemisphereLight` provides broad sky/ground illumination.
- `DirectionalLight` acts like sunlight and casts shadows.
- Additional `PointLight` objects are prepared for night lighting.

## 4. Potholes and road surfaces

The road is more than a flat rectangle.

- `addHole()` stores pothole position, radius and depth.
- `scatter()` creates groups of irregular potholes.
- `potholeDepth()` estimates how deeply the road surface should dip at a point.
- `buildRoad()` creates a subdivided plane and adjusts its vertices to form dips.
- `makeRoadTexture()` draws a rough asphalt texture on a canvas.
- Puddle meshes and small asphalt chunks add visual detail.

The road mesh uses many vertices because a flat plane with only four corners would not have enough geometry to show local depressions.

The code also adds zebra-crossing stripes and stop lines as simple box meshes.

## 5. Shop signs, textures and buildings

The project draws many textures directly on HTML canvas elements:

- Shop sign textures with generated shop names.
- Vertical sign textures.
- Colorful sale banners.
- Shutter textures.
- Window textures, including a separate emissive texture used for lit windows.

Important functions:

| Function | Responsibility |
|---|---|
| `makeWindowSet()` | Draws a building-window texture and a corresponding emissive map |
| `faceMat()` | Creates/caches a facade material using the selected window texture |
| `makeBuilding()` | Creates a building mesh and may add a rooftop water tank |
| `shopRow()` | Repeatedly creates buildings, shutters, signs, banners, blades and AC units |

The buildings are mostly box geometries. Their appearance comes from the materials and textures applied to the faces.

## 6. Overhead wires, street lamps and stalls

### Wires

- `wire()` creates line segments between two points with a sag.
- `streetWires()` repeats those wires along the market street.
- The resulting points are rendered as `LineSegments`.

### Street lamps

- `addLamp()` creates a pole, arm and bulb.
- `nightLights` stores point lights that are switched on at night.
- Lamp positions are also added to the `obstacles` list so pedestrians can steer around them.

### Stalls

`addStall()` assembles a roadside stall from simple geometries: table, pole, umbrella, goods, hanging garments and sometimes a mannequin or flowers. It also records collision/avoidance positions in `obstacles`.

## 7. Traffic signals

The `phases` array describes the repeating signal cycle. The letters `m` and `c` refer to the market-street and cross-road directions.

| Phase | Market street | Cross road | Duration |
|---|---|---|---:|
| 1 | Green | Red | 12 s |
| 2 | Yellow | Red | 2 s |
| 3 | Red | Red | 3 s |
| 4 | Red | Green | 12 s |
| 5 | Red | Yellow | 2 s |
| 6 | Red | Red | 3 s |

Functions:

- `updateSignal(dt)` advances the active phase.
- `redElapsed(axis)` calculates how long an axis has been red.
- `redRemaining(axis)` estimates how much red time remains before that axis gets a non-red phase.
- `mkLamps()` creates the red, yellow and green materials.
- `updateLamps()` makes the active color glow.
- `addSignalHead()` builds a traffic-signal pole and its three lamps.

## 8. Vehicles

### Building vehicle models

`makeVehicle(kind)` creates a Three.js group and adds meshes for the body, windows, wheels, headlights and tail lights.

The supported kinds include:

- Bike
- Auto-rickshaw
- Car
- Taxi
- Van
- Truck

A vehicle is a group because all of its parts need to move together as one object.

### Creating lanes and vehicles

- `addLane(def)` stores lane information and creates vehicles assigned to that lane.
- `makeVehicleFor(def)` selects a vehicle type and gives it a speed range.
- The lane definitions create market-street traffic and two-way cross-road traffic.

Each vehicle tracks its lane, length, width, speed, progress along the lane and current world position.

### Updating vehicles

`updateOcc()` counts vehicles in the junction area.

`updateCar(c, dt)` updates one vehicle. Its logic includes:

1. Check whether the vehicle is temporarily waiting to re-enter its lane.
2. Calculate the available gap to the vehicle in front.
3. Check whether pedestrians are in or approaching its path.
4. Check the traffic signal and stop line.
5. Avoid entering a junction that is still occupied by cross traffic.
6. Reduce the speed cap near potholes.
7. Accelerate or brake toward a target speed.
8. Update its position and orientation.
9. Hide and recycle the vehicle when it reaches the end of its lane.

This is rule-based movement. It is not a machine-learning model or a full physical vehicle-dynamics model.

## 9. Pedestrians

### Building a pedestrian

`makePed(kid)` creates a person from simple geometries: torso, head, legs, arms and sometimes a bag. Children are scaled smaller.

`swing(p, amount)` moves the arms and legs to create a basic walking animation.

### Creating pedestrian records

`newPed(kid, options)` creates a pedestrian mesh and stores its movement state, such as position, velocity, direction, speed and behavior mode.

`spawnGroup(spec)` creates a leader and followers. Followers try to maintain their positions relative to the leader.

### Types of pedestrians

The source creates:

- Solo shoppers walking along the market street.
- Family groups, including children.
- Mothers walking with children.
- Friends and couples.
- Junction pedestrians following a walking graph.
- Jaywalkers who cross without waiting for the signal; some are faster runners.

### Junction walking graph

The junction pedestrians use nodes and links:

- `addNode()` creates a walking point.
- `link()` connects two points.
- `pickNext()` selects the next connected point.

When a route link represents crossing a road, the pedestrian waits until the relevant signal timing indicates that there is a suitable crossing interval.

### Pedestrian movement and avoidance

`updatePeds(dt)` is the main pedestrian update function. It:

1. Determines where each pedestrian wants to go.
2. Calculates desired movement.
3. Adds separation/avoidance from nearby pedestrians.
4. Steers away from nearby vehicles.
5. Avoids fixed obstacles such as poles and stalls.
6. Keeps ordinary street walkers within the sidewalk/market walkway bounds.
7. Updates velocity and position.
8. Rotates the pedestrian toward the direction of movement.
9. Animates the legs and arms.

The movement uses steering and repulsion-style rules. It is a simplified local behavior model, not a formal guarantee that collisions can never happen.

## 10. Camera and street navigation

- `travel(dz)` moves the camera and its target along the street.
- `setView(pos, target)` sets a camera position and viewing target.
- The wheel handler uses ordinary scrolling for street travel.
- Shift/Ctrl + wheel adjusts camera distance.
- W/S and Up/Down Arrow keys also move along the street.
- Optional `goStart` and `goJunction` elements can trigger preset camera views if those IDs are present in the HTML.

## 11. Day/night mode

`setNight(n)` updates:

- Scene background and fog color.
- Hemisphere light intensity and color.
- Directional sunlight intensity and color.
- Street bulb, headlight and taillight emissive intensity.
- Emissive shop/sign materials.
- Night point-light intensity.
- Button label.

The button with ID `toggle` calls `setNight()` when clicked. Pressing `N` also switches between day and night.

## 12. Resize handling and animation loop

The resize listener updates the camera aspect ratio, projection matrix and renderer size when the browser window changes.

The final `renderer.setAnimationLoop()` callback is the heartbeat of the simulation. It repeatedly:

- Calculates elapsed time (`dt`).
- Updates the simulation clock.
- Reads movement keys.
- Updates signal state and signal lamps.
- Counts junction occupancy.
- Updates all vehicles.
- Updates all pedestrians.
- Updates camera controls and sunlight position.
- Renders the scene.

Without this repeated loop, the scene would be static.

## 13. Beginner glossary

| Term | Meaning |
|---|---|
| Scene | The container for objects, lights and other 3D elements |
| Camera | The viewpoint from which the scene is observed |
| Renderer | Converts the 3D scene into pixels on the screen |
| Geometry | The shape of a 3D object |
| Material | Describes an object's color, texture and surface response to light |
| Mesh | A geometry combined with a material |
| Group | A parent object that lets several meshes move together |
| Texture | An image applied to a 3D surface |
| Light | Illuminates objects in the scene |
| Vector | A value with direction and magnitude, often used for positions and movement |
| Delta time (`dt`) | Time elapsed since the previous frame; helps movement stay consistent across frame rates |
| Animation loop | Repeated update-and-render cycle |
| Procedural generation | Creating objects and variation through code rather than manually modelling every object |
| Heuristic | A practical rule or approximation used to make a decision |

## 14. How to study the source

Try these small experiments after making a backup:

1. Change `GREEN`, `YELLOW` or `ALL_RED` and observe the signal timing.
2. Reduce `SOLO_PEDS` or `CROSS_CARS` and compare performance.
3. Change a color in `CAR_COLORS`.
4. Change a shop name in `SHOP_NAMES`.
5. Change the initial camera position.
6. Temporarily comment out one environment-generation loop and see which objects disappear.

Change one setting at a time. This makes it easier to understand cause and effect.
