export const VERT = `#version 300 es
out vec2 vUv;
void main() {
  // full-screen triangle, no vertex buffers needed
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export const FRAG = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uVid;
uniform sampler2D uOsd;
uniform sampler3D uLutTex;
uniform vec2  uRes;       // output canvas size (px)
uniform vec2  uSrcTexel;  // 1 / source video size
uniform float uScale;     // source px per output px (>=1 means downscaling)
uniform float uTime;
uniform float uSplit;     // 0 = off, else x position of before/after divider

uniform float uBright, uContrast, uSat, uTemp, uSharp;
uniform float uCA, uBleed, uRadialCA;
uniform float uJitter, uBands, uSnow, uHead, uTapeStatic;
uniform float uScan, uLines, uCurve, uMask, uBarrelDist;
uniform float uHal, uHalR;
uniform float uGrain, uCGrain, uFlick, uVig;
uniform float uBlock, uPoster, uDropout, uTear, uFreeze;
uniform float uAscii, uAsciiSize, uAsciiShape, uAsciiPattern, uAsciiColor, uAsciiMix, uDither;
uniform float uGlitch, uGlitchBands, uGlitchRGB, uGlitchRepeat, uGlitchNoise;
uniform float uPsy, uPsyWave, uPsyZoom, uPsyPrism, uPsyCycle;
uniform float uFisheye, uKaleid, uMirrorMode;
uniform float uDuoMix, uDuoMode;
uniform float uPixelate, uEdgeGlow, uSolarize, uInvert;
uniform float uDitherMix, uDitherMode, uDitherPalette, uDitherScale, uDitherDepth;
uniform float uLutEnabled, uLutMix, uLutSize;
uniform float uOsdOn;
uniform vec2  uAspectFit;
uniform float uTransformScale, uTransformRot, uClipOpacity;

const vec3 LUMA = vec3(0.299, 0.587, 0.114);

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Source sample with a box pre-filter when we are downscaling a lot,
// so 1080p -> 240p does not alias, plus clean out-of-frame bounds for transform/aspect framing.
vec3 S(vec2 p) {
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec3(0.0);
  if (uScale < 1.5) return texture(uVid, p).rgb;
  vec2 d = uSrcTexel * uScale * 0.5;
  return 0.25 * (
    texture(uVid, clamp(p + vec2( d.x,  d.y), 0.0, 1.0)).rgb +
    texture(uVid, clamp(p + vec2(-d.x,  d.y), 0.0, 1.0)).rgb +
    texture(uVid, clamp(p + vec2( d.x, -d.y), 0.0, 1.0)).rgb +
    texture(uVid, clamp(p + vec2(-d.x, -d.y), 0.0, 1.0)).rgb);
}

vec2 frameUv(vec2 uv) {
  vec2 centered = uv - 0.5;
  float asp = uRes.x / max(1.0, uRes.y);
  vec2 metric = vec2(centered.x * asp, centered.y);
  float cs = cos(-uTransformRot);
  float sn = sin(-uTransformRot);
  vec2 rot = vec2(metric.x * cs - metric.y * sn, metric.x * sn + metric.y * cs);
  float sc = max(0.05, uTransformScale);
  vec2 unscaled = vec2(rot.x / asp, rot.y) / sc;
  vec2 fit = max(vec2(0.05), uAspectFit);
  return unscaled / fit + 0.5;
}

vec3 rgb2yuv(vec3 c) {
  float y = dot(c, LUMA);
  return vec3(y, (c.b - y) * 0.565, (c.r - y) * 0.713);
}
vec3 yuv2rgb(vec3 c) {
  float r = c.x + c.z / 0.713;
  float b = c.x + c.y / 0.565;
  float g = (c.x - 0.299 * r - 0.114 * b) / 0.587;
  return vec3(r, g, b);
}

void main() {
  vec2 px = 1.0 / uRes;

  // Before / after: the left side of the divider shows the untouched source
  // (scaled to the same output size so the comparison is like for like).
  vec2 baseUv = frameUv(vUv);
  vec3 raw = vec3(0.0);
  if (uSplit > 0.0) raw = S(baseUv);

  // ---------------------------------------------------------- CRT curvature
  vec2 suv = baseUv;
  vec2 osdUv = vUv;
  float edge = 1.0;
  float warpAmt = uCurve + uBarrelDist * 0.7;
  if (warpAmt > 0.0) {
    vec2 c = vUv * 2.0 - 1.0;
    c *= 1.0 - warpAmt * 0.05;
    c *= 1.0 + (uCurve * 0.14 + uBarrelDist * 0.22) * dot(c, c);
    vec2 cUv = c * 0.5 + 0.5;
    suv = frameUv(cUv);
    osdUv = cUv;
    vec2 e = smoothstep(vec2(0.0), vec2(0.012), cUv) * smoothstep(vec2(0.0), vec2(0.012), 1.0 - cUv);
    edge = e.x * e.y;
  }

  // ---------------------------------------------------------- tape distortion
  float T = floor(uTime * 25.0);
  float lr = floor(osdUv.y * 240.0);               // VHS-ish line index
  float dx = 0.0;

  // per-line jitter + slow wobble
  dx += (hash(vec2(lr, T)) - 0.5) * uJitter * 0.012;
  dx += uJitter * 0.0025 * sin(osdUv.y * 9.0 + uTime * 2.3);

  // travelling tracking-error band
  float bd = abs(fract(osdUv.y - uTime * 0.07 + 0.5) - 0.5);
  float bandMask = smoothstep(0.09, 0.0, bd) * (0.5 + 0.5 * sin(uTime * 0.9));
  dx += bandMask * uBands * (0.03 * sin(osdUv.y * 220.0 + uTime * 11.0) + (hash(vec2(lr, T + 7.0)) - 0.5) * 0.08);

  // head-switching zone along the bottom edge
  float hh = uHead * 0.07;
  float hm = hh > 0.0 ? clamp(1.0 - osdUv.y / hh, 0.0, 1.0) : 0.0;
  dx += hm * hm * 0.07 * uHead * (0.6 + (hash(vec2(lr, T + 3.0)) - 0.5) * 1.2);

  suv.x += dx;
  osdUv.x += dx;

  // ---------------------------------------------------------- optics / stylize
  if (uMirrorMode > 0.5) {
    if (uMirrorMode < 1.5) suv.x = 1.0 - abs(suv.x * 2.0 - 1.0) * 0.5;
    else if (uMirrorMode < 2.5) suv.y = 1.0 - abs(suv.y * 2.0 - 1.0) * 0.5;
    else suv = 1.0 - abs(suv * 2.0 - 1.0) * 0.5;
  }
  if (uKaleid >= 2.0) {
    vec2 kp = suv - 0.5;
    float r = length(kp);
    float seg = 6.2831853 / floor(uKaleid);
    float a = abs(mod(atan(kp.y, kp.x), seg) - seg * 0.5);
    suv = clamp(vec2(cos(a), sin(a)) * r + 0.5, 0.001, 0.999);
  }
  if (uFisheye > 0.0) {
    vec2 fp = suv * 2.0 - 1.0;
    float r2 = dot(fp, fp);
    fp *= mix(1.0, 0.7 + 0.5 * r2, uFisheye);
    suv = clamp(fp * 0.5 + 0.5, 0.0, 1.0);
  }
  if (uPixelate > 0.0) {
    float cells = mix(220.0, 24.0, uPixelate);
    vec2 gridSz = vec2(cells * (uRes.x / max(1.0, uRes.y)), cells);
    suv = (floor(suv * gridSz) + 0.5) / gridSz;
  }

  // ---------------------------------------------------------- sampling
  vec2 corner = vUv - 0.5;
  float ca = uCA * 0.008 * (1.0 + uRadialCA * dot(corner, corner) * 6.0);
  vec3 c = vec3(S(suv + vec2(ca, 0.0)).r, S(suv).g, S(suv - vec2(ca, 0.0)).b);

  if (uEdgeGlow > 0.0) {
    vec2 ep = uSrcTexel * 1.5;
    float dx = dot(S(suv + vec2(ep.x, 0.0)) - S(suv - vec2(ep.x, 0.0)), LUMA);
    float dy = dot(S(suv + vec2(0.0, ep.y)) - S(suv - vec2(0.0, ep.y)), LUMA);
    float edgeGlow = clamp(length(vec2(dx, dy)) * 4.0, 0.0, 1.0);
    c = mix(c, c * 0.2 + vec3(0.16, 0.95, 0.85) * edgeGlow * 1.5, uEdgeGlow);
  }

  // chroma bleed: smear chroma to the right like tape colour-under
  if (uBleed > 0.0) {
    vec3 y0 = rgb2yuv(c);
    vec2 acc = y0.yz;
    float ws = 1.0;
    for (int i = 1; i <= 6; i++) {
      float w = 1.0 - float(i) / 7.0;
      vec2 sc = rgb2yuv(S(suv - vec2(float(i) * uBleed * 0.004, 0.0))).yz;
      acc += sc * w;
      ws += w;
    }
    c = yuv2rgb(vec3(y0.x, acc / ws));
  }

  // blur / sharpen
  if (uSharp != 0.0) {
    vec2 o = px * (1.0 + abs(uSharp) * 1.5);
    vec3 nb = 0.25 * (S(suv + vec2(o.x, 0.0)) + S(suv - vec2(o.x, 0.0)) + S(suv + vec2(0.0, o.y)) + S(suv - vec2(0.0, o.y)));
    if (uSharp > 0.0) c += (c - nb) * uSharp * 2.0;
    else c = mix(c, nb, -uSharp);
  }

  // halation: warm bleed from bright areas
  if (uHal > 0.0) {
    float R = uHalR * 0.03;
    vec2 asp = vec2(uRes.y / uRes.x, 1.0);
    vec3 acc = vec3(0.0);
    for (int k = 1; k <= 2; k++) {
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.785398 + float(k) * 0.4;
        vec3 s = S(suv + vec2(cos(a), sin(a)) * asp * R * float(k));
        acc += s * smoothstep(0.55, 1.0, dot(s, LUMA));
      }
    }
    acc /= 16.0;
    c += acc * vec3(1.0, 0.45, 0.2) * uHal * 2.2;
  }

  // ---------------------------------------------------------- colour grade + stylize palettes
  c += uBright;
  c = (c - 0.5) * uContrast + 0.5;
  c = mix(vec3(dot(c, LUMA)), c, uSat);
  c *= vec3(1.0 + uTemp * 0.14, 1.0 + uTemp * 0.02, 1.0 - uTemp * 0.14);
  if (uDuoMix > 0.0) {
    vec3 l = vec3(dot(c, LUMA));
    vec3 palette = uDuoMode < 0.5 ? vec3(l.r * 1.4, l.g * 0.55, l.b * 0.08)
      : uDuoMode < 1.5 ? vec3(l.r * 0.12, l.g * 1.2, l.b * 0.3)
      : uDuoMode < 2.5 ? vec3(l.r * 1.15, l.g * 0.72, l.b * 0.3)
      : uDuoMode < 3.5 ? vec3(l.r * 0.1, l.g * 0.75, l.b * 1.2)
      : vec3(l.b, l.g, l.r);
    c = mix(c, palette, uDuoMix);
  }
  if (uSolarize > 0.0) c = mix(c, smoothstep(0.22, 0.78, 1.0 - c), uSolarize);
  if (uInvert > 0.0) c = mix(c, 1.0 - c, uInvert);
  if (uDitherMix > 0.0) {
    float scale = max(1.0, uDitherScale);
    vec2 cell = floor(gl_FragCoord.xy / scale);
    float bayer4[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
    int bx = int(mod(cell.x, 4.0));
    int by = int(mod(cell.y, 4.0));
    float threshold = (bayer4[by * 4 + bx] / 16.0 - 0.5) * uDitherDepth;
    vec3 source = clamp(c + threshold, 0.0, 1.0);
    vec3 palette;
    if (uDitherPalette < 0.5) palette = vec3(0.05, 0.12, 0.08) + step(0.5, dot(source, LUMA)) * vec3(0.45, 0.95, 0.55);
    else if (uDitherPalette < 1.5) palette = vec3(0.16, 0.06, 0.02) + step(0.5, dot(source, LUMA)) * vec3(1.0, 0.62, 0.2);
    else if (uDitherPalette < 2.5) palette = step(0.5, dot(source, LUMA)) * vec3(1.0);
    else palette = vec3(0.08, 0.02, 0.04) + step(0.5, dot(source, LUMA)) * vec3(0.95, 0.12, 0.2);
    if (uDitherMode > 0.5) {
      float levels = mix(2.0, 6.0, 1.0 - uDitherDepth);
      palette = floor(source * levels + threshold) / levels;
    }
    c = mix(c, palette, uDitherMix);
  }

  if (uLutEnabled > 0.5 && uLutMix > 0.0) {
    float lutSz = max(2.0, uLutSize);
    vec3 clampedC = clamp(c, 0.0, 1.0);
    vec3 uvw = clampedC * ((lutSz - 1.0) / lutSz) + (0.5 / lutSz);
    vec3 lutColor = texture(uLutTex, uvw).rgb;
    c = mix(c, lutColor, uLutMix);
  }

  // ---------------------------------------------------------- OSD (rides on the tape wobble)
  if (uOsdOn > 0.5) {
    vec4 o = texture(uOsd, osdUv);
    c = mix(c, o.rgb, o.a);
  }

  // ---------------------------------------------------------- CRT scanlines + mask
  if (uScan > 0.0) {
    float L = min(uLines, uRes.y * 0.5);
    float s = 0.5 + 0.5 * cos(vUv.y * L * 6.28318);
    c *= (1.0 - uScan * s * 0.85) * (1.0 + uScan * 0.2);
  }
  if (uMask > 0.0) {
    float xm = mod(floor(vUv.x * uRes.x), 3.0);
    vec3 m = xm < 1.0 ? vec3(1.0, 0.5, 0.5) : (xm < 2.0 ? vec3(0.5, 1.0, 0.5) : vec3(0.5, 0.5, 1.0));
    c *= mix(vec3(1.0), m * 1.3, uMask);
  }

  // ---------------------------------------------------------- noise
  float T2 = floor(uTime * 30.0);
  vec2 gp = floor(gl_FragCoord.xy / max(1.0, floor(uRes.y / 360.0)));

  if (uSnow > 0.0) {
    // short horizontal static streaks
    float lrand = hash(vec2(lr, T2 + 3.0));
    float streak = step(1.0 - uSnow * 0.05, lrand);
    float xs = hash(vec2(lr, T2 + 9.0));
    float seg = step(xs, suv.x) * step(suv.x, xs + 0.1 + 0.3 * hash(vec2(lr, T2 + 5.0)));
    c = mix(c, vec3(hash(gp * 1.3 + T2)), streak * seg * 0.85);
    // drifting snow band
    float sb = smoothstep(0.06, 0.0, abs(fract(suv.y - uTime * 0.045 + 0.3) - 0.5));
    float amp = 0.5 + 0.5 * sin(uTime * 0.7 + 1.3);
    c = mix(c, vec3(hash(gp + T2 * 3.0)), sb * uSnow * 0.35 * amp);
  }
  if (uTapeStatic > 0.0) {
    float burstLine = step(1.0 - uTapeStatic * 0.08, hash(vec2(lr, T2 * 1.7 + 13.0)));
    float burstNoise = hash(vec2(floor(suv.x * 160.0), lr + T2 * 5.0));
    c = mix(c, vec3(burstNoise), burstLine * uTapeStatic * 0.7);
  }
  if (hm > 0.0) {
    c = mix(c, vec3(hash(gp + vec2(T2, 1.0)) * 1.1), hm * clamp(uHead, 0.0, 1.0) * 0.55);
  }

  if (uGrain > 0.0) c += (hash(gp + T2 * vec2(17.3, 5.1)) - 0.5) * uGrain * 0.45;
  if (uCGrain > 0.0) {
    vec3 cn = vec3(hash(gp + T2 * 1.7 + 11.0), hash(gp + T2 * 2.3 + 37.0), hash(gp + T2 * 3.1 + 71.0)) - 0.5;
    c += cn * uCGrain * 0.35;
  }
  if (uFlick > 0.0) c *= 1.0 + (hash(vec2(floor(uTime * 18.0) * 0.37, 1.0)) - 0.5) * uFlick * 0.35;

  if (uVig > 0.0) {
    vec2 vc = vUv - 0.5;
    c *= clamp(1.0 - uVig * dot(vc, vc) * 2.4, 0.0, 1.0);
  }

  if (uBlock > 0.0) {
    vec2 b = floor(vUv * mix(160.0, 34.0, uBlock)) / mix(160.0, 34.0, uBlock);
    float blockNoise = hash(b * 17.0 + floor(uTime * 8.0));
    c *= 1.0 - step(0.82, blockNoise) * uBlock * 0.28;
    c += (blockNoise - 0.5) * uBlock * 0.08;
  }
  if (uPoster > 0.0) {
    float levels = mix(48.0, 5.0, uPoster);
    vec3 quant = floor(c * levels) / levels;
    c = mix(c, quant, uPoster * 0.85);
  }
  if (uDropout > 0.0) {
    float d = hash(floor(vec2(vUv.x * 320.0, vUv.y * 180.0)) + floor(uTime * 19.0));
    c = mix(c, vec3(d > 0.52 ? 0.02 : 0.0), step(1.0 - uDropout * 0.09, d) * uDropout);
  }
  if (uTear > 0.0) {
    float tearLine = step(0.94 - uTear * 0.12, hash(vec2(floor(vUv.y * 90.0), floor(uTime * 7.0))));
    c = mix(c, vec3(hash(vec2(floor(vUv.x * 120.0), floor(uTime * 31.0)))), tearLine * uTear * 0.7);
  }
  if (uFreeze > 0.0) {
    float freezeBand = smoothstep(0.02, 0.0, abs(fract(vUv.y * 9.0 + uTime * 0.18) - 0.5));
    c = mix(c, vec3(dot(c, LUMA)), freezeBand * uFreeze * 0.35);
  }

  if (uPsy > 0.0) {
    vec2 pc = vUv - 0.5;
    float radius = length(pc);
    float angle = atan(pc.y, pc.x);
    float wave = sin(angle * 7.0 + radius * 34.0 - uTime * 2.2) * uPsyWave * 0.08;
    vec2 direction = length(pc) > 0.0001 ? normalize(pc) : vec2(0.0);
    vec2 warped = vUv + direction * wave;
    float zoom = 1.0 + sin(uTime * 0.7) * uPsyZoom * 0.12;
    warped = clamp((warped - 0.5) * zoom + 0.5, 0.001, 0.999);
    float prism = uPsyPrism * 0.02;
    vec3 psychedelic = vec3(S(warped + vec2(prism, 0.0)).r, S(warped).g, S(warped - vec2(prism, 0.0)).b);
    float hueShift = uPsyCycle * (0.5 + 0.5 * sin(uTime * 0.8 + radius * 12.0));
    psychedelic = mix(psychedelic, psychedelic.gbr, hueShift * 0.65);
    c = mix(c, psychedelic, uPsy);
  }

  if (uGlitch > 0.0) {
    float lineId = floor(vUv.y * 180.0);
    float burst = step(0.72, hash(vec2(lineId, floor(uTime * 12.0)))) * uGlitchBands;
    float shift = (hash(vec2(lineId, floor(uTime * 18.0))) - 0.5) * uGlitchRGB * uGlitch * 0.12;
    vec3 shifted = vec3(S(suv + vec2(shift, 0.0)).r, c.g, S(suv - vec2(shift, 0.0)).b);
    c = mix(c, shifted, uGlitch * uGlitchRGB);
    c = mix(c, vec3(hash(vec2(floor(vUv.x * 220.0), lineId + floor(uTime * 20.0)))), burst * uGlitch * 0.65);
    float echo = step(0.8, hash(vec2(floor(vUv.x * 90.0), floor(uTime * 5.0)))) * uGlitchRepeat * uGlitch;
    c = mix(c, c.bgr, echo);
    c += (hash(gl_FragCoord.xy * 0.7 + floor(uTime * 30.0)) - 0.5) * uGlitchNoise * uGlitch * 0.28;
  }

  if (uAscii > 0.0) {
    vec2 grid = vec2(max(2.0, uAsciiSize), max(3.0, uAsciiSize * mix(1.0, 1.6, uAsciiPattern)));
    vec2 cell = floor(vUv * uRes / grid);
    vec2 local = fract(vUv * uRes / grid);
    float lum = dot(c, LUMA);
    float threshold = (floor(lum * 9.0) / 9.0) * 0.72 + hash(cell + floor(uTime * 2.0)) * uDither * 0.12;
    float line = step(0.08 + uAsciiPattern * 0.08, local.y) * step(local.y, 0.92 - uAsciiPattern * 0.08);
    float bars = step(0.12, local.x) * step(local.x, 0.88);
    vec2 shapePos = local - 0.5;
    float dotShape = 1.0 - smoothstep(0.18, 0.48, length(shapePos));
    float glyph = step(threshold, hash(floor(local * vec2(5.0, 7.0)) + cell * 0.17));
    float ink = mix(dotShape, glyph * line * bars, uAsciiShape);
    float hue = mod(uAsciiColor, 360.0) / 60.0;
    float chroma = 1.0;
    float xh = chroma * (1.0 - abs(mod(hue, 2.0) - 1.0));
    vec3 terminal = hue < 1.0 ? vec3(chroma, xh, 0.0) : hue < 2.0 ? vec3(xh, chroma, 0.0) : hue < 3.0 ? vec3(0.0, chroma, xh) : hue < 4.0 ? vec3(0.0, xh, chroma) : hue < 5.0 ? vec3(xh, 0.0, chroma) : vec3(chroma, 0.0, xh);
    vec3 asciiColor = terminal * (0.35 + lum * 1.5) * ink;
    c = mix(c, asciiColor, uAscii * uAsciiMix);
  }

  c *= edge * clamp(uClipOpacity, 0.0, 1.0);
  if (uSplit > 0.0 && vUv.x < uSplit) c = raw;

  // tiny dither to hide banding in dark gradients
  c += (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0;
  outColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`
