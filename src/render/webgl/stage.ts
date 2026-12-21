import { FIELD_SIZE } from "../../bodies/field";
import { VERTEX_SIZE } from "../../bodies/mesh";
import type { Solid } from "../../bodies/solid";
import { finishNames, traitsOf } from "../../finishes";
import { EYE_VERTICES, eyeTriangles, writeEyeVertices } from "../eye-mesh";
import type { Figure } from "../figure";
import { CORE_INSET, EYE_SHADOW, OUTLINE_GROWTH } from "../layers";
import { markingIndex } from "../markings";
import { Program } from "./program";
import { bodyVertexShader, eyeVertexShader, fragmentShader, PASS } from "./shaders";

const SHEET_SIZE = 2048;
const GAP = 2;
const FLOATS_PER_FIGURE = EYE_VERTICES * 4;

export interface Drawing {
  figure: Figure;
  pixels: number;
}
interface Spot {
  x: number;
  y: number;
}
interface Uploaded {
  vertices: WebGLVertexArrayObject;
  field: WebGLTexture;
  count: number;
}

/** Draws a whole crowd into one hidden picture at once, so a hundred of them cost about as much as one. */
class Stage {
  private readonly canvas = typeof OffscreenCanvas === "undefined" ? document.createElement("canvas") : new OffscreenCanvas(8, 8);
  private gl!: WebGL2RenderingContext;
  private body!: Program;
  private eyes!: Program;
  private eyeArray!: WebGLVertexArrayObject;
  private eyeBuffer!: WebGLBuffer;
  private eyeVertices = new Float32Array(0);
  private readonly uploaded = new Map<Solid, Uploaded>();
  isReady = false;

  constructor() {
    this.canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.isReady = false;
    });
    this.canvas.addEventListener("webglcontextrestored", () => this.begin());
    this.begin();
  }

  /** Calls `onDrawn` for each drawing with the picture it is in, and where. */
  draw(drawings: readonly Drawing[], onDrawn: (index: number, picture: CanvasImageSource, x: number, y: number) => void) {
    for (let start = 0; start < drawings.length; ) {
      const { spots, width, height } = pack(drawings, start);
      const end = start + spots.length;
      const picture = this.drawSheet(drawings.slice(start, end), spots, width, height);
      spots.forEach(({ x, y }, i) => onDrawn(start + i, picture, x, y));
      if ("close" in picture) picture.close();
      start = end;
    }
  }

  private begin() {
    const gl = this.canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: true, depth: true }) as WebGL2RenderingContext | null;
    if (!gl) return;
    this.gl = gl;
    this.uploaded.clear();
    try {
      this.body = new Program(gl, bodyVertexShader, fragmentShader);
      this.eyes = new Program(gl, eyeVertexShader, fragmentShader);
    } catch (error) {
      console.error("Dangotchi is showing still pictures, because this graphics card can't draw it live.", error);
      return;
    }
    this.eyeArray = gl.createVertexArray()!;
    this.eyeBuffer = gl.createBuffer()!;
    gl.bindVertexArray(this.eyeArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.eyeBuffer);
    gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(eyeTriangles), gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.isReady = true;
  }

  private upload(solid: Solid): Uploaded {
    const known = this.uploaded.get(solid);
    if (known) return known;
    const { gl } = this;
    const vertices = gl.createVertexArray()!;
    gl.bindVertexArray(vertices);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, solid.vertices, gl.STATIC_DRAW);
    for (const attribute of [0, 1]) {
      gl.enableVertexAttribArray(attribute);
      gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, VERTEX_SIZE * 4, attribute * 12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, solid.triangles, gl.STATIC_DRAW);
    const field = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, field);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, FIELD_SIZE, FIELD_SIZE, 0, gl.RED, gl.FLOAT, solid.field);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const made = { vertices, field, count: solid.triangles.length };
    this.uploaded.set(solid, made);
    return made;
  }

  private drawSheet(drawings: readonly Drawing[], spots: readonly Spot[], width: number, height: number) {
    const { gl, canvas } = this;
    const roundUp = (v: number) => Math.min(Math.max(SHEET_SIZE, v), Math.ceil(v / 256) * 256);
    const sheet = { width: roundUp(width), height: roundUp(height) };
    if (canvas.width !== sheet.width || canvas.height !== sheet.height) Object.assign(canvas, sheet);
    gl.viewport(0, 0, sheet.width, sheet.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    this.uploadEyes(drawings);

    const uniforms = drawings.map(({ figure, pixels }, i) => {
      const { x, y } = spots[i]!;
      const cell = [((x + pixels / 2) / sheet.width) * 2 - 1, 1 - ((y + pixels / 2) / sheet.height) * 2, pixels / sheet.width, pixels / sheet.height];
      return uniformsFor(figure, cell);
    });
    for (const program of [this.body, this.eyes]) {
      program.use();
      drawings.forEach(({ figure, pixels }, i) => {
        const { x, y } = spots[i]!;
        gl.scissor(x, sheet.height - y - pixels, pixels, pixels);
        program.set(uniforms[i]!);
        if (program === this.body) this.drawBody(figure);
        else this.drawEyes(figure, i);
      });
    }
    gl.disable(gl.SCISSOR_TEST);
    return "transferToImageBitmap" in canvas ? canvas.transferToImageBitmap() : canvas;
  }

  private drawBody({ solid, finish }: Figure) {
    const { gl, body } = this;
    const { outline = 0, frayed, seeThrough } = traitsOf(finish);
    const { vertices, count } = this.upload(solid);
    gl.bindVertexArray(vertices);
    gl.enable(gl.CULL_FACE);
    const draw = (pass: number, grow: number) => {
      body.set({ pass, grow });
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    };
    if (outline) {
      gl.cullFace(gl.FRONT);
      draw(PASS.line, OUTLINE_GROWTH);
    }
    if (seeThrough) {
      gl.cullFace(gl.FRONT);
      draw(PASS.farSide, 0);
    }
    gl.cullFace(gl.BACK);
    if (frayed) draw(PASS.core, -CORE_INSET);
    draw(PASS.body, -outline);
  }

  private drawEyes({ solid, finish, light, eyeColor, eyeShadow }: Figure, index: number) {
    const { gl, eyes } = this;
    const { outline = 0, eyeShadow: hasShadow } = traitsOf(finish);
    gl.disable(gl.CULL_FACE);
    gl.bindTexture(gl.TEXTURE_2D, this.upload(solid).field);
    gl.bindVertexArray(this.eyeArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.eyeBuffer);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, index * FLOATS_PER_FIGURE * 4);
    eyes.set({ pass: PASS.eyes, grow: -outline });
    const draw = (color: Figure["eyeColor"], opacity: number, distance: number) => {
      eyes.set({ eyeColor: color, opacity, slide: [-light[0] * distance, light[1] * distance] });
      gl.drawElements(gl.TRIANGLES, eyeTriangles.length, gl.UNSIGNED_SHORT, 0);
    };
    if (hasShadow) {
      gl.depthMask(false);
      draw(eyeShadow, EYE_SHADOW.opacity, EYE_SHADOW.distance);
      gl.depthMask(true);
    }
    draw(eyeColor, 1, 0);
  }

  private uploadEyes(drawings: readonly Drawing[]) {
    const { gl } = this;
    const length = drawings.length * FLOATS_PER_FIGURE;
    if (this.eyeVertices.length < length) this.eyeVertices = new Float32Array(length);
    drawings.forEach(({ figure }, i) =>
      figure.eyes.forEach((eye, side) => writeEyeVertices(eye, this.eyeVertices, i * FLOATS_PER_FIGURE + side * EYE_VERTICES * 2)),
    );
    gl.bindBuffer(gl.ARRAY_BUFFER, this.eyeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.eyeVertices.subarray(0, length), gl.STREAM_DRAW);
  }
}

function pack(drawings: readonly Drawing[], start: number) {
  const spots: Spot[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let width = 0;
  for (const { pixels } of drawings.slice(start)) {
    if (x > 0 && x + pixels > SHEET_SIZE) {
      x = 0;
      y += rowHeight + GAP;
      rowHeight = 0;
    }
    if (spots.length > 0 && y + pixels > SHEET_SIZE) break;
    spots.push({ x, y });
    x += pixels + GAP;
    rowHeight = Math.max(rowHeight, pixels);
    width = Math.max(width, x);
  }
  return { spots, width, height: y + rowHeight };
}

const uniformsFor = ({ solid, pose, settings, paints, markingPaint, joint, face, ear, eyePatch, ...figure }: Figure, cell: number[]) => ({
  cell,
  rotation: figure.rotation,
  bodyMiddle: solid.middle,
  bodyHeight: solid.middle * 2,
  restHeight: figure.restHeight,
  stretch: pose.stretch,
  lean: pose.lean,
  wobble: pose.wobble,
  height: pose.height,
  drift: pose.drift,
  bends: [...pose.loose.left, ...pose.loose.right],
  ripple: [pose.ripple.phase, pose.ripple.amount, pose.ripple.flap],
  joint: [joint.base, joint.length, joint.aside],
  scale: settings.scale,
  puffiness: settings.puffiness,
  shading: settings.shading,
  strength: settings.texture,
  cheeks: settings.cheeks,
  twoTone: settings.twoTone,
  grainOffset: figure.grainOffset,
  light: figure.light,
  finish: finishNames.indexOf(figure.finish),
  paintBase: paints.base,
  paintShade: paints.shade,
  paintDeep: paints.deep,
  paintHighlight: paints.highlight,
  paintGlow: paints.glow,
  neighbour: paints.neighbour,
  juice: paints.juice,
  room: paints.room,
  line: figure.lineColor,
  hasPatch: figure.hasPatch,
  markings: markingIndex(figure.markings),
  markingBase: markingPaint.base,
  markingShade: markingPaint.shade,
  markingHighlight: markingPaint.highlight,
  blush: figure.blush,
  face: [face.x, face.y, face.eyeDistance],
  ear: [ear.aside, ear.height, ear.radius],
  eyePatch: [eyePatch.width, eyePatch.height],
});

let shared: Stage | null = null;
export const stage = () => (shared ??= new Stage());
