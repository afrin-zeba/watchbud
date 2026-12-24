// Draws one compact disc by tracing a ray per pixel: printed label, clear rim, frosted hub and mirrored data side.
export default `#version 300 es
precision highp float;
uniform mat3 M; uniform vec3 C; uniform vec2 centre; uniform float S, D, texel, dim; uniform sampler2D art;
out vec4 outColor;
const float H = .017, HOLE = .135, PI = 3.14159265;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
// The room: one big soft lamp up and to the left, a strip light on the right, a faint floor.
const vec3 KEY = vec3(-.50, .70, .51), STRIP = vec3(.86, -.18, .48);
vec3 room(vec3 d) {
  float key = smoothstep(.86, .985, dot(d, KEY));
  float strip = smoothstep(.90, .975, dot(d, STRIP));
  return vec3(1., .96, .9) * key * 2.2 + vec3(.75, .86, 1.) * strip * 1.5 + vec3(.05, .055, .065) + .1 * max(d.y, 0.);
}
float bump(float r, float at, float w) { float x = (r - at) / w; return exp(-x * x); }

// Light split by the pits on the data side: colour depends on the angle across the grooves.
vec3 rainbow(vec3 l, vec3 v, vec3 radial, vec3 tangent) {
  vec3 h = l + v; float u = abs(dot(h, radial)), a = dot(h, tangent); vec3 c = vec3(0);
  for (float n = 1.; n < 5.; n++) { vec3 x = (u * 1600. / n - vec3(625, 535, 455)) / vec3(48, 42, 36); c += exp(-x * x) / sqrt(n); }
  return c * exp(-a * a * 22.);
}

vec4 trace(vec2 px) {
  vec3 rd = normalize(vec3((px - centre) / S, -D));
  vec3 o = (vec3(0, 0, D) - C) * M, d = rd * M;          // v * M is transpose(M) * v
  float side = o.z > 0. ? 1. : -1.;
  float t = (side * H - o.z) / d.z; vec3 q = o + d * t; float r = length(q.xy);
  vec3 n; float A = dot(d.xy, d.xy);
  if (r > 1. || r < HOLE) {                              // missed the face: outer or inner wall
    float R = r > 1. ? 1. : HOLE, s = r > 1. ? -1. : 1.;
    float B = dot(o.xy, d.xy), K = B * B - A * (dot(o.xy, o.xy) - R * R);
    if (K < 0.) return vec4(0);
    t = (-B + s * sqrt(K)) / A; q = o + d * t;
    if (abs(q.z) > H || t < 0.) return vec4(0);
    n = M * vec3(q.xy / R * -s, q.z / H * .55); n = normalize(n);
    float f = .06 + .94 * pow(1. - max(dot(n, -rd), 0.), 4.);
    float layer = 1. - .45 * bump(q.z, 0., .0035);        // the seam where the two halves are bonded
    vec3 c = vec3(.36, .39, .44) * (.35 + .75 * max(dot(n, KEY), 0.)) * layer + room(reflect(rd, n)) * f * .9;
    return vec4(pow(c * dim, vec3(1. / 2.2)), 1.);
  }
  vec2 rad = q.xy / r; float edge = smoothstep(.978, 1., r) - smoothstep(HOLE + .012, HOLE, r);
  float slope = edge * 1.3 + .4 * bump(r, .232, .004) - .5 * bump(r, .2, .004) + .5 * bump(r, .182, .0035) - .35 * bump(r, .16, .003);
  vec3 v = -rd; vec3 c; float alpha = 1.;
  vec3 radial = normalize(M * vec3(rad, 0)), tangent = normalize(M * vec3(-rad.y, rad.x, 0));

  if (side > 0.) {
    vec3 ln = vec3(rad * slope, 1.); bool print = r > .243 && r < .966;
    float cosv = max(dot(M[2], v), .12);
    if (print) {                                         // screen-printed ink has a slight tooth to it
      vec2 p = q.xy * 105.; float e = .35, keep = clamp(S / 260., 0., 1.);
      float h0 = noise(p) + .5 * noise(p * 2.1);
      ln.xy += keep * .065 * vec2(h0 - noise(p + vec2(e, 0)) - .5 * noise((p + vec2(e, 0)) * 2.1), h0 - noise(p + vec2(0, e)) - .5 * noise((p + vec2(0, e)) * 2.1)) / e;
      ln.xy += rad * (bump(r, .247, .003) * .5 - bump(r, .962, .003) * .5);
    }
    ln.xy += q.xy * .07;                                 // discs are never perfectly flat
    n = normalize(M * ln);
    float lit = .2 + .88 * max(dot(n, KEY), 0.), f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
    if (print) {
      float lod = log2(max(t / (S * D) / sqrt(cosv) * texel * .5, 1.)) - .6;
      c = pow(textureLod(art, q.xy * vec2(.5, -.5) + .5, max(lod, 0.)).rgb, vec3(2.2)) * lit;
      float g = 0.;                                      // hairline handling marks, only seen in the light
      for (float i = 0.; i < 7.; i++) {
        float a = hash(vec2(i, 3.)) * PI; vec2 u = vec2(cos(a), sin(a)); vec2 w = q.xy - vec2(hash(vec2(i, 1.)), hash(vec2(i, 2.))) * 1.5 + .75;
        g += smoothstep(.0022, 0., abs(dot(w, vec2(-u.y, u.x)) + .01 * sin(dot(w, u) * 5.))) * smoothstep(.34, .1, abs(dot(w, u))) * .5;
      }
      c += room(reflect(rd, n)) * (f * .32 + g * .035);
    } else {                                             // frosted polycarbonate
      bool well = r > .162 && r < .198;
      vec3 base = well ? vec3(.13, .15, .21) : vec3(.27, .29, .34);
      if (r > .9) base = vec3(.42, .44, .48);
      c = base * lit * (.92 + .16 * noise(q.xy * 60.)) + room(reflect(rd, n)) * (r > .9 ? f + .06 : .05);
      alpha = well ? .78 : .92;
    }
  } else {
    vec3 ln = vec3(rad * slope, -1.); n = normalize(M * ln);
    float f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.); bool data = r > .37 && r < .966;
    float brushed = .5 + .5 * noise(vec2(r * 900., 3.));
    if (r > .243 && r < .966) {
      c = vec3(.62, .64, .68) * room(reflect(rd, n)) * .13 + vec3(.07, .074, .085);
      vec3 h = normalize(KEY + v), h2 = normalize(STRIP + v);
      c += vec3(.9) * (exp(-pow(dot(h, tangent) * 9., 2.)) * .3 + exp(-pow(dot(h2, tangent) * 10., 2.)) * .22) * mix(.85, 1., brushed);
      if (data) c += .5 * rainbow(KEY, v, radial, tangent) + .42 * rainbow(STRIP, v, radial, tangent) + .22 * rainbow(normalize(vec3(.3, .9, .2)), v, radial, tangent);
      else c *= .72;
      c *= 1. - .5 * bump(r, .37, .003);
      c += room(reflect(rd, n)) * f;
    } else {
      bool well = r > .162 && r < .198;
      c = (well ? vec3(.17, .19, .25) : vec3(.42, .44, .48)) * (.3 + .9 * max(dot(n, KEY), 0.)) + room(reflect(rd, n)) * (f + .1);
      alpha = well ? .78 : .92;
    }
  }
  c = c / (1. + max(max(c.r, max(c.g, c.b)) - .8, 0.));   // roll the highlights off
  return vec4(pow(c * dim, vec3(1. / 2.2)) * alpha, alpha);
}
void main() {
  vec2 p = gl_FragCoord.xy;
  outColor = (trace(p + vec2(.125, .375)) + trace(p + vec2(-.375, .125)) + trace(p + vec2(.375, -.125)) + trace(p + vec2(-.125, -.375))) / 4.;
}
`;
