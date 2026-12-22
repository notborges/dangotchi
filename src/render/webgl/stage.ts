import { FIELD_SIZE } from "../../bodies/field";
import { VERTEX_SIZE, type Form } from "../../bodies/mesh";
import { finishNames, traitsOf } from "../../finishes";
import { EYE_VERTICES, eyeTriangles, writeEyeVertices } from "../eye-mesh";
import type { MarkPiece } from "../../marks/figures";
import type { Figure, Piece } from "../figure";
import { CORE_INSET, EYE_SHADOW } from "../layers";
import { markingIndex } from "../markings";
import { Program } from "./program";
import { bodyVertexShader, eyeVertexShader, fragmentShader, PASS } from "./shaders";

const SHEET_SIZE = 2048;
const GAP = 2;
/** Bodies stay behind this, whatever way they are turned. */
const NEAREST_BODY = 0.25;
const MARK_DEPTH = 0.02;
const FLOATS_PER_FIGURE = EYE_VERTICES * 4;

export interface Drawing {
  figure: Figure;
  marks: readonly MarkPiece[];
  pixels: number;
}
interface Spot {
  x: number;
  y: number;
}
interface Uploaded {
  vertices: WebGLVertexArrayObject;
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
  private readonly uploaded = new Map<Form, Uploaded>();
  private readonly fields = new Map<Float32Array, WebGLTexture>();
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
    this.fields.clear();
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

  private upload(solid: Form): Uploaded {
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
    const made = { vertices, count: solid.triangles.length };
    this.uploaded.set(solid, made);
    return made;
  }

  private uploadField(field: Float32Array): WebGLTexture {
    const known = this.fields.get(field);
    if (known) return known;
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, FIELD_SIZE, FIELD_SIZE, 0, gl.RED, gl.FLOAT, field);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.fields.set(field, texture);
    return texture;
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

    const cells = drawings.map(({ pixels }, i) => {
      const { x, y } = spots[i]!;
      return [((x + pixels / 2) / sheet.width) * 2 - 1, 1 - ((y + pixels / 2) / sheet.height) * 2, pixels / sheet.width, pixels / sheet.height];
    });
    const uniforms = drawings.map(({ figure }, i) => uniformsFor(figure, cells[i]!));
    const aimAt = (i: number) => {
      const { x, y } = spots[i]!;
      const { pixels } = drawings[i]!;
      gl.scissor(x, sheet.height - y - pixels, pixels, pixels);
    };
    for (const program of [this.body, this.eyes]) {
      program.use();
      drawings.forEach(({ figure }, i) => {
        aimAt(i);
        program.set(uniforms[i]!);
        if (program === this.body) this.drawBody(figure);
        else this.drawEyes(figure, i);
      });
    }
    if (drawings.some(({ marks }) => marks.length > 0)) this.body.use();
    drawings.forEach(({ marks }, i) => {
      if (marks.length > 0) aimAt(i);
      marks.forEach((piece, order) => {
        this.body.set(uniformsFor(piece, cells[i]!));
        this.drawMark(piece, order);
      });
    });
    gl.disable(gl.SCISSOR_TEST);
    return "transferToImageBitmap" in canvas ? canvas.transferToImageBitmap() : canvas;
  }

  /** Each solid gets a slice of the depth in front of everything before it. */
  private drawMark(piece: MarkPiece, index: number) {
    const { gl, body } = this;
    const near = NEAREST_BODY - (index + 1) * MARK_DEPTH;
    gl.depthRange(near, near + MARK_DEPTH);
    if (piece.isStroke) {
      const { vertices, count } = this.upload(piece.solid);
      gl.bindVertexArray(vertices);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      body.set({ pass: PASS.eyes, grow: 0 });
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    } else this.drawBody(piece);
    gl.depthRange(0, 1);
  }

  private drawBody({ solid, finish, line }: Piece) {
    const { gl, body } = this;
    const { frayed, seeThrough } = traitsOf(finish);
    const { vertices, count } = this.upload(solid);
    gl.bindVertexArray(vertices);
    gl.enable(gl.CULL_FACE);
    const draw = (pass: number, grow: number) => {
      body.set({ pass, grow });
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    };
    if (line.inside) {
      gl.cullFace(gl.FRONT);
      draw(PASS.line, line.outside);
    }
    if (seeThrough) {
      gl.cullFace(gl.FRONT);
      draw(PASS.farSide, 0);
    }
    gl.cullFace(gl.BACK);
    if (frayed) draw(PASS.core, -CORE_INSET);
    draw(PASS.body, -line.inside);
  }

  private drawEyes({ solid, finish, light, line, eyeColor, eyeShadow }: Figure, index: number) {
    const { gl, eyes } = this;
    const { eyeShadow: hasShadow } = traitsOf(finish);
    gl.disable(gl.CULL_FACE);
    gl.bindTexture(gl.TEXTURE_2D, this.uploadField(solid.field));
    gl.bindVertexArray(this.eyeArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.eyeBuffer);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, index * FLOATS_PER_FIGURE * 4);
    eyes.set({ pass: PASS.eyes, grow: -line.inside });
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

const uniformsFor = ({ solid, pose, settings, paints, markingPaint, joint, face, ear, eyePatch, ...figure }: Piece, cell: readonly number[]) => ({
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
  grainSpan: [figure.grain.scale, figure.grain.offset],
  opacity: figure.opacity,
  density: figure.density,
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
  eyeColor: figure.eyeColor,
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
