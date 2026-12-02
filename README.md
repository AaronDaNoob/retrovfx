# RETROCAM FX

Client-side retro video lab: VHS, Hi8, MiniDV, CRT, Super 8 and 2005-webcam looks, previewed live with WebGL2 shaders and exported with your original audio. Nothing is uploaded anywhere. There is no backend.

## Install and run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
```

Requires Node 18+ and a Chromium-based browser (Chrome, Edge, Brave) for best results. Firefox and Safari preview fine, but MediaRecorder output differs there.

## How it works

| Piece | File |
|---|---|
| Single-pass WebGL2 fragment shader (curvature → tape distortion → CA / chroma bleed → blur/sharpen → halation → grade → OSD → scanlines/mask → snow/grain/vignette) | `src/engine/shaders.ts` |
| GL setup, video + OSD textures | `src/engine/renderer.ts` |
| Every slider, default, and preset | `src/engine/params.ts`, `src/engine/presets.ts` |
| 5×7 bitmap VCR font and OSD layout | `src/engine/osd.ts` |
| Audio graph (preview mute is separate from export audio) | `src/engine/audio.ts` |
| Real-time export | `src/engine/exporter.ts` |
| UI | `src/App.tsx`, `src/components/` |

Each effect group has an on/off switch. Moving any of its sliders turns it on. Double-click any slider to reset it.

## Export

Export plays the clip once at 1× speed. The processed canvas is captured with `captureStream()`, the original audio is routed through `AudioContext` into a `MediaStreamDestination`, and `MediaRecorder` encodes both at the bitrate you choose (150 kbps to 8 Mbps). Audio and picture come from the same clock, so they cannot drift. Resolution (480p to 144p, by short side so portrait and square clips work) is applied at render time, so the compression artifacts are baked in.

- A 30 s clip takes about 30 s to export. Keep the tab in the foreground, because browsers throttle hidden tabs.
- MP4 is used when the browser can record it (Chrome 126+). Otherwise the app falls back to WebM and says so.
- I did not use ffmpeg.wasm. It needs a ~30 MB core download and cross-origin isolation headers, and it cannot encode faster than real time in a browser anyway. MediaRecorder works offline with no special hosting.
- MediaRecorder WebM files have no duration header. Players handle this, but some editors want a remux (`ffmpeg -i in.webm -c copy out.webm`).

## Notes

- The sample clip (`public/sample.webm`) is generated, 8 s with audio. Replace it with any small clip you like.
- Preview resolution follows the Export resolution setting, so what you see is what you export.
