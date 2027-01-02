# RetroVFX

[Live Demo](https://retrovfx.vercel.app) · [GitHub Repository](https://github.com/AaronDaNoob/retrovfx)

RetroVFX is a browser-based analog video lab for turning modern clips into VHS, Hi8, MiniDV, CRT, Super 8, night-vision, broadcast, instant-film, and early-webcam footage.

It is built as a focused creative tool rather than a generic media uploader: choose a look, inspect the signal, tune the image, save the setup, and export the result. The interface is intentionally compact and instrument-like, with the preview kept at the center of the workflow.

The application runs entirely in the browser. Video files are processed locally with WebGL2, audio is routed locally with the Web Audio API, and exports are created with the browser's MediaRecorder API. No source media is uploaded and no backend or account is required.

The current studio also supports an unlimited-looking stacked FX workflow: add an effect to a fresh FX layer, rename the layer in the timeline, reorder/trim/delete it independently, and stack additional looks without overwriting the previous layer.

## How It Is Meant to Be Used

Start with a preset, adjust the controls until the image feels right, then save or export the result. The controls are there to change the video signal, so the preview stays at the center of the workflow.

## Product character

RetroVFX uses a dark broadcast-room palette, compact technical readouts, restrained motion, and a signal-oriented editing workspace. The landing navigation is deliberately spacious and editorial, while the Labs navigation is denser and optimized for editing. The visual language is based on analog monitoring equipment and post-production tools rather than a general-purpose dashboard. There are no accounts, upload queues, cloud render jobs, or decorative controls that do not affect the image.

## Features

### Custom 3D LUT Support (.cube)
- Import standard `.cube` 3D lookup table files (supports 17³, 32³, 64³, etc.)
- GPU-accelerated WebGL2 3D texture sampling with half-texel offset accuracy (GPU Gems 2 Ch.24)
- Adjustable LUT intensity mix and preset integration

### CapCut-style editing workspace
- Full-height studio layout adapted to RetroVFX's broadcast-room design tokens
- Compact utility bar with project identity, aspect ratio (`Source`, `16:9`, `9:16`, `1:1`, `4:5`), undo/redo, snapshot, and export
- Collapsible left tool rail with Media, Looks, Effects, Text, and Audio drawers
- Context-aware Inspector for clip transforms, opacity, speed, transitions, keyframes, color controls, OSD, audio fades, bitrate, resolution, and container settings
- Center preview stage with play/pause, frame stepping, scrubbing, loop, mute, zoom, and before/after comparison
- Responsive multi-track timeline for Video, FX Layer, Text, and Audio tracks

### Multi-Clip Timeline Sequencing
- Clip splitting at the playhead, duplicate/delete, drag-to-reorder, magnetic snapping, and edge trim handles
- Playhead scrubbing with live preview synchronization
- Text/title overlays with editable content, color, size, and position
- Effect layers that apply a selected RetroVFX preset during their timeline interval
- Transition presets: dissolve, tape wipe, glitch cut, and CRT bloom
- Speed controls: `0.25x`, `1.0x`, `4.0x`, and variable speed ramping
- Keyframe curves for glitch, saturation, brightness, contrast, chromatic aberration, and scanlines
- Undo/redo history for clip and editor-state changes
- Audio clips with volume, fade-in, and fade-out controls
- Dynamic stacked FX layers (`FX 1`, `FX 2`, `FX 3`...) with independent clip timing, selection, deletion, and custom layer names
- Multi-track layer hierarchy: Video, unlimited Effects layers, Text, and Audio
- Rich text/title stack with 14 font choices (pixel, VCR, arcade, editorial, cyber, marker), reusable templates, colors, styles, and placement
- Phosphor-style text rendering for title overlays

- Real-time WebGL2 shader preview
- Single-pass processing pipeline designed for live preview and real-time export
- Landing page with live preset demonstrations and a dedicated Labs workspace
- Enlarged, responsive navigation with clear product and Labs entry points
- VHS, Hi8, MiniDV, CRT, Super 8, night vision, PAL broadcast, instant film, ASCII terminal, and early smartphone looks
- Built-in presets with independent effect controls
- Digicore look pack: 2009 Skype / Deep Fried Bitrate, Hyperpop Overdrive, Glitchcore / Broken GPU, Drain / Ghost Echo, and Cyber Y2K Acid
- Cameras look pack: Nintendo 3DS Camera, iPhone 3GS, iPhone 6s, and iPhone 13 Pro
- New shader modules for fisheye/kaleidoscope optics, thermal/night-vision palettes, neon edge glow, pixelation, solarize, film negative, and ordered Bayer dithering
- Digital degradation tools for macroblocking, posterization, pixel dropout, signal tearing, and frozen scan bands
- ASCII character rendering with adjustable character scale, tint, and dithering
- Camera-inspired looks covering rental VHS, compact cameras, early smartphones, iPhone-era video, first-generation DSLR video, security cameras, and MiniDV
- Chromatic aberration and RGB channel shifting
- Chroma bleed and color smearing
- VHS line jitter, tracking errors, static snow, and head-switching artifacts
- CRT scanlines, curvature, phosphor mask, and vignette
- Halation and bloom with adjustable radius
- Luma grain, chroma grain, and flicker
- Brightness, contrast, saturation, temperature, blur, and sharpening controls
- Live split-screen A/B comparison
- Preview zoom and output-resolution preview

### Camcorder overlays

- VCR-style bitmap OSD rendered directly into the video pipeline
- Timeline text overlays rendered through the same OSD canvas with top, center, and bottom placement
- Preview audio monitoring with mute/volume controls and timeline clip gain/fade envelopes
- PLAY, REC, PAUSE, and STOP transport indicators
- Custom camera label
- Date and time stamps
- Configurable date formats
- Battery indicator with selectable charge level
- Tape counter
- White, amber, and phosphor-green overlay colors
- Small, medium, and large overlay sizes
- Clock that can follow playback

### Preset management

The collection includes practical camera-era references and deliberately broken signal treatments, including Pirated VCD Rip, Broken DV Transfer, Datamosh Lite, ASCII Terminal, Early Smartphone 2008, iPhone 4 Video, First-Gen DSLR Video, Security Camera 2003, 2004 Compact Camera, Thermal Ghost, Cyberpunk VHS, 1970s Super-8, Neo-Tokyo CRT, Broadcast NTSC, Lo-Fi VCR Tracking Tear, Vaporwave Purple Haze, Aurora Surveillance (cold monochrome security feed with cyan bloom and rolling interference), Chromatic Eclipse (spectral fringes with pulsing broadcast bloom), Midnight Broadcast (deep blue studio shadows with rolling sync noise), Amber Arcade (warm phosphor glow with tight scanlines and RGB ghosting), Rainy VHS Night (wet neon reflections with smeared tracking and nocturnal bloom), Newsreel 16mm (documentary contrast with gate weave and silver gelatin grain), Microfilm Mono (high-contrast archive scan with coarse grain and dropout), Blue Hour Hi8 (cool dusk camcorder color with lifted blacks and chroma smear), Quadraphonic VHS (four-way signal echo with rolling color separation and tape flutter), Solarized Camcorder (bleached daylight with warm shoulder rolloff and handheld tracking), Coral Cassette (faded pink magnetic tape with pastel bloom and chroma drift), Static Ritual (monochrome occult broadcast with severe dropout, snow, and pulse noise), Chrome Dream (polished silver highlights with cool prism split and digital shimmer), Velvet Noir (crushed monochrome cinema with deep vignette and film shimmer), Prism Spectacle (extreme chromatic refraction with prismatic separation and vibrant bloom), Deep Space CRT (subdued phosphor grid with deep curvature shadows and ethereal halation), Analog Glitch Core (raw sync failure with violent signal tears, block smear, and static), Cyber Surveillance 99 (green phosphor scanlines with compressed codec blocks and security overlay), Analog Warmth 75 (golden hour tungsten stock with halation, soft grain, and amber tint), Cyberpunk Neon Noir (saturated magenta/cyan chromatic split with deep vignette and scanlines), Haunted VHS 1988 (ghostly video feedback with decayed tracking bands and cold analog static), Cyber Glitch Artifact (extreme macroblock corruption with frame freeze echoes and digital noise), Analog Dreamscape (soft focus halation with warm hue drift, scanlines, and organic grain), and Cyberpunk Glitch MK2 (aggressive channel tearing with digital static and neon phosphor glow).

- Save custom settings with a name
- Saved presets persist in browser storage between sessions
- Load and delete saved presets from the inspector
- Export presets as portable `.retrovfx.json` files
- Import preset files on another browser or device
- Preset files include effect toggles, slider values, OSD configuration, and export settings
- Built-in presets remain separate from user-created presets

### Import and export

- Instant high-resolution PNG frame snapshot capture
- Drag-and-drop video loading
- Local file picker with support for `.mp4`, `.mov`, `.webm`, `.m4v`, and `.mkv`
- Built-in sample clip for testing without importing a file
- Original audio included in exports when browser audio routing is available
- MP4 recording when supported by the browser
- Automatic WebM fallback when MP4 is unavailable
- Output resolution options from source size down to 144p
- Configurable frame rate from 15 to 60 fps
- Configurable video bitrate from 150 kbps to 8 Mbps
- Export filename control
- Real-time export progress and estimated remaining time
- Export cancellation
- Automatic download and download-again action
- Portrait, landscape, and square video support

## Quick start

### Requirements

- Node.js 18 or newer
- WebGL2-capable browser
- MediaRecorder-capable browser for exports
- Chromium-based browser recommended for the most consistent MP4 and WebM output

Firefox and Safari can preview the effects, but codec availability and MediaRecorder behavior vary by browser.

### Install

```bash
git clone https://github.com/AaronDaNoob/retrovfx.git
cd retrovfx
npm install
```

### Run locally

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

### Build for production

```bash
npm run build
```

This runs the TypeScript check and creates the production bundle in `dist/`.

### Preview the production build

```bash
npm run preview
```

## Usage

1. Open the application and select a built-in preset or start with the clean profile.
2. Import a video by dropping it into the window, choosing a file, or loading the sample clip.
3. Adjust effect groups and individual sliders in the inspector.
4. Configure the camcorder OSD if the selected look needs a date, time, REC indicator, or battery display.
5. Save the current setup with a custom preset name if you want to reuse it later.
6. Export the preset as a `.retrovfx.json` file when you want to back it up or move it to another browser.
7. Choose output resolution, bitrate, frame rate, container, and filename.
8. Start the export and keep the browser tab in the foreground until processing finishes.

Double-click any slider to restore its default value. Changing a slider automatically enables its effect group.

## Preset files

Preset files are JSON documents with a `.retrovfx.json` extension. They contain no video and no personal data; they only store the selected processing settings.

A preset can be moved between browsers or devices using the Export and Import controls in the Presets section. Existing preset names are replaced when importing or saving a preset with the same name.

User presets are also stored locally in the browser under the application's local storage. Clearing site data removes those browser-stored presets, but exported preset files remain available as backups.

## Export behavior

Exports run at 1x playback speed over the complete source clip by default. If the Video track has been intentionally trimmed or split into a custom range, the computed Video track window is exported instead. Timeline overlays and FX layers remain synchronized with the playhead during export. The exporter temporarily neutralizes preview speed-ramping, then restores the user's playback rate after export.

The processed canvas is captured with `HTMLCanvasElement.captureStream()`, while the original audio is routed through an `AudioContext` into a `MediaStreamDestination`. Both tracks are passed to `MediaRecorder`, keeping audio and video on the same recording clock.

A 30-second clip generally takes about 30 seconds to export. Background browser tabs may be throttled, so keep the application visible during export.

The exporter checks runtime codec support:

- MP4 is selected when a compatible H.264/AAC MediaRecorder configuration is available.
- WebM is selected as a fallback when MP4 is unavailable.
- The interface reports when the requested container is unsupported.
- Some WebM players and editing applications require a remux to add a duration header:

```bash
ffmpeg -i input.webm -c copy output.webm
```

RetroVFX does not use `ffmpeg.wasm`. Browser-native MediaRecorder keeps the application lightweight, offline-friendly, and free from a large encoder download.

## Architecture

| Area | Location | Responsibility |
|---|---|---|
| Routing and entry point | `src/main.tsx` | Landing page and lab navigation |
| Landing page | `src/Landing.tsx` | Product overview, live shader preview, look gallery, and FAQ |
| Lab application | `src/App.tsx` | Studio shell, media lifecycle, playback, aspect framing, undo/redo, rendering, and export workflow |
| Left studio drawer | `src/components/LeftStudioDrawer.tsx` | Media, Looks, Effects, Text, and Audio tool rail/drawers with preset thumbnails |
| Inspector | `src/components/Inspector.tsx` | Context-aware clip properties, color/FX controls, OSD, audio, and export settings |
| Timeline & Editing | `src/components/Timeline.tsx` | Multi-track sequencing, unlimited stacked FX layers, time ruler, playhead, drag/trim handles, snapping, renaming, and timeline toolbar |
| Text system | `src/engine/timelineEngine.ts` + `src/engine/osd.ts` | Font catalog, title templates, text styles/colors, and phosphor-aware canvas rendering |
| Timeline engine | `src/engine/timelineEngine.ts` | Clip evaluation, keyframes, transitions, speed ramps, audio fades, snapping, trimming, splitting, and export windows |
| History engine | `src/engine/history.ts` | Bounded non-destructive undo/redo state history |
| Studio icons | `src/components/icons.tsx` | Lightweight inline SVG controls for the editor chrome |
| Timeline engine | `src/engine/timelineEngine.ts` | Pure keyframe interpolation, transition alpha curves, speed ramp math, and clip splitting |
| Shared controls | `src/components/ui.tsx` | Buttons, sections, toggles, rows, and sliders |
| Parameters | `src/engine/params.ts` | Setting types, slider definitions, defaults, resolutions, and bitrate options |
| Built-in presets | `src/engine/presets.ts` | Preset definitions and preset application |
| 3D LUT parser | `src/engine/lut.ts` | Cube `.cube` file parser and data validation |
| Uniform builder | `src/engine/uniforms.ts` | Converts application settings into shader uniforms |
| WebGL renderer | `src/engine/renderer.ts` | WebGL2 context, texture uploads, sizing, and drawing |
| Fragment shader | `src/engine/shaders.ts` | Retro video processing pipeline |
| OSD renderer | `src/engine/osd.ts` | Bitmap VCR font and camcorder overlay rendering |
| Audio engine | `src/engine/audio.ts` | Preview monitoring and export audio routing |
| Export engine | `src/engine/exporter.ts` | MediaRecorder setup, progress, cancellation, and downloads |

## Rendering pipeline

The renderer processes each video frame with a WebGL2 fragment shader:

1. Upload the source video texture.
2. Apply coordinate distortion and CRT curvature.
3. Add tape jitter, tracking bands, snow, and head-switching artifacts.
4. Apply chromatic aberration and chroma bleed.
5. Apply blur, sharpening, halation, and color grading.
6. Composite the camcorder OSD.
7. Add scanlines, phosphor mask, grain, flicker, and vignette.
8. Render to the preview canvas or capture the canvas for export.

## Deployment

The project is configured for Vercel as a standard Vite application. No environment variables are required.

```bash
npm exec --yes vercel -- deploy --prod
```

Production deployment: https://retrovfx.vercel.app

## Privacy

All source video processing happens locally in the browser. Source files are opened with local object URLs and are not sent to a server by RetroVFX. Saved presets remain in browser storage unless explicitly exported by the user.

## Project scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and create the production build |
| `npm test` | Run automated Node test suite (`tests/timeline.test.mjs`) |
| `npm run preview` | Serve the production build locally |

## Verification

The repository's current verification suite covers build/type safety, timeline math, keyframe interpolation, transitions, speed ramps, audio fades, aspect-ratio framing, clip move/trim/split/duplicate/delete operations, export window calculation, undo/redo history, preset application, and shader uniform edge cases.

```bash
npm run build
npm test
```

The browser smoke test also validates sample media loading, WebGL2 canvas initialization, tool-rail navigation, timeline split/undo/redo, layout overflow at desktop viewport sizes, and a non-empty export file.

## License

No license has been specified for this repository yet.

## VHS filters (`src/vhs`)

69 filters from [vhs-productions](https://github.com/dmitrykurash/vhs-productions) by Dmitry Kurash, MIT licence (`src/vhs/LICENSE`, `src/vhs/CREDITS.md`).
They run before the editor's own renderer, as layers on the timeline.

- The 20 browser filters use [Remotion](https://www.remotion.dev/docs/license), which has its own licence: check it before commercial use.
- Export records in real time, so slow filters give a choppy file.
