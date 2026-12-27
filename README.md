# CHASE

A web-based 3D Nextbot chase game inspired by Garry's Mod / Nico's Nextbots, built for both **PC and mobile** with zero build step (vendored Three.js ES modules + vanilla HTML/CSS/JS).

## Features

- **4 Playable Liminal Maps**:
  - **Hotel** (default) — Classic burgundy/gold carpet, dark walnut wainscoting wallpaper, brass-numbered panelled doors (`217`), marble lobby with mezzanine & trimp ramps, and glowing elevator alcove.
  - **Backrooms** — Mono-yellow damp wallpaper, moist carpet, brutalist Atrium catwalk, Service Hall low ducts, and side kick-trimp ramp.
  - **Mall** — Cool terrazzo plaza, shuttered retro storefronts, wide food-court bhop arena, escalator ramps, and low rolling shutters.
  - **Garage** — Moody sodium-amber concrete parking lot with bay stripes, chunky pillars, long drift lanes, and deck ramps.
- **Source / Nico's Nextbots Movement Physics** (`120 Hz` fixed-step):
  - Ground acceleration & crisp friction, jump buffering, coyote time
  - **Bunny hopping (B-hop)** with frictionless landing grace window, optional **Auto Bhop**, and chain counter
  - **Air strafing** (classic dot-product wish-speed cap to curve past sprint speed)
  - **Crouch & Slide** (`C`/`Ctrl` or `SLIDE`) with speed boost, tap-slide commitment, low eye height (`0.72 m`) to slip under **low ducts/shutters**, and **slide-redirect** jumps
  - **Slope Trimping** on angled ramps
  - **Swinging doors** you can sprint or slide-kick open
- **Nextbot Bonus Points, Events & Chaos**:
  - Live bonus points for `BHOP` chains, `TRIMP`, `REDIRECT`, `DOOR KICK` / `DOOR SMASH`, `CLOSE CALL`, and `SURVIVED` milestones (per-map bests saved in `localStorage`).
  - **Blood Moon** mid-run event (crimson lighting shift, eerie sting, `+12%` chaser speed; toggleable).
  - **2nd Chaser ("Double Trouble")** toggle for a flanking translucent crimson echo chaser.
  - **Speed Lines**, **Off-Screen Threat Direction Arrow**, and **Proximity Heartbeat** audio pulse.
- **Uncanny 3D Spatial Voice Audio (no music)**:
  - Combines **15 normalized voice clips** in `audio/`: 11 `@duggalsaab007` Shorts cuts (`epic`, `epic game`, `epic games`, `mystery game`, `epic mystery game`, `epic free mystery game`) + the 4 valid original `Screenrecording_*.mp3` clips.
  - Variable **uncanny looping modes** (tape-warbled singles, 2–3× micro-stutter pitch-drop loops, slow-dragged reverb tails, detuned echo call-and-response) + HRTF 3D positioning + wall-occlusion low-pass muffling behind walls.
  - Subtle procedural movement foley & proximity heartbeat.
- **PC & Mobile Controls + Fullscreen**:
  - **PC**: Pointer Lock mouse look (plus click-drag fallback), `WASD`/Arrows, `Shift` sprint, `Space` jump/bhop, `C`/`Ctrl` crouch/slide, `Q` 180° quick-turn, `F` flashlight, `R` instant restart, `P`/`Esc` pause & settings.
  - **Mobile**: Left floating thumbstick (push past 65% to auto-sprint), right-side drag look, `JUMP`/`SLIDE`/`180°`/`F` buttons, polished **landscape layout**, `visualViewport` height tracking (prevents iPhone Safari bar clipping), synchronous **Fullscreen** button (auto-triggered on `PLAY` on touch devices, toggleable in Settings), and an iOS Add-to-Home-Screen guide modal (`manifest.webmanifest` included).

## Run Locally

Serve the repository folder over HTTP (required for ES modules and Web Audio `fetch`):

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.