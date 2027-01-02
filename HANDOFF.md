# RetroVFX handoff (attach this file to the next Claude along with the repo link)

Repo: https://github.com/AaronDaNoob/retrovfx (base commit d237ecd). Vite + React 18 + TS (strict, noUnused*) + Tailwind 3.4. 100% client-side (WebGL2 shader, MediaRecorder export). Hash routes: `#/` landing, `#/lab` editor. CapCut-style lab: left rail+drawer, player, right inspector, bottom multi-track timeline, in the user's crimson/black look. Colour tokens are CSS variables in `src/index.css` (`amber` = the crimson accent).

## Changes in retrovfx-lab-fixes.patch (6 files, applies cleanly to d237ecd)
- `engine/renderer.ts`: REAL BUG. `uploadLut` ran with UNPACK_FLIP_Y on (left on by `uploadSource`), which WebGL rejects for 3D textures, so custom .cube LUTs never loaded. Now resets FLIP_Y/PREMULTIPLY before `texImage3D`. The console warning is gone.
- `App.tsx`: S / Ctrl+B split used `video.currentTime` while the Split button used the timeline time; now both use `timelineTime`. Adding any clip switches the inspector to the Clip tab. Container-query classes on the player column; transport grid uses `minmax(0,1fr)_auto_minmax(0,1fr)`.
- `components/Timeline.tsx`: the delete "x" no longer appears on the T1 text track (new `removable` flag, effect layers only); track header width 68->92; toolbar no longer wraps on phones.
- `components/LeftStudioDrawer.tsx`: clips added at the playhead are floored to 0.01s, not rounded, so a new title is visible on the frame it was added on.
- `App.tsx` (round 3): after a real mouse click on a button the button is blurred so Space plays/pauses (a focused button swallowed it); keyboard-triggered clicks keep focus. Main clip duration/trimOut and drawer clip lengths are floored to 0.01s (rounding up made an 8.005s video a 8.01s clip).
- `components/ui.tsx`: slider values 11px and brighter when unchanged; active `Seg` option gets an accent tint.
- `index.css`: `.lab-main` container + `.cq-hide-sm` (<=540px) / `.cq-hide-xs` (<=400px).

## Verified (headless Chromium via `vite preview`, sample clip)
tsc clean, build ok, `npm test` 27/27. Exercised: duplicate, Delete key + undo, keyframe add/preset graph, compare split, 100% zoom, shortcuts popover, Clips tab, Space after a button click, scrub, split (button + S), undo/redo, trim, move, add title, apply look, add FX layer + select, all inspector tabs, Tweak tab, export dialog running to completion, drawer overlay at 390px. Viewports 1440, 1024, 820, 390.

## Not verified
Loading a real .cube file after the renderer fix (only the WebGL warning going away was confirmed), keyframe editing, audio cues, landing page on phone, Safari/Firefox. Use `vite preview`, not `python -m http.server`: the latter has no Range support so video seeking fails.
Sandbox quirks: Supabase and Google Fonts are blocked there (counter shows "—"), and repo access is read-only, so the user applies patches himself.
