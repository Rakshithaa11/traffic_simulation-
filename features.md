# Feature Guide

This file describes what a viewer can observe in the Busy Intersection simulation and the broad idea behind each feature.

## 1. Procedurally generated Indian marketplace

The environment is assembled from reusable functions and Three.js geometries. Shop rows include generated signs, shutters, window textures, banners, vertical signs and air-conditioning units. Some buildings also receive rooftop water tanks.

**Code areas:** `makeWindowSet()`, `faceMat()`, `makeBuilding()`, `shopRow()`.

## 2. Road network and surface detail

The simulation has a market street and a crossing road. The road surface includes painted markings, stop lines and zebra crossings. It also creates rough asphalt, potholes, puddles and small broken-asphalt pieces.

**Code areas:** `scatter()`, `addHole()`, `potholeDepth()`, `makeRoadTexture()`, `buildRoad()`.

## 3. Roadside stalls and street objects

Stalls are built from tables, poles, umbrellas and goods. Some contain flowers, hanging garments or mannequin-like display figures. Street lamps and overhead wires add detail to the marketplace.

**Code areas:** `addStall()`, `addLamp()`, `wire()`, `streetWires()`.

## 4. Mixed vehicle traffic

The simulation creates multiple vehicle types:

- Cars
- Taxis
- Auto-rickshaws
- Motorbikes
- Vans
- Trucks

Each vehicle is assembled from simple 3D parts and placed into a lane.

**Code areas:** `makeVehicle()`, `makeVehicleFor()`, `addLane()`.

## 5. Vehicle movement and traffic response

Vehicles move along predefined lanes. The update logic estimates the gap to the vehicle ahead, checks pedestrians near the vehicle's path, responds to signal colors, checks junction occupancy and reduces speed around potholes.

**Code area:** `updateCar()`.

This behavior is based on programmed rules and approximations. It is not a trained AI model or a validated traffic-control algorithm.

## 6. Traffic signal cycle

The two road directions receive alternating green and yellow phases, separated by all-red phases. The visible signal lamps are updated to match the active phase.

| Stage | Market street | Cross road | Time |
|---|---|---|---:|
| 1 | Green | Red | 12 seconds |
| 2 | Yellow | Red | 2 seconds |
| 3 | Red | Red | 3 seconds |
| 4 | Red | Green | 12 seconds |
| 5 | Red | Yellow | 2 seconds |
| 6 | Red | Red | 3 seconds |

**Code areas:** `phases`, `updateSignal()`, `updateLamps()`, `addSignalHead()`.

## 7. Pedestrian crowd

The scene contains solo walkers and groups representing families, friends and couples. Children are represented at a smaller scale. Pedestrian arms and legs swing while they walk.

**Code areas:** `makePed()`, `swing()`, `newPed()`, `spawnGroup()`.

## 8. Pedestrian crossing behavior

Some pedestrians near the junction follow a graph of connected walking points. When their next link crosses a road, they wait for a suitable signal interval before moving across.

A separate jaywalker group is deliberately programmed to cross without following the signal. This is included to create a less orderly, more crowded street scenario.

**Code areas:** `addNode()`, `link()`, `pickNext()`, `jayTarget()`, `updatePeds()`.

## 9. Local avoidance behavior

Pedestrians adjust their movement around other pedestrians, vehicles and fixed obstacles such as lamp posts, stall tables, mannequins and signal poles. Vehicles also adjust speed based on nearby pedestrians and vehicles ahead.

These are local steering and braking heuristics. They improve the appearance of interaction but should not be presented as a guarantee of collision-free motion.

**Code areas:** `updateCar()`, `updatePeds()`, `obstacles`.

## 10. Day and night

The Night button and the `N` key switch the scene between day and night. The code changes the sky/fog colors, main lights, street lights, shop/sign glow and vehicle lights.

**Code area:** `setNight()`.

## 11. Camera navigation

The user can orbit the scene, pan where supported, move along the street using the wheel or keyboard, and change camera distance with Shift/Ctrl + wheel.

**Code areas:** `travel()`, `setView()`, wheel and keyboard event listeners.

## 12. Adjustable simulation density

The initial settings in `main.js` define the number of cars, bikes and pedestrians. Lowering these counts can help on slower computers. `ROAD_RES` controls the density of road mesh subdivisions; a larger value creates fewer vertices and can reduce construction cost, at the expense of surface detail.

## Suggested screenshots for the repository

Capture these from the actual running project and save them under a `screenshots/` folder:

1. `market-street.png` — view down the shop-lined market street.
2. `junction.png` — intersection with vehicles and traffic signals.
3. `pedestrians.png` — pedestrians and roadside stalls.
4. `night-mode.png` — the same scene after switching to night.
5. `traffic-closeup.png` — close view of vehicles and road surface details.

To display an image in the README after adding it, use:

```md
![Marketplace street](screenshots/market-street.png)
```
