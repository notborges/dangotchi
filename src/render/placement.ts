import type { Vec3 } from "../math";
import { clamp } from "../math";
import { FLOOR, FRAME } from "../bodies/layout";
import type { Figure } from "./figure";

export const PLACED = { normal: 0, skin: 3, position: 6, screenX: 9, screenY: 10, depth: 11, size: 12 };

/**
 * Moves a point of the body to where the pose puts it: bends what hangs loose, turns the whole thing about its middle,
 * stands it on the floor, squashes it and finally bends it along its spine. `placementGlsl` must do exactly the same.
 */
export function placer(figure: Figure, pixels: number) {
  const { rotation: m, restHeight, pose, settings, solid } = figure;
  const { puffiness, scale } = settings;
  return (point: Vec3, facing: Vec3, grow: number, out: Float64Array, o: number) => {
    out.set(point, o + PLACED.skin);
    const [p, n] = bendLoose(point, facing, figure);
    const z = p[2] * puffiness;
    const y = p[1] - solid.middle;
    const nz = n[2] / puffiness;
    const length = Math.hypot(n[0], n[1], nz) || 1;
    const [ux, uy, uz] = [n[0] / length, n[1] / length, nz / length];

    let qx = m[0]! * p[0] + m[1]! * y + m[2]! * z;
    let qy = m[3]! * p[0] + m[4]! * y + m[5]! * z;
    let qz = m[6]! * p[0] + m[7]! * y + m[8]! * z;
    let vx = m[0]! * ux + m[1]! * uy + m[2]! * uz;
    let vy = m[3]! * ux + m[4]! * uy + m[5]! * uz;
    let vz = m[6]! * ux + m[7]! * uy + m[8]! * uz;
    out[o + PLACED.position] = qx;
    out[o + PLACED.position + 1] = qy;
    out[o + PLACED.position + 2] = qz;

    qx += vx * grow;
    qy += vy * grow;
    qz += vz * grow;
    const perspective = 1 / (1 - qz / 900);
    qx *= perspective;
    qy = qy * perspective + restHeight;

    const height = qy / 140;
    const width = pose.stretch ** -(0.35 + 0.4 * Math.exp(-(((height - 0.28) / 0.42) ** 2)));
    qx *= width;
    qz *= width;
    qy *= pose.stretch;
    vx /= width;
    vy /= pose.stretch;
    vz /= width;
    const squashed = Math.hypot(vx, vy, vz) || 1;
    vx /= squashed;
    vy /= squashed;
    vz /= squashed;

    const up = clamp(height, 0, 1.2);
    const bend = pose.lean * 0.23 * up + pose.wobble * 0.3 * Math.sin(2.6 * up);
    const spine = 140 * pose.stretch * (pose.lean * 0.115 * up * up + pose.wobble * 0.1154 * (1 - Math.cos(2.6 * up)));
    const cos = Math.cos(bend);
    const sin = Math.sin(bend);
    out[o + PLACED.normal] = vx * cos + vy * sin;
    out[o + PLACED.normal + 1] = vy * cos - vx * sin;
    out[o + PLACED.normal + 2] = vz;
    const x = (spine + qx * cos) * scale + pose.drift;
    const lifted = (qy * (1 - (bend * bend) / 6) - qx * sin) * scale + pose.height;
    out[o + PLACED.screenX] = ((x + 100) / FRAME) * pixels;
    out[o + PLACED.screenY] = ((FLOOR - lifted) / FRAME) * pixels;
    out[o + PLACED.depth] = qz;
  };
}

function bendLoose([x, y, z]: Vec3, [nx, ny, nz]: Vec3, { joint, pose }: Figure): [Vec3, Vec3] {
  const direction = joint.length < 0 ? -1 : 1;
  const length = Math.abs(joint.length);
  const t = Math.min(1, ((y - joint.base) * direction) / length);
  if (t <= 0) return [[x, y, z], [nx, ny, nz]];
  const { phase, amount, flap } = pose.ripple;
  const rippled = y + amount * t * Math.sin(phase + x * 0.055 + z * 0.03) + (flap * t * x * x) / 40;
  const [aside, front] = x < 0 ? pose.loose.left : pose.loose.right;
  const most = Math.hypot(aside, front);
  if (most < 0.001) return [[x, rippled, z], [nx, ny, nz]];

  const toX = aside / most;
  const toZ = front / most;
  const across = (x - (x < 0 ? -joint.aside : joint.aside)) * toX + z * toZ;
  const angle = most * t;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const beyond = (rippled - joint.base) * direction - length * t;
  const move = (length * (1 - cos)) / most + beyond * sin + across * (cos - 1);
  // A hem is a skirt and not a stick: it swings aside without tipping up.
  const tipping = direction < 0 ? 0.3 : 1;
  const facing = nx * toX + nz * toZ;
  const up = ny * direction;
  const turned = facing * cos + up * sin - facing;
  return [
    [x + toX * move, joint.base + direction * ((length * sin) / most + beyond * cos - across * sin * tipping), z + toZ * move],
    [nx + toX * turned, direction * (up * cos - facing * sin), nz + toZ * turned],
  ];
}

export const placementGlsl = `
uniform mat3 rotation;
uniform float bodyMiddle, restHeight, stretch, lean, wobble, scale, height, drift, puffiness, grow;
uniform vec4 cell, bends;
uniform vec3 joint, ripple;
out vec3 facing, skin, position;

void bendLoose(inout vec3 p, inout vec3 n) {
  float direction = sign(joint.y), along = abs(joint.y), t = min(1., (p.y - joint.x) * direction / along);
  if (t <= 0.) return;
  p.y += ripple.y * t * sin(ripple.x + p.x * .055 + p.z * .03) + ripple.z * t * p.x * p.x / 40.;
  vec2 bend = p.x < 0. ? bends.xy : bends.zw;
  float most = length(bend);
  if (most < .001) return;
  vec2 to = bend / most;
  float across = dot(p.xz - vec2(p.x < 0. ? -joint.z : joint.z, 0.), to), angle = most * t, c = cos(angle), s = sin(angle);
  float beyond = (p.y - joint.x) * direction - along * t;
  p.xz += to * (along * (1. - c) / most + beyond * s + across * (c - 1.));
  p.y = joint.x + direction * (along * s / most + beyond * c - across * s * (direction < 0. ? .3 : 1.));
  float turned = dot(n.xz, to), up = n.y * direction;
  n.xz += to * (turned * c + up * s - turned);
  n.y = direction * (up * c - turned * s);
}

vec4 place(vec3 p, vec3 n) {
  skin = p;
  bendLoose(p, n);
  p.z *= puffiness;
  n = rotation * normalize(vec3(n.xy, n.z / puffiness));
  vec3 q = rotation * vec3(p.x, p.y - bodyMiddle, p.z);
  position = q;
  q += n * grow;
  q.xy *= 1. / (1. - q.z / 900.);
  q.y += restHeight;
  float up = q.y / 140., width = pow(stretch, -(.35 + .4 * exp(-pow((up - .28) / .42, 2.))));
  q.xz *= width;
  q.y *= stretch;
  n = normalize(vec3(n.x / width, n.y / stretch, n.z / width));
  up = clamp(up, 0., 1.2);
  float bend = lean * .23 * up + wobble * .3 * sin(2.6 * up), c = cos(bend), s = sin(bend);
  float spine = 140. * stretch * (lean * .115 * up * up + wobble * .1154 * (1. - cos(2.6 * up)));
  q.xy = vec2(spine + q.x * c, q.y * (1. - bend * bend / 6.) - q.x * s) * scale;
  facing = vec3(n.x * c + n.y * s, n.y * c - n.x * s, n.z);
  return vec4(vec2((q.x + drift) / 100., (q.y + height - 74.) / 100.) * cell.zw + cell.xy, -q.z / 400., 1.);
}`;
