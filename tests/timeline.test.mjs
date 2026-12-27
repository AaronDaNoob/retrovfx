import test from 'node:test';
import assert from 'node:assert/strict';
import {
  interpolateKeyframes,
  getTransitionAlpha,
  calculatePlaybackRate,
  evaluateTimelineAt,
  splitClipAt,
} from '../src/engine/timelineEngine.ts';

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

  await t.test('clamps explicit fallback rate', () => {
    assert.equal(calculatePlaybackRate(undefined, 2.0, 5), 2.0);
    assert.equal(calculatePlaybackRate(undefined, 0.01, 5), 0.1);
    assert.equal(calculatePlaybackRate(undefined, 99, 5), 16.0);
  });
});

test('Timeline Engine: evaluateTimelineAt & splitClipAt', async (t) => {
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
