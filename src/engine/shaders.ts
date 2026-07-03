// WebGL2 (GLSL ES 3.00) shader sources for the editing pipeline.

export const VERT = /* glsl */ `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`

// Pass 1 — all tonal / color adjustments.
export const COLOR_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;

uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_whites;
uniform float u_blacks;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_temperature;
uniform float u_tint;
uniform float u_hue;
uniform float u_gamma;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c) {
  vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void main() {
  vec3 color = texture(u_tex, v_uv).rgb;

  // Exposure (in stops) and brightness (additive)
  color *= pow(2.0, u_exposure / 50.0);
  color += u_brightness / 250.0;

  // White balance: temperature (blue<->amber) & tint (green<->magenta)
  float temp = u_temperature / 100.0;
  float tnt = u_tint / 100.0;
  color.r += temp * 0.12;
  color.b -= temp * 0.12;
  color.g -= tnt * 0.10;
  color.r += tnt * 0.05;
  color.b += tnt * 0.05;

  color = clamp(color, 0.0, 1.0);

  // Tone regions (shadows / highlights / whites / blacks)
  float luma = dot(color, LUMA);
  float sMask = 1.0 - smoothstep(0.0, 0.5, luma);
  float hMask = smoothstep(0.5, 1.0, luma);
  float wMask = smoothstep(0.6, 1.0, luma);
  float bMask = 1.0 - smoothstep(0.0, 0.4, luma);
  color += (u_shadows / 100.0) * 0.5 * sMask;
  color += (u_highlights / 100.0) * 0.5 * hMask;
  color += (u_whites / 100.0) * 0.35 * wMask;
  color += (u_blacks / 100.0) * 0.35 * bMask;
  color = clamp(color, 0.0, 1.0);

  // Contrast around mid grey
  float c = 1.0 + u_contrast / 100.0;
  color = (color - 0.5) * c + 0.5;
  color = clamp(color, 0.0, 1.0);

  // Gamma (mid-tone lift). Positive = brighter mids.
  float g = pow(2.0, -u_gamma / 120.0);
  color = pow(max(color, 0.0), vec3(g));

  // Hue rotation
  if (abs(u_hue) > 0.001) {
    vec3 hsv = rgb2hsv(color);
    hsv.x = fract(hsv.x + u_hue / 360.0);
    color = hsv2rgb(hsv);
  }

  // Vibrance (protects already-saturated pixels)
  float mx = max(color.r, max(color.g, color.b));
  float mn = min(color.r, min(color.g, color.b));
  float sat = mx - mn;
  float vib = (u_vibrance / 100.0) * (1.0 - sat);
  float l1 = dot(color, LUMA);
  color = mix(vec3(l1), color, 1.0 + vib);

  // Saturation (global)
  float l2 = dot(color, LUMA);
  color = mix(vec3(l2), color, 1.0 + u_saturation / 100.0);

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`

// Pass 2 — spatial effects: clarity, sharpen, vignette, grain.
export const DETAIL_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;

uniform sampler2D u_tex;
uniform vec2 u_texel;      // 1.0 / resolution
uniform float u_clarity;   // -100..100
uniform float u_sharpness; // 0..100
uniform float u_vignette;  // -100..100
uniform float u_grain;     // 0..100
uniform float u_seed;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

float rand(vec2 co) {
  return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453 + u_seed);
}

void main() {
  vec3 color = texture(u_tex, v_uv).rgb;

  // Sharpen — unsharp mask against a 3x3 average
  if (u_sharpness > 0.001) {
    vec3 sum = vec3(0.0);
    sum += texture(u_tex, v_uv + vec2(-1.0, -1.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(0.0, -1.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(1.0, -1.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(-1.0, 0.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(1.0, 0.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(-1.0, 1.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(0.0, 1.0) * u_texel).rgb;
    sum += texture(u_tex, v_uv + vec2(1.0, 1.0) * u_texel).rgb;
    vec3 blur = sum / 8.0;
    color += (color - blur) * (u_sharpness / 100.0) * 1.6;
  }

  // Clarity — local contrast using a wider blur on luminance
  if (abs(u_clarity) > 0.001) {
    vec3 wsum = vec3(0.0);
    float o = 3.0;
    wsum += texture(u_tex, v_uv + vec2(-o, -o) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(o, -o) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(-o, o) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(o, o) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(0.0, -o) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(0.0, o) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(-o, 0.0) * u_texel).rgb;
    wsum += texture(u_tex, v_uv + vec2(o, 0.0) * u_texel).rgb;
    vec3 wide = wsum / 8.0;
    float detail = dot(color - wide, LUMA);
    color += detail * (u_clarity / 100.0) * 1.4;
  }

  color = clamp(color, 0.0, 1.0);

  // Vignette
  if (abs(u_vignette) > 0.001) {
    vec2 d = v_uv - 0.5;
    float dist = length(d) * 1.41421;
    float v = smoothstep(0.4, 1.0, dist) * (u_vignette / 100.0);
    color *= (1.0 - v);
  }

  // Film grain
  if (u_grain > 0.001) {
    float n = rand(v_uv) - 0.5;
    color += n * (u_grain / 100.0) * 0.18;
  }

  fragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}`
