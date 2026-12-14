# Vice City: Open World

An original, browser-playable 3D open-world prototype built with Three.js and Vite. It uses procedural geometry and materials, so no external game assets are required.

## Run locally

```sh
npm install
npm run dev
```

Open the printed local URL on desktop or an Android tablet in landscape orientation.

## Controls

- **WASD / arrow keys:** move or steer
- **Shift:** sprint
- **Space:** jump
- **E:** enter/exit a nearby car, start the marina job, or use the corner store
- **Mouse drag / touch drag:** rotate the camera
- **Touchscreen:** left virtual stick and on-screen actions

Walk up to the gold car near the starting point to drive. The corner store interaction charges $12 and restores stamina. Meet Sol at the orange marina marker to complete the delivery and earn $650. Use the weather control to cycle clear, cloudy, and rain conditions. Saves are stored in browser local storage.

## Current scope

This is a playable vertical slice, not a finished AAA production. It includes a compact, procedurally generated city, third-person movement, a drivable vehicle, lightweight ambient traffic and pedestrian simulation, a mission reward, a shop transaction, a day/night cycle, weather, touch controls, and local persistence. Advanced vehicle simulation, law enforcement, interiors, story chapters, and large-world streaming remain future work.
