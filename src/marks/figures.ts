import { FLOOR, FRAME } from "../bodies/layout";
import { traitsOf } from "../finishes";
import { NO_JOINT, rotationOf, type Figure, type Piece, type Subject } from "../render/figure";
import { PLACED, placer } from "../render/placement";
import { besideBody, clearanceFor, eyesOf } from "./clearance";
import { markColors, type MarkColors } from "./colors";
import { meshFor } from "./forms";
import { FORM_SCALE, type Circle } from "./mesh";
import { marks, type Part } from "./catalog";
import { spotFor, type Spot } from "./spots";

export interface MarkPiece extends Piece {
  /** Drawn as one flat stroke in its eye colour, like the eyes. */
  isStroke: boolean;
}

const NONE: readonly MarkPiece[] = [];
/** How much of the body's tilt a mark takes over, unless it has to stay along its edge. */
const TILT_SHARE = 0.6;
/** A mark with nowhere left to go gets smaller by its own size for every so many units it would cover of an eye. */
const SQUEEZE = 20;
const SMALLEST_SQUEEZED = 0.4;
/** Between the head, however it is turned and squashed, and what runs down along it. */
const AIR_BESIDE = 1.5;
const FEW_PIXELS = 72;
const VERY_FEW_PIXELS = 44;
const GROWTH = 1.15;
const MOST_GROWTH = 1.22;
/** Lines are a bit thinner than on the body, but not by as much as everything else. */
const LINE_INSIDE = 1.6;
const LINE_OUTSIDE = 2;
/** Something this small would be too thin to see if as much showed through it as through a body. */
const DENSITY = 0.6;

/** The solids of the mark over its head, each one in front of the last. */
export function marksOf(subject: Subject, figure: Figure, pixels: number): readonly MarkPiece[] {
  const { pose, character } = subject;
  if (!subject.marks || !pose.mark || pose.mark.presence <= 0) return NONE;
  const { name, seconds, presence, speechTime } = pose.mark;
  const { body, side } = character;
  const isSmall = pixels < FEW_PIXELS;
  const growth = pixels < VERY_FEW_PIXELS ? MOST_GROWTH : isSmall ? GROWTH : 1;
  const eyes = eyesOf(figure);
  return marks[name].flatMap((mark) => {
    if (isSmall && mark.isExtra) return [];
    const look = lookOf(figure, markColors(figure, character));
    const spot = spotFor(mark, body, side, growth, seconds);
    const parts = mark
      .play({ seconds, presence, speechTime, side, isSmall })
      .filter(({ size, opacity = 1 }) => size > 0.01 && opacity > 0.01);
    if (parts.length === 0) return [];
    const resting = carried(spot, figure, mark.slidAt ? 1 : TILT_SHARE);
    const place = mark.slidAt ? moved(resting, besideBody(covered(parts, resting, growth), figure, AIR_BESIDE)) : resting;
    const { stillCovered } = clearanceFor(covered(parts, place, growth), eyes);
    const size = growth * Math.max(SMALLEST_SQUEEZED, 1 - stillCovered / SQUEEZE);
    const cleared = moved(place, clearanceFor(covered(parts, place, size), eyes));
    return parts.map((part) => pieceOf(part, cleared, size, look, pixels));
  });
}

interface Place {
  x: number;
  y: number;
  angle: number;
}

const moved = (place: Place, { x, y }: { x: number; y: number }): Place => ({ ...place, x: place.x + x, y: place.y - y });

/** Follows the head as it leans, stretches and jumps. */
function carried(spot: Spot, figure: Figure, tiltShare: number): Place {
  const { pose, solid } = figure;
  const tilt = Math.sin((pose.tilt * Math.PI) / 180) * tiltShare;
  const upright = { ...figure, rotation: rotationOf(0, 0, tilt), restHeight: solid.middle, joint: NO_JOINT };
  const out = new Float64Array(PLACED.size);
  placer(upright, FRAME)([spot.x, spot.y, 0], [0, 1, 0], 0, out, 0);
  return {
    x: out[PLACED.screenX]! - FRAME / 2,
    y: FLOOR - out[PLACED.screenY]!,
    angle: Math.atan2(out[PLACED.normal]!, out[PLACED.normal + 1]!),
  };
}

/** Where a point of something turned clockwise by `angle` ends up. */
const turned = (x: number, y: number, angle: number) => [x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle)] as const;

/** Everything a mark covers of the picture, with y pointing down. */
function covered(parts: readonly Part[], { x, y, angle }: Place, growth: number): Circle[] {
  return parts.flatMap(({ form, size, tilt = 0, stretch = 1, ...part }) => {
    const [middleX, middleY] = turned(part.x * growth, part.y * growth, angle);
    return form.circles.map(([cx, cy, radius]): Circle => {
      const [dx, dy] = turned(cx * size * growth, cy * size * growth * stretch, angle + tilt);
      return [FRAME / 2 + x + middleX + dx, FLOOR - (y + middleY + dy), radius * size * growth * Math.max(1, stretch)];
    });
  });
}

/** What a mark has in common with the one it belongs to. */
function lookOf(figure: Figure, colors: MarkColors): Piece {
  return {
    ...figure,
    ...colors,
    eyeColor: colors.lineColor,
    line: { inside: figure.line.inside * LINE_INSIDE, outside: figure.line.outside * LINE_OUTSIDE },
    grain: { ...figure.grain, scale: figure.grain.scale / FORM_SCALE },
    density: traitsOf(figure.finish).seeThrough ? DENSITY : 0,
    restHeight: 0,
    joint: NO_JOINT,
    hasPatch: false,
    markings: null,
  };
}

function pieceOf({ form, x, y, size, tilt = 0, turn = 0, stretch = 1, opacity = 1, isStroke = false }: Part, place: Place, growth: number, look: Piece, pixels: number): MarkPiece {
  const [dx, dy] = turned(x * growth, y * growth, place.angle);
  return {
    ...look,
    solid: meshFor(form, pixels),
    isStroke: isStroke && look.finish === "outline",
    opacity,
    rotation: rotationOf(turn, 0, tilt + place.angle),
    settings: { ...look.settings, scale: (size * growth) / FORM_SCALE, twoTone: 0, cheeks: 0 },
    pose: {
      ...look.pose,
      lean: 0,
      wobble: 0,
      stretch,
      drift: place.x + dx,
      height: place.y + dy,
    },
  };
}
