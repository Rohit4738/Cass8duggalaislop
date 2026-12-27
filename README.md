# CHASE

A web-based 3D Nextbot chase game inspired by Garry's Mod / Nico's Nextbots, built for both **PC and mobile** with zero build step (vendored Three.js ES modules + vanilla HTML/CSS/JS).

## Features

- **Source / Nico's Nextbots-style movement physics** (`120 Hz` fixed-step):
  - Ground acceleration & crisp friction
  - **Bunny hopping (B-hop)** with landing grace window, jump buffering, coyote time, optional Auto-Bhop, and chain counter
  - **Air strafing** (classic dot-product wish-speed cap for curving past sprint speed)
  - **Crouch & Slide** (`C` / `Ctrl` / `SLIDE`) with speed boost, low eye height to slide under yellow-striped **low ventilation ducts**, tap-slide support, and **slide-redirect** jumps
  - **Slope Trimping** on angled atrium & service-hall ramps
  - **Swinging hallway doors** you can sprint or slide-kick open
- **3-Zone interconnected liminal arena**: Yellow Backrooms corridors, open brutalist Atrium with elevated catwalk & trimp ramps, and wide Service Hall straightaways with slide-under ducts.
- **2D Billboard Nextbot Chaser**: Uses `RDT_20261228_0021018730463568127509992.webp` with A* pathfinding, line-of-sight corner cutting, dynamic proximity tension (vignette & static grain), and jumpscare on catch.
- **Uncanny 3D Spatial Audio (no background music)**:
  - Uses 11 normalized voice clips cut from the uploaded `@duggalsaab007` Shorts in `audio/` (`epic`, `epic game`, `epic games`, `mystery game`, `epic mystery game`, and `epic free mystery game`).
  - Real Web Audio HRTF 3D spatial positioning, **wall-occlusion low-pass muffling**, subtle hallway reverb, restrained pitch drift, occasional back-to-back clip repeats, and faint echo ghosts.
  - Subtle procedural movement foley (carpet/concrete footsteps, jump, land, slide, door kick, trimp whoosh, flashlight click).
- **PC & Mobile Controls**:
  - **PC**: Pointer Lock mouse look (with drag-look fallback), `WASD` / Arrows, `Shift` sprint, `Space` jump/bhop, `C`/`Ctrl` crouch/slide, `Q` 180° quick-turn, `F` flashlight, `R` instant restart, `P`/`Esc` pause & settings.
  - **Mobile**: Left floating thumbstick (push past 65% to auto-sprint), right-side touch drag look, `JUMP`, `SLIDE`, `180°`, and `F` buttons, dedicated **landscape layout**, and a **Fullscreen** button (on the title screen and HUD) that hides browser UI and requests landscape lock on supported mobile browsers (`manifest.webmanifest` included for standalone home-screen launch).

## Run Locally

Serve the repository folder over HTTP (required for ES modules and Web Audio `fetch`):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.