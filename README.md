# RETROCAM FX

[Live Demo](https://retrovfx.vercel.app) · [GitHub Repository](https://github.com/AaronDaNoob/retrovfx)

RETROCAM FX is a browser-based retro video processing studio for creating VHS, Hi8, MiniDV, CRT, Super 8, and early-webcam looks. It applies the effects in real time using WebGL2 and exports the processed video locally in the browser.

The application is fully client-side. Source media is not uploaded to a server, and no backend or account is required.

## Production

- Application: https://retrovfx.vercel.app
- Repository: https://github.com/AaronDaNoob/retrovfx

## Features

- Real-time WebGL2 video processing
- VHS, Hi8, MiniDV, CRT, Super 8, and webcam-inspired presets
- Tape jitter, tracking bands, head switching, chromatic aberration, chroma bleed, scanlines, curvature, shadow masks, halation, grain, flicker, snow, vignette, sharpening, and color grading
- Live split-screen comparison between the original and processed video
- On-screen display overlays with a bitmap VCR-style font
- Drag-and-drop video loading
- Local sample clip for testing the application immediately
- Separate preview volume and export audio routing
- Resolution controls from 144p through 480p
- Configurable frame rate, bitrate, output format, and filename
- MP4 recording when supported by the browser, with WebM fallback
- Export progress, estimated remaining time, cancellation, and local download
- Portrait, landscape, and square video support

## Requirements

- Node.js 18 or newer
- A Chromium-based browser is recommended for the most consistent MediaRecorder output
- WebGL2 support
- MediaRecorder support for video export

Firefox and Safari can preview the effects, but export format and codec support may differ between browsers.

## Local development

Clone the repository and install dependencies:

```bash
git clone https://github.com/AaronDaNoob/retrovfx.git
cd retrovfx
npm install
```

Start the development server:

```bash
npm run dev
```

The development server is available at `http://localhost:5173` by default.

## Production build

Run the type check and production build together:

```bash
npm run build
```

The compiled application is written to `dist/`.

Preview the production build locally:

```bash
npm run preview
```

## Usage

1. Open the application in a supported browser.
2. Load a video by dropping it into the window or selecting a local file.
3. Choose a preset or adjust individual effect controls in the inspector.
4. Use the preview transport controls to play, pause, loop, seek, and adjust monitoring volume.
5. Enable split view to compare the processed result with the original video.
6. Select the output resolution, frame rate, bitrate, and format.
7. Start an export and download the resulting file when processing finishes.

Supported input extensions include `.mp4`, `.mov`, `.webm`, `.m4v`, and `.mkv`, subject to the codecs available in the browser.

## Export behavior

Exports are rendered in real time at 1x playback speed. The processed canvas is captured with `HTMLCanvasElement.captureStream()`. Original audio is routed through the Web Audio API into a `MediaStreamDestination`, allowing audio and video to be recorded into the same MediaRecorder stream.

The selected output resolution is applied during rendering, so the chosen dimensions and processing artifacts are embedded in the exported file. A 30-second source clip generally requires approximately 30 seconds to export. Keep the browser tab in the foreground because background tab throttling can interrupt or slow real-time processing.

The exporter checks browser codec support at runtime:

- MP4 is selected when the browser supports a compatible H.264/AAC MediaRecorder configuration.
- WebM is used as a fallback when MP4 is unavailable.
- Audio is included when the browser exposes the required Web Audio routing APIs.
- Exported WebM files may not contain a duration header. Most players handle this correctly; remuxing with FFmpeg may be required by some editing applications.

RETROCAM FX does not use `ffmpeg.wasm`. Browser-native MediaRecorder avoids a large runtime download and keeps the application entirely local.

## Architecture

| Area | Location | Responsibility |
|---|---|---|
| Application UI | `src/App.tsx` | Application state, file loading, transport controls, preview, and export workflow |
| Inspector controls | `src/components/Inspector.tsx` | Effect groups, sliders, presets, and export settings |
| Shared UI | `src/components/ui.tsx` | Reusable interface components |
| WebGL renderer | `src/engine/renderer.ts` | WebGL2 context, textures, uniforms, canvas sizing, and rendering |
| Fragment shader | `src/engine/shaders.ts` | Video distortion, color processing, CRT effects, grain, and compositing |
| Parameters | `src/engine/params.ts` | Settings types, defaults, output sizing, and formatting helpers |
| Presets | `src/engine/presets.ts` | Built-in retro video looks |
| OSD renderer | `src/engine/osd.ts` | Bitmap VCR font and on-screen display overlays |
| Audio engine | `src/engine/audio.ts` | Preview monitoring and export audio routing |
| Export engine | `src/engine/exporter.ts` | MediaRecorder setup, progress tracking, cancellation, and downloads |

## Rendering pipeline

The renderer processes each video frame through a single WebGL2 fragment shader. The pipeline combines geometric and signal-processing effects before applying the final display treatment:

1. Source video upload
2. Curvature and coordinate distortion
3. Tape jitter, tracking bands, snow, and head-switching artifacts
4. Chromatic aberration and chroma bleed
5. Blur and sharpening
6. Halation and color grading
7. On-screen display compositing
8. Scanlines, CRT mask, grain, flicker, and vignette
9. Canvas capture for preview or export

Effect groups can be enabled or disabled independently. Changing a slider automatically activates its group, and double-clicking a slider restores its default value.

## Project scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Run TypeScript validation and create the production build |
| `npm run preview` | Serve the production build locally |

## Deployment

The project is configured for Vercel as a standard Vite application. Vercel detects the Vite build automatically and serves the contents of `dist/`.

To deploy from the command line with the Vercel CLI:

```bash
npm exec --yes vercel -- deploy --prod
```

No environment variables are required. The application does not use a backend or external API.

## Privacy

All video processing and exporting occur in the browser. Source videos remain on the user's device unless the user separately chooses to upload or share an exported file.

## License

No license has been specified for this repository yet.
