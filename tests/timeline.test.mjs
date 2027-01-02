import test from 'node:test';
import assert from 'node:assert/strict';
import {
  interpolateKeyframes,
  getTransitionAlpha,
  calculatePlaybackRate,
  calculateAudioGain,
  evaluateTimelineAt,
  placeEffectClip,
  splitClipAt,
  moveClip,
  trimClipEdge,
  duplicateClip,
  deleteClip,
  snapTime,
  computeExportWindow,
  getAspectDimensions,
} from '../src/engine/timelineEngine.ts';
import {
  createHistory,
  pushHistory,
  replacePresent,
  undoHistory,
  redoHistory,
  canUndo,
  canRedo,
} from '../src/engine/history.ts';
import { defaultSettings, defaultValues, BITRATE_STOPS } from '../src/engine/params.ts';
import { PRESETS, applyPreset } from '../src/engine/presets.ts';
import { buildUniforms } from '../src/engine/uniforms.ts';

test('Timeline Engine: interpolateKeyframes', async (t) => {
  await t.test('returns default value for empty or undefined keyframes', () => {
    assert.equal(interpolateKeyframes([], 5, 10, 0.5), 0.5);
    assert.equal(interpolateKeyframes(undefined, 5, 10, 0.25), 0.25);
  });

  await t.test('returns single keyframe value across entire clip', () => {
    const kfs = [{ id: '1', time: 2, value: 0.8 }];
    assert.equal(interpolateKeyframes(kfs, 0, 10), 0.8);
    assert.equal(interpolateKeyframes(kfs, 5, 10), 0.8);
  });

  await t.test('linearly interpolates between unsorted keyframes', () => {
    const kfs = [
      { id: '2', time: 4, value: 1 },
      { id: '1', time: 2, value: 0 },
    ];
    assert.equal(interpolateKeyframes(kfs, 2, 10), 0);
    assert.equal(interpolateKeyframes(kfs, 3, 10), 0.5);
    assert.equal(interpolateKeyframes(kfs, 4, 10), 1);
  });

  await t.test('clamps t < 0, t > duration, and outside keyframe range', () => {
    const kfs = [
      { id: '1', time: 2, value: 0.2 },
      { id: '2', time: 4, value: 0.8 },
    ];
    assert.equal(interpolateKeyframes(kfs, -3, 10), 0.2);
    assert.equal(interpolateKeyframes(kfs, 1, 10), 0.2);
    assert.equal(interpolateKeyframes(kfs, 5, 10), 0.8);
    assert.equal(interpolateKeyframes(kfs, 25, 10), 0.8);
  });
});

test('Timeline Engine: getTransitionAlpha', async (t) => {
  await t.test('returns 1.0 for none or undefined transition', () => {
    assert.equal(getTransitionAlpha('none', 0.1, 10), 1.0);
    assert.equal(getTransitionAlpha(undefined, 0.0, 10), 1.0);
  });

  await t.test('calculates fade-in, mid-clip plateau, and fade-out alpha curve', () => {
    assert.equal(getTransitionAlpha('dissolve', 0, 10), 0);
    assert.equal(getTransitionAlpha('dissolve', 0.25, 10), 0.5);
    assert.equal(getTransitionAlpha('dissolve', 0.5, 10), 1.0);
    assert.equal(getTransitionAlpha('dissolve', 5.0, 10), 1.0);
    assert.equal(getTransitionAlpha('dissolve', 9.5, 10), 1.0);
    assert.equal(getTransitionAlpha('dissolve', 9.75, 10), 0.5);
    assert.equal(getTransitionAlpha('dissolve', 10, 10), 0);
  });

  await t.test('clamps transition window to half clip duration on short clips', () => {
    assert.equal(getTransitionAlpha('glitch', 0.2, 0.4, 0.5), 1.0);
    assert.equal(getTransitionAlpha('glitch', 0.1, 0.4, 0.5), 0.5);
  });
});

test('Timeline Engine: calculatePlaybackRate', async (t) => {
  await t.test('returns static rates for fixed speed modes', () => {
    assert.equal(calculatePlaybackRate('0.25x', 1, 5), 0.25);
    assert.equal(calculatePlaybackRate('1.0x', 0.5, 5), 1.0);
    assert.equal(calculatePlaybackRate('4.0x', 1, 5), 4.0);
  });

  await t.test('variable speed ramp stays strictly bounded within [0.5, 2.5]', () => {
    for (let time = 0; time <= 10; time += 0.25) {
      const rate = calculatePlaybackRate('ramp', undefined, time);
      assert.ok(rate >= 0.5 && rate <= 2.5, `rate ${rate} out of bounds at t=${time}`);
    }
    assert.equal(calculatePlaybackRate('ramp', undefined, 0.5), 2.5);
    assert.equal(calculatePlaybackRate('ramp', undefined, 1.5), 0.5);
  });

  await t.test('clamps explicit fallback rate within [0.25, 4.0]', () => {
    assert.equal(calculatePlaybackRate(undefined, 2.0, 5), 2.0);
    assert.equal(calculatePlaybackRate(undefined, 0.01, 5), 0.25);
    assert.equal(calculatePlaybackRate(undefined, 99, 5), 4.0);
  });
});

test('Timeline Engine: move, trim, snap, duplicate, delete, split, and export window', async (t) => {
  const base = [
    { id: 'v1', name: 'Clip 1', start: 0, duration: 10, type: 'video', track: 0, keyframes: [] },
    { id: 'v2', name: 'Clip 2', start: 12, duration: 4, type: 'video', track: 0, keyframes: [] },
  ];

  await t.test('snapTime snaps near playhead and clip boundaries', () => {
    assert.equal(snapTime(10.1, base, 'v2', 5), 10);
    assert.equal(snapTime(5.15, base, 'v2', 5), 5);
    assert.equal(snapTime(7.0, base, 'v2', 5), 7);
  });

  await t.test('moveClip clamps negative start and respects snapping', () => {
    const neg = moveClip(base, 'v1', -5);
    assert.equal(neg[0].start, 0);
    const snapped = moveClip(base, 'v2', 10.12, { snap: true, playhead: 3 });
    assert.equal(snapped[1].start, 10);
  });

  await t.test('trimClipEdge enforces minDuration on start/end and prevents zero-length trims', () => {
    const trimStartTooFar = trimClipEdge(base, 'v1', 'start', 9.95, { minDuration: 0.25 });
    assert.equal(trimStartTooFar[0].duration, 0.25);
    assert.equal(trimStartTooFar[0].start, 9.75);

    const trimEndZero = trimClipEdge(base, 'v1', 'end', -2, { minDuration: 0.25 });
    assert.equal(trimEndZero[0].duration, 0.25);

    const trimEndMax = trimClipEdge(base, 'v1', 'end', 25, { maxDuration: 10 });
    assert.equal(trimEndMax[0].duration, 10);
  });

  await t.test('duplicateClip and deleteClip behave cleanly', () => {
    const duped = duplicateClip(base, 'v1');
    assert.equal(duped.length, 3);
    assert.equal(duped[2].start, 10);
    assert.equal(duped[2].duration, 10);
    const deleted = deleteClip(duped, duped[2].id);
    assert.equal(deleted.length, 2);
    assert.deepEqual(deleted, base);
  });

  await t.test('computeExportWindow handles empty clips, zero duration, and trimmed video bounds', () => {
    assert.deepEqual(computeExportWindow([], 0), { startTime: 0, endTime: 0 });
    assert.deepEqual(computeExportWindow([], 12), { startTime: 0, endTime: 12 });
    const trimmed = [{ id: 'v', name: 'V', start: 2, duration: 5, type: 'video', track: 0 }];
    assert.deepEqual(computeExportWindow(trimmed, 12), { startTime: 2, endTime: 7 });
  });

  await t.test('splitClipAt splits clip and partitions keyframes accurately', () => {
    const clips = [
      {
        id: 'c1',
        name: 'Clip',
        start: 2,
        duration: 8,
        type: 'video',
        track: 0,
        keyframes: [
          { id: 'k1', time: 1, value: 0.2 },
          { id: 'k2', time: 6, value: 0.9 },
        ],
      },
    ];
    const split = splitClipAt(clips, 'c1', 6);
    assert.equal(split.length, 2);
    assert.equal(split[0].start, 2);
    assert.equal(split[0].duration, 4);
    assert.equal(split[0].keyframes.length, 1);
    assert.equal(split[1].start, 6);
    assert.equal(split[1].duration, 4);
    assert.equal(split[1].keyframes[0].time, 2);

    const unchanged = splitClipAt(clips, 'c1', 2.05);
    assert.equal(unchanged.length, 1);
  });
});

test('Timeline Engine: evaluateTimelineAt, audio fades, and aspect ratios', async (t) => {
  await t.test('evaluates active video clip, keyframes, transition, speed, and text overlays', () => {
    const clips = [
      {
        id: 'v1',
        name: 'Main',
        start: 0,
        duration: 10,
        type: 'video',
        track: 0,
        transition: 'glitch',
        speedMode: '0.25x',
        keyframeTarget: 'sat',
        keyframes: [
          { id: 'k1', time: 0, value: 0 },
          { id: 'k2', time: 10, value: 1 },
        ],
      },
      {
        id: 't1',
        name: 'Title',
        start: 2,
        duration: 4,
        type: 'text',
        content: 'HELLO',
        track: 2,
      },
    ];

    const early = evaluateTimelineAt(clips, 0.25);
    assert.equal(early.playbackRate, 0.25);
    assert.equal(early.transitionType, 'glitch');
    assert.equal(early.transitionAlpha, 0.5);
    assert.equal(early.activeTextClips.length, 0);

    const mid = evaluateTimelineAt(clips, 5);
    assert.equal(mid.transitionAlpha, 1.0);
    assert.equal(mid.keyframeTarget, 'sat');
    assert.equal(mid.keyframeValue, 0.5);
    assert.equal(mid.activeTextClips.length, 1);
    assert.equal(mid.activeTextClips[0].content, 'HELLO');
  });

  await t.test('calculateAudioGain applies fadeIn and fadeOut envelopes', () => {
    assert.equal(calculateAudioGain(1, 2, 2, 0, 10), 0);
    assert.equal(calculateAudioGain(1, 2, 2, 1, 10), 0.5);
    assert.equal(calculateAudioGain(1, 2, 2, 5, 10), 1);
    assert.equal(calculateAudioGain(1, 2, 2, 9, 10), 0.5);
    assert.equal(calculateAudioGain(5, 0, 0, 5, 10), 2);
  });

  await t.test('getAspectDimensions produces even pixel sizes for all studio aspect ratios', () => {
    assert.deepEqual(getAspectDimensions(1920, 1080, 'source'), { w: 1920, h: 1080 });
    assert.deepEqual(getAspectDimensions(1920, 1080, '1:1'), { w: 1080, h: 1080 });
    const vertical = getAspectDimensions(1920, 1080, '9:16');
    assert.equal(vertical.w % 2, 0);
    assert.equal(vertical.h % 2, 0);
    assert.ok(vertical.h > vertical.w);
    const portrait = getAspectDimensions(1920, 1080, '4:5');
    assert.ok(portrait.h > portrait.w);
  });
});

test('History Engine: undo/redo state transitions & bounds', () => {
  let h = createHistory({ val: 0 });
  assert.equal(canUndo(h), false);
  assert.equal(canRedo(h), false);
  assert.equal(undoHistory(h), h);
  assert.equal(redoHistory(h), h);

  h = pushHistory(h, { val: 1 }, 3);
  h = pushHistory(h, { val: 2 }, 3);
  h = pushHistory(h, { val: 3 }, 3);
  h = pushHistory(h, { val: 4 }, 3);
  assert.equal(h.past.length, 3);
  assert.equal(h.present.val, 4);

  h = undoHistory(h);
  assert.equal(h.present.val, 3);
  assert.equal(canRedo(h), true);

  h = redoHistory(h);
  assert.equal(h.present.val, 4);

  h = replacePresent(h, { val: 40 });
  assert.equal(h.present.val, 40);
  assert.equal(h.past.length, 3);

  h = undoHistory(h);
  h = pushHistory(h, { val: 99 }, 3);
  assert.equal(canRedo(h), false);
});

test('Settings, Presets & Shader Uniforms: reset and extreme values', () => {
  const base = defaultSettings();
  const defs = defaultValues();
  assert.equal(base.v.bright, defs.bright);
  assert.equal(base.v.sat, defs.sat);
  assert.ok(BITRATE_STOPS.length >= 2);
  assert.ok(PRESETS.length >= 60);

  const vhs = PRESETS.find((p) => p.id === 'vhs94');
  assert.ok(vhs);
  const applied = applyPreset(base, vhs);
  assert.equal(applied.enabled.tape, true);
  assert.equal(applied.enabled.crt, true);

  const u = buildUniforms(applied, {
    w: 1080,
    h: 1920,
    vw: 1920,
    vh: 1080,
    now: 1.5,
    osdOn: true,
    split: 0.5,
    timeline: evaluateTimelineAt([], 0),
  });
  assert.deepEqual(u.uRes, [1080, 1920]);
  assert.equal(u.uTransformScale, 1);
  assert.equal(u.uClipOpacity, 1);
  assert.ok(u.uAspectFit[0] === 1 && u.uAspectFit[1] < 1);

  const uPillar = buildUniforms(applied, {
    w: 1920,
    h: 1080,
    vw: 1080,
    vh: 1920,
    now: 1.5,
    osdOn: false,
    split: 0,
    timeline: evaluateTimelineAt([], 0),
  });
  assert.ok(uPillar.uAspectFit[0] < 1 && uPillar.uAspectFit[1] === 1);
});

test('placeEffectClip never puts effects on the text or audio tracks', () => {
  const clips = [];
  for (let i = 0; i < 4; i++) {
    clips.push(placeEffectClip(clips, { id: `e${i}`, name: 'fx', start: 0, duration: 4, type: 'effect', track: 1 }));
  }
  assert.deepEqual(clips.map((c) => c.track), [1, 4, 5, 6]);
  assert.deepEqual(clips.map((c) => c.layer), [0, 1, 2, 3]);
});
