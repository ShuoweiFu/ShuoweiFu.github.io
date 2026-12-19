/**
 * GLSL ES 3.00 sources for the browser liquid-glass simulation.
 * The composite fragment shader is also shown verbatim in the developer panel.
 */

export const BACKGROUND_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uTime;
uniform float uAspect;
uniform int uWallpaper;
uniform float uAnimated;
uniform sampler2D uTex;
uniform float uHasTex;
uniform vec2 uCover;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}

vec3 aurora(vec2 q, float t, float aspect) {
  vec3 col = mix(vec3(0.03, 0.09, 0.16), vec3(0.015, 0.03, 0.075), smoothstep(0.0, 1.0, vUv.y));
  vec2 sg = floor(q * 180.0);
  float star = step(0.9965, hash(sg));
  float tw = 0.6 + 0.4 * sin(t * 2.0 + hash(sg + 3.0) * 30.0);
  col += vec3(0.8, 0.9, 1.0) * star * tw * smoothstep(0.35, 0.9, vUv.y) * 0.9;
  float wave = sin(q.x * 1.6 + t * 0.25 + fbm(q * 1.3 + vec2(t * 0.05, 0.0)) * 2.2) * 0.18;
  float band1 = fbm(vec2(q.x * 0.9 + t * 0.05, (q.y + wave) * 2.6));
  float band2 = fbm(vec2(q.x * 1.7 - t * 0.07, (q.y + wave * 1.4) * 4.2) + 5.0);
  float lift = smoothstep(0.12, 0.55, q.y) * (1.0 - smoothstep(0.72, 0.98, q.y));
  float curtain = smoothstep(0.42, 0.78, band1) * (0.55 + 0.45 * band2) * lift;
  vec3 auroraCol = mix(vec3(0.05, 0.85, 0.62), vec3(0.12, 0.6, 0.95), smoothstep(0.3, 0.8, band2));
  col += auroraCol * curtain * 0.95;
  col += vec3(0.45, 1.0, 0.85) * pow(curtain, 3.0) * 0.25;
  float ridge = fbm(vec2(q.x * 1.4 + 2.0, 0.3));
  float hill = 0.16 + ridge * 0.16;
  col = mix(col, vec3(0.02, 0.04, 0.07), 1.0 - smoothstep(hill - 0.02, hill + 0.02, vUv.y));
  return col;
}

vec3 ocean(vec2 q, float t, float aspect) {
  vec3 deep = vec3(0.008, 0.06, 0.14);
  vec3 mid = vec3(0.02, 0.22, 0.36);
  vec3 lightC = vec3(0.06, 0.5, 0.6);
  vec3 col = mix(deep, mid, 1.0 - smoothstep(0.0, 0.75, vUv.y));
  col = mix(col, lightC, smoothstep(0.55, 1.0, vUv.y) * 0.75);
  vec2 sun = vec2(aspect * 0.78, 0.92);
  float sd = distance(q, sun);
  col += vec3(0.55, 0.9, 1.0) * exp(-sd * 3.0) * 0.55;
  float rays = fbm(vec2(atan(q.y - sun.y, q.x - sun.x) * 3.0 + t * 0.04, 1.0));
  col += vec3(0.35, 0.8, 0.95) * smoothstep(0.5, 0.8, rays) * exp(-sd * 1.6) * 0.25;
  float n = fbm(q * 2.4 + vec2(t * 0.08, -t * 0.05));
  float c1 = sin(q.x * 7.0 + n * 5.0 + t * 0.4) * sin(q.y * 9.0 - n * 4.0 - t * 0.3);
  float caust = pow(abs(c1), 4.0);
  col += vec3(0.35, 0.85, 0.95) * caust * (1.0 - smoothstep(0.0, 0.85, vUv.y)) * 0.55;
  float waves = smoothstep(0.75, 0.95, fbm(vec2(q.x * 2.2 + t * 0.12, q.y * 5.0)));
  col += vec3(0.5, 0.85, 0.95) * waves * 0.18;
  return col;
}

vec3 paper(vec2 q, float t, float aspect) {
  float fibre = fbm(vec2(q.x * 2.0, q.y * 9.0));
  float clouds = fbm(q * 1.8 + 3.0);
  vec3 col = mix(vec3(0.965, 0.945, 0.89), vec3(0.9, 0.87, 0.8), clouds * 0.7 + fibre * 0.15);
  vec2 blobC = vec2(aspect * 0.28 + 0.03 * sin(t * 0.2), 0.32);
  float bd = distance(q, blobC);
  float wash = 1.0 - smoothstep(0.05, 0.4 + 0.08 * fbm(q * 3.0), bd);
  col = mix(col, vec3(0.07, 0.08, 0.1), wash * 0.88);
  float strokeY = 0.56 + 0.06 * sin(q.x * 2.2) + 0.03 * fbm(q * vec2(2.0, 6.0));
  float stroke = (1.0 - smoothstep(0.0, 0.055, abs(q.y - strokeY)))
    * smoothstep(0.1, 0.35, q.x) * (1.0 - smoothstep(aspect - 0.55, aspect - 0.15, q.x));
  float dry = smoothstep(0.35, 0.65, fbm(vec2(q.x * 6.0 + t * 0.03, q.y * 26.0)));
  col = mix(col, vec3(0.06, 0.07, 0.09), stroke * (0.35 + 0.6 * dry));
  vec2 sealPos = vec2(aspect * 0.82, 0.24);
  vec2 sq = abs(q - sealPos);
  float seal = step(sq.x, 0.055) * step(sq.y, 0.055);
  float sealInner = step(sq.x, 0.04) * step(sq.y, 0.04);
  col = mix(col, vec3(0.72, 0.16, 0.12), seal * (0.55 + 0.4 * sealInner * noise(q * 90.0)));
  return col;
}

vec3 neon(vec2 q, float t, float aspect) {
  vec3 col = mix(vec3(0.015, 0.02, 0.05), vec3(0.04, 0.05, 0.12), vUv.y);
  float bx = q.x * 9.0;
  float bid = floor(bx);
  float bh = 0.22 + 0.42 * hash(vec2(bid, 2.0));
  float insideX = step(0.08, fract(bx));
  if (vUv.y < bh && insideX > 0.5) {
    col = mix(vec3(0.03, 0.04, 0.09), vec3(0.06, 0.08, 0.15), hash(vec2(bid, 7.0)));
    vec2 wg = vec2(bx * 3.0, vUv.y * 22.0);
    vec2 wid = floor(wg);
    float lit = step(0.78, hash(wid + bid * 13.0));
    vec2 wf = fract(wg);
    float win = step(0.25, wf.x) * step(wf.x, 0.75) * step(0.3, wf.y) * step(wf.y, 0.7);
    vec3 wcol = mix(vec3(0.13, 0.83, 0.93), vec3(0.98, 0.65, 0.2), hash(wid + 5.0));
    col += wcol * lit * win * 0.75;
  }
  float tubeY = 0.68 + 0.012 * sin(q.x * 9.0 + t * 1.5);
  float hglow = exp(-abs(q.y - tubeY) * 55.0);
  float hflick = 0.8 + 0.2 * sin(t * 7.0 + q.x * 3.0);
  col += vec3(0.13, 0.83, 0.93) * hglow * hflick * 0.95 * step(0.08, q.x) * step(q.x, max(aspect - 0.08, 0.09));
  float tubeX = 0.22 * aspect * 0.5 + 0.12;
  float vglow = exp(-abs(q.x - tubeX) * 60.0) * step(0.12, q.y) * step(q.y, 0.6);
  col += vec3(0.98, 0.65, 0.2) * vglow * (0.75 + 0.25 * sin(t * 5.0 + q.y * 14.0)) * 0.85;
  float refl = exp(-abs(q.y - (1.0 - tubeY * 0.62)) * 26.0) * 0.22;
  col += vec3(0.13, 0.83, 0.93) * refl * smoothstep(0.35, 1.0, fbm(vec2(q.x * 14.0, q.y * 40.0 + t * 0.4)));
  return col;
}

void main() {
  float t = uTime * uAnimated;
  vec2 q = vec2(vUv.x * uAspect, vUv.y);
  vec3 col;
  if (uWallpaper == 0) {
    col = aurora(q, t, uAspect);
  } else if (uWallpaper == 1) {
    col = ocean(q, t, uAspect);
  } else if (uWallpaper == 2) {
    col = paper(q, t, uAspect);
  } else if (uWallpaper == 3) {
    col = neon(q, t, uAspect);
  } else if (uHasTex > 0.5) {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    uv = (uv - 0.5) * uCover + 0.5;
    vec3 tex = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;
    // gentle cover pan so the "animated" switch has a visible meaning for photos
    col = mix(tex, aurora(q, t, uAspect), 0.0);
  } else {
    col = aurora(q, t, uAspect);
  }
  vec2 vc = vUv - 0.5;
  col *= 1.0 - dot(vc, vc) * 0.35;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

export const BLUR_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec2 uDir;
uniform float uSpread;
uniform int uMode;
void main() {
  vec3 c = texture(uTex, vUv).rgb;
  if (uMode == 0) {
    vec2 h = uTexel * 0.5;
    c = texture(uTex, vUv + vec2(h.x, h.y)).rgb;
    c += texture(uTex, vUv + vec2(-h.x, h.y)).rgb;
    c += texture(uTex, vUv + vec2(h.x, -h.y)).rgb;
    c += texture(uTex, vUv + vec2(-h.x, -h.y)).rgb;
    c *= 0.25;
  } else if (uMode == 1) {
    vec2 d = uDir * uTexel * uSpread;
    vec3 sum = c * 0.227027;
    sum += texture(uTex, vUv + d * 1.384615).rgb * 0.316216;
    sum += texture(uTex, vUv - d * 1.384615).rgb * 0.316216;
    sum += texture(uTex, vUv + d * 3.230769).rgb * 0.070270;
    sum += texture(uTex, vUv - d * 3.230769).rgb * 0.070270;
    c = sum;
  }
  outColor = vec4(c, 1.0);
}
`

export const COMPOSITE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 outColor;

uniform sampler2D uScene;
uniform sampler2D uBlurTex;
uniform vec2 uRes;          // canvas backing pixels
uniform vec4 uRect;         // glass rect: x, y, w, h (top-left origin, canvas px)
uniform float uRadius;      // corner radius, canvas px
uniform float uTime;
uniform float uRefraction;  // 0..1
uniform float uBlurAmount;  // 0..48 px
uniform float uFrost;       // 0..1
uniform float uTint;        // 0..1
uniform float uTone;        // 0 = light glass, 1 = dark glass
uniform float uFlow;        // 1 while animating, 0 when paused / static
uniform vec2 uPointer;      // pointer position, top-left canvas px
uniform float uPointerActive;
uniform float uUseBlur;     // 1 when a blurred level is bound

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = mat2(0.8, -0.6, 0.6, 0.8) * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 p = vec2(fc.x, uRes.y - fc.y);   // top-left pixel coordinates
  vec2 uv = fc / uRes;                   // GL uv for sampling the scene targets
  vec2 center = uRect.xy + uRect.zw * 0.5;
  vec2 halfSize = max(uRect.zw * 0.5, vec2(1.0));
  float radius = min(uRadius, min(halfSize.x, halfSize.y));
  float sdf = sdRoundBox(p - center, halfSize, radius);

  // ── outside: sharp scene + soft drop shadow around the glass ──
  vec3 bg = texture(uScene, uv).rgb;
  float shadow = (1.0 - smoothstep(0.0, 34.0, sdf)) * smoothstep(0.5, 4.0, sdf);
  bg *= 1.0 - shadow * 0.24;
  if (sdf > 0.0) {
    outColor = vec4(bg, 1.0);
    return;
  }

  // ── inside: refraction field (fbm water + pointer ripple + edge lens) ──
  float t = uTime * uFlow;
  vec2 offs = vec2(0.0);
  if (uRefraction > 0.001) {
    vec2 q = (p / uRes.y) * 3.2;
    float n1 = fbm(q + vec2(t * 0.12, -t * 0.08));
    float n2 = fbm(q * 1.4 + vec2(-t * 0.1, t * 0.13) + 7.3);
    vec2 swirl = vec2(n1, n2) - 0.5;
    if (uPointerActive > 0.5) {
      vec2 dp = p - uPointer;
      float dist = length(dp) + 0.001;
      float ripple = sin(dist * 0.09 - t * 5.0) * exp(-dist * 0.016);
      swirl += (dp / dist) * ripple * 0.9;
    }
    float edge = 1.0 - smoothstep(-52.0, 0.0, sdf); // 1 at the rim, 0 in the middle
    offs = swirl * (0.012 + 0.034 * edge) * uRefraction;
  }
  vec2 sampleUv = clamp(uv + offs, vec2(0.001), vec2(0.999));
  vec3 behind = uUseBlur > 0.5 ? texture(uBlurTex, sampleUv).rgb : texture(uScene, sampleUv).rgb;

  // chromatic dispersion at stronger refraction (red / blue split)
  if (uRefraction > 0.3) {
    vec2 ca = offs * 0.4;
    vec2 u1 = clamp(sampleUv + ca, vec2(0.001), vec2(0.999));
    vec2 u2 = clamp(sampleUv - ca, vec2(0.001), vec2(0.999));
    vec3 c1 = uUseBlur > 0.5 ? texture(uBlurTex, u1).rgb : texture(uScene, u1).rgb;
    vec3 c2 = uUseBlur > 0.5 ? texture(uBlurTex, u2).rgb : texture(uScene, u2).rgb;
    behind = vec3(c1.r, behind.g, c2.b);
  }
  // keep a little detail when the blur is very light
  if (uUseBlur > 0.5 && uBlurAmount < 6.0) {
    behind = mix(behind, texture(uScene, sampleUv).rgb, 1.0 - uBlurAmount / 6.0);
  }

  vec3 glassColor = mix(vec3(0.93, 0.96, 1.0), vec3(0.03, 0.05, 0.08), uTone);
  vec3 col = behind;
  // tint: colour temperature only
  col = mix(col, mix(col, glassColor, 0.6), uTint * 0.55);
  // frost: thickness — lifts toward the glass colour and flattens contrast
  float frost = clamp(uFrost, 0.0, 1.0);
  col = mix(col, glassColor, frost * 0.62);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, vec3(luma), frost * 0.18);
  col += (uTone < 0.5 ? 0.035 : -0.02) * (0.4 + frost);
  // caustics: two crossing waves ripple through the pane
  float caust = pow(abs(sin(p.x * 0.018 + t * 0.7 + noise(p * 0.01 + t * 0.1) * 4.0)
                      * sin(p.y * 0.015 - t * 0.5)), 6.0);
  col += vec3(0.55, 0.85, 0.95) * caust * 0.05 * uRefraction;
  // grain
  col += (hash(p + fract(uTime) * 17.0) - 0.5) * (0.028 + 0.035 * frost);
  // diagonal sheen sweep
  float sweep = sin((p.x + p.y) * 0.006 - uTime * 0.9);
  col += smoothstep(0.985, 1.0, sweep) * 0.05;

  // inner rim highlight (light from top-left) + top sheen
  vec2 rel = (p - center) / halfSize;
  float lightDir = clamp(dot(rel, normalize(vec2(-0.55, -0.75))) * 0.5 + 0.5, 0.0, 1.0);
  float rim = 1.0 - smoothstep(-5.0, -0.5, sdf);
  col += mix(0.18, 0.55, lightDir) * rim * 0.55;
  float topY = (p.y - (center.y - halfSize.y)) / max(uRect.w, 1.0);
  col += (1.0 - smoothstep(0.0, 0.24, topY)) * 0.10;
  // hairline edge stroke
  col = mix(col, glassColor * (uTone < 0.5 ? 0.72 : 1.7), (1.0 - smoothstep(-1.6, 0.0, sdf)) * 0.14);

  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`
