import { FIELD_SIZE } from "../../bodies/field";
import { finishGlsl } from "../../finishes/glsl";
import { grainGlsl } from "../../finishes/grain";
import { lightingGlsl } from "../../finishes/lighting";
import { markingsGlsl } from "../markings";
import { placementGlsl } from "../placement";

export const PASS = { body: 0, eyes: 1, line: 2, core: 3, farSide: 4 } as const;

export const bodyVertexShader = `#version 300 es
layout(location = 0) in vec3 vertex;
layout(location = 1) in vec3 normal;
${placementGlsl}
void main() { gl_Position = place(vertex, normal); }`;

/** Eyes lie on the skin: each vertex finds the surface under it and goes wherever that goes. */
export const eyeVertexShader = `#version 300 es
layout(location = 0) in vec2 vertex;
uniform highp sampler2D field;
uniform vec2 slide;
${placementGlsl}
float fieldAt(vec2 p) {
  p = clamp(p / 200. * ${FIELD_SIZE - 1}., vec2(0.), vec2(${FIELD_SIZE - 2}.));
  ivec2 i = ivec2(p), o = ivec2(1, 0);
  vec2 f = p - vec2(i);
  return mix(mix(texelFetch(field, i, 0).r, texelFetch(field, i + o, 0).r, f.x),
             mix(texelFetch(field, i + o.yx, 0).r, texelFetch(field, i + o.xx, 0).r, f.x), f.y);
}
void main() {
  vec2 p = vertex + slide;
  float z = sqrt(max(fieldAt(p), 1.));
  vec2 slope = vec2(fieldAt(p + vec2(4., 0.)) - fieldAt(p - vec2(4., 0.)), fieldAt(p + vec2(0., 4.)) - fieldAt(p - vec2(0., 4.))) / 8.;
  vec3 normal = normalize(vec3(-slope.x, slope.y, 2. * z));
  gl_Position = place(vec3(p.x - 100., 174. - p.y, z) + normal * .45, normal);
  gl_Position.z -= .0022;
}`;

export const fragmentShader = `#version 300 es
precision highp float;
precision highp int;
in vec3 facing, skin, position;
out vec4 result;
uniform vec3 paintBase, paintShade, paintDeep, paintHighlight, paintGlow, neighbour, juice, room, line;
uniform vec3 markingBase, markingShade, markingHighlight, blush, eyeColor, face, ear;
uniform vec2 light, eyePatch, grainSpan;
uniform float shading, strength, opacity, density, cheeks, twoTone, bodyHeight;
uniform int finish, pass, markings;
uniform bool hasPatch;
${grainGlsl}
${lightingGlsl}
${markingsGlsl}
void main() {
  vec3 grain = skin * grainSpan.x + grainSpan.y, color;
  if (pass == ${PASS.line}) { result = vec4(line, 1.) * opacity; return; }
  if (pass == ${PASS.eyes}) {
    if (facing.z < .02) discard;
    color = eyeColor;
    ${finishGlsl.eye}
    result = vec4(color * opacity, opacity);
    return;
  }

  bool isFarSide = pass == ${PASS.farSide};
  vec3 normal = normalize(isFarSide ? -facing : facing);
  float rim = normal.z, alpha = 1.;
  if (pass != ${PASS.core}) { ${finishGlsl.edge} }
  if (alpha < .04) discard;
  normal = normalize(vec3(normal.xy * shading, max(normal.z, .02)));
  float towardLight = dot(normal.xy, light), litness = towardLight * .74 + .67 * normal.z;
  float darkness = ease(.5, -.45, litness), brightness = ease(.55, 1., litness);

  float marking = 0.;
  if (markings > 0 || (hasPatch && skin.z > 0.)) {
    float outside = outsideMarkings(skin);
    ${finishGlsl.marking}
  }
  if (twoTone > 0.) marking = max(marking, ease(1.2, -1.2, skin.y - twoTone * bodyHeight - sin(skin.x * .05 + skin.z * .04) * 3.));
  vec3 base = mix(paintBase, markingBase, marking), shade = mix(paintShade, markingShade, marking);
  vec3 deep = mix(paintDeep, mix(markingShade, paintDeep, .15), marking);
  vec3 highlight = mix(paintHighlight, markingHighlight, marking), glow = mix(paintGlow, markingHighlight, marking);
  if (cheeks > 0. && skin.z > 0.) {
    vec2 cheek = (vec2(abs(skin.x - face.x), skin.y) - vec2(face.z + 13., face.y - 19.)) / vec2(9.5, 6.5);
    float amount = ease(1.08, .92, length(cheek)) * min(1., cheeks * 1.25);
    base = mix(base, blush, amount);
    shade = mix(shade, blush * .92, amount);
    deep = mix(deep, blush * .8, amount);
    highlight = mix(highlight, blush, amount * .8);
    glow = mix(glow, blush, amount);
  }
  bool isMarked = hasPatch || twoTone > 0. || markings > 0;
  float filled = markings == 1 || markings == 2 ? marking : 1. - marking;
  ${finishGlsl.color}
  alpha += (1. - alpha) * density;
  // Dithered, or slow gradients would show bands.
  color += (randomAt(ivec3(gl_FragCoord.xy, 0)) - .5) / 127.;
  result = vec4(clamp(color, 0., 1.) * alpha, alpha) * opacity;
}`;
