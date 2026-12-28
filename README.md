# CHASE

A web-based 3D Nextbot chase game inspired by Garry's Mod / Nico's Nextbots, built for both **PC and mobile** with zero build step (vendored Three.js ES modules + vanilla HTML/CSS/JS).

## Features

- **4 Truly Distinct, Bigger Multi-Story Liminal Maps** (all `100%` connected across floors):
  - **Hotel** *(default)* — `36×36` (`144 m × 144 m`), **3 full stories** surrounding a soaring open `14 m` central atrium! Burgundy/gold carpet, dark walnut wainscoting wallpaper, brass-numbered panelled doors (`217`), marble lobby with reception counter & glowing elevator alcove, 4 wide grand staircases linking `F1 → F2 → F3`, wrap-around brass balcony railings with jump-drop escape gaps, and low service ducts.
  - **Backrooms** — `42×42` (`168 m × 168 m`) sprawling asymmetrical mono-yellow labyrinth with 4 distinct sectors: tight office maze, echoing concrete pillar warehouse, infinite bhop straightaways, and an HVAC slide-under duct complex.
  - **Mall** — `38×38` (`152 m × 152 m`), **2 full stories**: bold cross-wing `+` terrazzo concourse, central food court rotunda, 4 opposing escalator ramps to a 2nd-floor ring gallery, glass/steel railings with drop-down gaps, and shuttered storefronts with rolling shutters to slide under.
  - **Garage** — `38×38` (`152 m × 152 m`), **2 stacked concrete decks** (`B2` / `B1`) with chunky pillars, painted bay stripes, lightwell shafts, low clearance ducts, and two massive `12 m`-wide opposing car-ramp driveways.
- **Nextbot Selector (`Horror` | `Freaky` | `Both`)**:
  - **Horror**: Uses `RDT_20261228_0021018730463568127509992.webp`.
  - **Freaky**: Uses `file_0000000015c482118aadd123cc5e1536.png`.
  - **Both**: Spawns both simultaneously from different random floor locations!
- **Random Full-Map Spawns + Glitch Materialize Ambush**:
  - Chasers spawn randomly on any valid floor cell far from the player each run.
  - If you get too far away (or split across distant floors), the Nextbot **dithers/glitches out of thin air right in front of you** using a custom GLSL 4×4 Bayer ordered-dither + CRT slice shader (`0% → 100%` over `1.45s` while moving slowly so you can flick `180°` or bhop past), then snaps back to normal chase speed!
- **Real 3D Stepped Staircases + Anti-Stuck AI Climbing**:
  - Replaced all sloped ramp wedges with **instanced 3D stepped staircases** featuring treads, risers, stringers, angled handrails, and emissive step-nosing strips over smooth invisible collision planes (100% snag-free for bhopping, sliding, and trimping).
  - **True 3D Multi-Floor A* Pathfinding** with **5-waypoint centerline stair alignment**, stair-climb locking, snappy elevation blending, and an anti-stuck watchdog so Nextbots climb `F1 → F2 → F3` smoothly without stalling at the bottom.
- **Cinematic Visual Stack & Optimization (`Auto GFX` | `Cinematic` | `Performance`)**:
  - **Procedural Modeling & Shape Grammar**: Pilasters, column plinths/capitals, Hotel wall sconces, elevator bay, and a gently swaying tiered atrium chandelier.
  - **Procedural Erosion & PBR Materials**: Tileable FBM noise erosion/water streaks and baked corner/baseboard ambient occlusion driving paired `map`, `bumpMap`, `roughnessMap`, and `emissive` materials (`MeshStandardMaterial` in Cinematic mode, fast `MeshLambertMaterial` fallback in Performance mode).
  - **Volumetric Light, Smoke & Soft Shadows**: Additive GLSL god-ray light shafts, drifting volumetric smoke/dust sprites, `PCFShadowMap` directional key light, and radial **Contact AO** shadow decals beneath chasers.
  - **Post Finish**: Per-map cinematic color grading, subtle speed/turn-driven radial motion blur, subtle film grain (Cinematic mode), vignette, **Speed Lines**, and **Blood Moon** event tinting.
  - **Optimized**: Instanced geometry for repeated walls/slabs/railings/ducts/treads/nosings/pilasters/plinths/sconces, single merged ground plane, capped lights (≤5 per map), `256×256` procedural textures, `1024×1024` shadow map, and automatic `Performance` selection on mobile touch devices.
- **Source / Nico's Nextbots Movement Physics** (`120 Hz` fixed-step):
  - Ground acceleration & crisp friction, jump buffering, coyote time
  - **Bunny hopping (B-hop)** with frictionless landing grace window, optional **Auto Bhop**, and chain counter
  - **Air strafing** (classic dot-product wish-speed cap to curve past sprint speed)
  - **Crouch & Slide** (`C`/`Ctrl` or `SLIDE`) with speed boost, tap-slide commitment, low eye height (`0.72 m`) to slip under ducts/shutters, and **slide-redirect** jumps
  - **Slope Trimping** on staircases, **Swinging doors** you can kick/slide open
- **Bonus Points, Events & Feedback**:
  - Score popups for `BHOP`, `TRIMP`, `REDIRECT`, `DOOR KICK` / `DOOR SMASH`, `CLOSE CALL`, and `SURVIVED` milestones (per-map bests saved in `localStorage`).
  - **Blood Moon** mid-run event (toggleable), **Off-Screen Threat Arrow**, **Proximity Heartbeat**, and floor-aware **Mini Radar** with `F1`/`F2`/`F3` floor badge.
- **Uncanny 3D Spatial Voice Audio (no music)**:
  - Combines **15 normalized voice clips** in `audio/` (11 `@duggalsaab007` Shorts cuts + 4 original `Screenrecording_*.mp3` clips) with variable **uncanny looping modes** (tape-warbled singles, 2–3× micro-stutter loops, slow-dragged reverb tails, detuned echo call-and-response), HRTF 3D positioning, and wall-occlusion low-pass muffling.
- **PC & Mobile Controls + Fullscreen**:
  - **PC**: Pointer Lock mouse look (plus click-drag fallback), `WASD`/Arrows, `Shift` sprint, `Space` jump/bhop, `C`/`Ctrl` crouch/slide, `Q` 180° quick-turn, `F` flashlight, `R` instant restart, `P`/`Esc` pause & settings.
  - **Mobile**: Left floating thumbstick (push past 65% to auto-sprint), right-side drag look, `JUMP`/`SLIDE`/`180°`/`F` buttons, polished **landscape layout**, `visualViewport` height tracking, synchronous **Fullscreen** button (auto-triggered on `PLAY` on touch devices), and an iOS Add-to-Home-Screen guide modal (`manifest.webmanifest`).

## Run Locally

Serve the repository folder over HTTP (required for ES modules and Web Audio `fetch`):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.