# Vicente Queiroz — Portfolio

My CV as a small sea you can sail. Each island is a chapter: take the helm of the boat, or pick a port and let
the autopilot plan the route.

Inspired by [Bruno Simon's folio-2019](https://github.com/brunosimon/folio-2019) — with a boat and a sea
instead of a car.

## Setup

Download [Node.js](https://nodejs.org/en/download/) (18 or newer), then:

```bash
# Install dependencies (only the first time)
npm install

# Run the local server
npm run dev

# Build for production in the dist/ directory
npm run build
```

Add `#debug` to the URL for the stats panel, a tweak GUI and a free orbit camera.

## Controls

| Input                        | Action                                    |
| ---------------------------- | ----------------------------------------- |
| `W` `A` `S` `D` / arrow keys | Throttle and rudder                       |
| `Shift`                      | Boost                                     |
| `Space` / `H`                | Horn                                      |
| `R`                          | Back to the start                         |
| `M`                          | Mute                                      |
| `Enter`                      | Open the main link of the current port    |
| `Esc`                        | Cancel the autopilot / close the panel    |
| Drag                         | Look around (turn and tilt the view)      |
| Mouse wheel / pinch          | Zoom                                      |
| Chart (minimap or port list) | Autopilot to that spot                    |
| Touch screens                | On-screen joystick and boost button       |

## Where things live

```
sources/
├── index.html, style.css          Interface markup and styles
└── Experience/
    ├── data/cv.js                 ← All the CV text. Edit this to change the content.
    ├── Experience.js              Entry point and render loop
    ├── Camera.js                  Follows the boat, frames an island when moored, drag to look around
    ├── UI/Interface.js            Welcome card, chart, logbook panel
    ├── shaders/sea/               Waves, shoreline foam and mooring rings
    └── World/
        ├── layout.js              ← Where each island, pier, mooring ring and sea rock is
        ├── Waves.js               Wave field (same maths as the sea shader)
        ├── Sea.js                 The low-poly water
        ├── Boat.js                Boat model, handling and buoyancy
        ├── Physics.js             Top-down collisions: boat, floating things, islands
        ├── Navigator.js           Autopilot: occupancy grid + A* + pure pursuit
        ├── Islands.js             ← What stands on each island (one build… method per island)
        ├── Terrain.js             Island ground: plateau, bank, beach
        ├── Props.js               Trees, houses, the tram, the lighthouse…
        ├── Robots.js              The animated robots and the tracks they drive on
        ├── Scenery.js             Sea rocks and dolphins
        ├── Floaters.js            The name, buoys, skill crates, sailboats, the duck
        ├── Wake.js                Foam trail
        ├── Sounds.js              Sea, engine and horn (synthesised, no audio files)
        ├── palette.js             Colours shared by all the scenery
        └── LowPoly.js, Labels.js  Small modelling and text helpers
```

### Changing the content

- **Text** — `data/cv.js`. Each section has an `id` that matches an island in `World/layout.js`.
- **A new island** — add an entry in `layout.js` (position, radius, pier angle), a section with the same `id`
  in `cv.js`, and a `build…` method in `Islands.js` for what stands on it. Things on an island are placed in
  "content units" with the ground at `y = 0`, and scaled by the island's `scale`. If something is tall, add
  its top to `tops` in `layout.js` so the camera keeps it in frame.
- **The CV download** — replace `public/assets/CV_Vicente_Queiroz.pdf`.

The boat is `public/assets/boat.glb` (source: `boat.blend`). Everything else in the scene is generated in code.
