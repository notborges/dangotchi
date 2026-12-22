import { bodies } from "../bodies/catalog";
import type { Character } from "../character/character";
import { temperaments, type Temperament } from "../character/temperaments";
import { clamp, mix, random } from "../math";
import { defaultSettings, type Settings } from "../settings";
import type { ActionName } from "./actions";
import { acts, durationOf, pickAct, type ActName } from "./acts";
import { Agenda } from "./agenda";
import { Attention, type Cursor } from "./attention";
import { Blinking } from "./blink";
import { gaitFor } from "./gaits";
import { defaultHandling, type Facing, type Gait, type Handling } from "./gaits/gait";
import { Lasting, type Extent } from "./lasting";
import { Clock, type Direction, type Moment, type Nudgeable } from "./moment";
import type { Pose, Wish } from "./pose";
import { Sign, stillMark } from "./sign";
import { Spring } from "./spring";

const FULL_TURN = Math.PI * 2;
const GRAVITY = 1500;
const SUBSTEPS = 4;
export const LONGEST_STEP = 0.05;
const YAW_FROM_GAZE = 0.56;
const PITCH_FROM_GAZE = 0.42;
const MOST_UNEVEN = 0.1;
const STARING = 1.2;

type Abilities = Pick<Moment, "jump" | "twirl" | "nudge">;
const noAbilities: Abilities = { jump() {}, twirl() {}, nudge() {} };

/** One character's inner life. Call `step` once a frame and draw the pose it returns. */
export class Motion {
  readonly springs: ReturnType<typeof springsFor>;
  readonly air = { height: 0, velocity: 0, crouch: 0, push: 0, grounded: 9 };
  settings: Settings = defaultSettings;
  time = Math.random() * 20;
  /** What it is doing by itself, or null in between. */
  whim: ActName | null = null;

  private readonly temperament: Temperament;
  private readonly agenda: Agenda;
  private readonly attention: Attention;
  private readonly sign = new Sign();
  private readonly blinking: Blinking;
  private readonly gait: Gait | null;
  private clock = new Clock();
  private duration = 1;
  private aim = { x: 0, y: 0 };
  private untilNextWhim = Math.random() * 1.5;
  private fullTurns = 0;
  private hand: { yaw: number; pitch: number } | null = null;
  private sleepBreath = 0;
  private pushes: Partial<Record<Nudgeable, number>> = {};
  private wasCursorClose = false;

  constructor(
    readonly character: Character,
    lasting = new Lasting(),
  ) {
    this.agenda = new Agenda(lasting);
    this.temperament = temperaments[character.temperament];
    this.springs = springsFor(character, this.temperament);
    this.attention = new Attention(character);
    this.blinking = new Blinking(character.temperament);
    this.gait = gaitFor(bodies[character.body].gait, this);
  }

  get slowness() {
    return this.temperament.pace < 0.75 ? 0.55 : 1;
  }
  /** Whether something other than its own whims keeps it going. */
  get isBusy() {
    return this.isActing || this.attention.isBusy || this.sign.isShowing || this.isHeld;
  }
  /** Whether it was told to do something. */
  get isActing() {
    return !this.agenda.isEmpty;
  }
  get isHeld() {
    return this.hand !== null;
  }

  do(action: ActionName, extent: Extent = "once") {
    this.agenda.do(action, extent);
  }
  follow(direction: Direction | null) {
    this.attention.target = direction;
  }
  lookAway(on: boolean) {
    this.attention.lookAway(on);
  }
  meet({ x, y }: Direction) {
    if (this.isBusy || (this.whim !== null && this.whim !== "look")) return;
    this.start("meet");
    this.aim = { x, y };
  }

  twirl(turns = 1) {
    this.fullTurns += turns;
  }
  grab() {
    this.hand = { yaw: 0, pitch: 0 };
  }
  drag(yaw: number, pitch: number) {
    if (!this.hand) return;
    this.hand.yaw += yaw;
    this.hand.pitch += pitch;
  }
  release() {
    const { value, velocity } = this.springs.turn;
    this.hand = null;
    this.fullTurns = Math.round((value + clamp(velocity, -14, 14) * 0.35) / FULL_TURN);
  }

  jump(power: number) {
    if (this.air.height > 0 || this.air.crouch > 0) return;
    const push = this.gait ? this.gait.jump(power) : power;
    if (push === null) return;
    this.air.push = push;
    this.air.crouch = this.gait?.crouchSeconds ?? 0.1;
  }

  wantedFacing(wish: Wish): Facing {
    const { turning } = this.settings;
    return {
      yaw: this.springs.x.value * YAW_FROM_GAZE * turning,
      pitch: this.springs.y.value * PITCH_FROM_GAZE * turning,
      turn: this.fullTurns * FULL_TURN + (wish.turn ?? 0) * turning,
    };
  }

  step(seconds: number, settings: Settings, cursor: Cursor | null = null): Pose {
    this.settings = settings;
    const realDt = Math.min(LONGEST_STEP, seconds);
    const dt = realDt * settings.energy;
    this.time += dt;

    const noticed = cursor && cursor.closeness > 1 - settings.awareness ? cursor : null;
    let wish = this.wishFor(dt, noticed);
    const mark = this.sign.update(wish, realDt);
    this.sleepBreath += ((wish.isAsleep ? 1 : 0) - this.sleepBreath) * Math.min(1, dt * 2);
    const gazeJumped = Math.abs((wish.x ?? this.springs.x.value) - this.springs.x.value) > 1.1;
    this.blinking.update(dt, realDt, { gazeJumped, isStaring: (wish.eyeScale ?? 1) > STARING });

    this.air.grounded = this.air.height > 0 || this.air.crouch > 0 ? 0 : this.air.grounded + dt;
    if (this.gait) wish = this.gait.plan(dt, wish, { cursorCloseness: noticed?.closeness ?? 0 });
    const handling = { ...defaultHandling, ...this.gait?.handling(Math.min(1, settings.gait)) };
    for (let i = 0; i < SUBSTEPS; i++) this.simulate(dt / SUBSTEPS, wish, handling);
    if (this.hand) this.hand.yaw = this.hand.pitch = 0;
    return this.pose(mark);
  }

  /** Time goes by without it moving. Returns the mark it would show. */
  sitStill(seconds: number, { energy }: Settings) {
    const wish = this.obey(seconds * energy, noAbilities);
    return wish?.mark ? stillMark(wish.mark) : null;
  }

  private obey(dt: number, abilities: Abilities): Wish | null {
    const { attention, character, temperament } = this;
    return this.agenda.perform(
      dt,
      { ...abilities, side: character.side, temperament: character.temperament, eyes: temperament.eyes, toward: attention.toward },
      // Something to look at keeps it awake.
      (action) => !attention.isLookingAway && !(attention.target && (action === "waiting" || action === "sleep")),
    );
  }

  private start(whim: ActName) {
    this.whim = whim;
    this.duration = durationOf(whim);
    this.clock = new Clock();
    this.aim = { x: random(-1, 1), y: random(-1, 0.6) };
  }

  private wishFor(dt: number, cursor: Cursor | null): Wish {
    const { attention } = this;
    const cameClose = (cursor?.closeness ?? 0) > 0.8 && !this.wasCursorClose;
    this.wasCursorClose = (cursor?.closeness ?? 0) > 0.8;

    const told = this.obey(dt, this.abilities) ?? attention.heed(this.time);
    if (told) {
      this.whim = null;
      this.untilNextWhim = Math.max(this.untilNextWhim, 0.4);
      return told;
    }

    const wish = this.followWhim(dt);
    if (!cursor) {
      attention.ignore();
      return wish;
    }
    if (cameClose && this.character.temperament === "cheerful") this.jump(200);
    return attention.notice(cursor, wish, this.time, dt);
  }

  private followWhim(dt: number): Wish {
    if (this.whim === null) {
      this.untilNextWhim -= dt;
      if (this.untilNextWhim > 0) return {};
      this.start(pickAct(this.temperament.acts));
    }
    const { clock, duration, aim } = this;
    const wish = acts[this.whim!].play({
      ...this.abilities,
      side: aim.x < 0 ? -1 : 1,
      seconds: clock.seconds,
      at: clock.at,
      progress: clock.seconds / duration,
      duration,
      aimX: aim.x,
      aimY: aim.y,
      temperament: this.temperament,
      temperamentName: this.character.temperament,
    });
    clock.advance(dt * (this.whim === "meet" ? 1 : this.temperament.pace));
    if (clock.seconds >= duration) {
      this.whim = null;
      this.untilNextWhim = this.temperament.secondsBetweenActs * random(0.3, 1.6);
    }
    return wish;
  }

  private get abilities(): Abilities {
    return {
      jump: (power) => this.jump(power),
      twirl: (direction) => {
        const isTurning = Math.abs(this.fullTurns * FULL_TURN - this.springs.turn.value) >= 0.4;
        if (!isTurning && !this.hand) this.twirl(direction);
      },
      nudge: (part, speed) => (this.pushes[part] = (this.pushes[part] ?? 0) + speed),
    };
  }

  private simulate(dt: number, wish: Wish, handling: Handling) {
    const { springs, air, slowness, gait } = this;
    const { movement, wobble } = this.settings;
    const { eyes } = this.temperament;
    const before = {
      turn: springs.yaw.velocity + springs.turn.velocity,
      lean: springs.lean.velocity,
      tilt: springs.tilt.velocity,
      nod: springs.pitch.velocity + springs.nod.velocity,
      up: air.velocity,
    };
    this.push(handling);
    const isAirborne = air.height > 0;
    const wanted = this.wantedFacing(wish);
    const facing = gait ? gait.face(dt, wanted) : wanted;

    springs.x.pull(wish.x ?? springs.x.value * 0.4, 340 * slowness, 31, dt);
    springs.y.pull(wish.y ?? 0, 340 * slowness, 31, dt);
    springs.yaw.pull(facing.yaw, 95 * slowness * handling.yaw.stiffness, 15 * handling.yaw.damping, dt);
    springs.pitch.pull(facing.pitch, 95 * slowness * handling.pitch.stiffness, 15 * handling.pitch.damping, dt);
    if (this.hand) this.followHand(this.hand, dt);
    else {
      springs.turn.pull(facing.turn, handling.turn.stiffness, handling.turn.damping, dt);
      springs.nod.pull(0, 60, 9, dt);
    }

    const lean = wish.lean ?? (wish.x ?? 0) * 0.25;
    springs.lean.pull(lean * movement * handling.firmness * handling.leanAmount, 75 * slowness * handling.leanStiffness, 10, dt);
    const tilt = (wish.tilt ?? 0) + lean * handling.tiltFromLean + (gait?.extraTilt ?? 0);
    springs.tilt.pull(tilt * movement, handling.tilt?.stiffness ?? 70 * slowness, handling.tilt?.damping ?? 9, dt);

    const isJumping = air.crouch > 0 || isAirborne;
    const jumpStretch =
      air.crouch > 0 ? -0.16 * mix(air.push / 250, 0.95, handling.crouchDepth) : isAirborne ? Math.abs(air.velocity) * 0.00036 : 0;
    const stretch = 1 + ((wish.stretch ?? 1) - 1 + jumpStretch) * movement * handling.firmness + (gait?.extraStretch ?? 0);
    springs.stretch.pull(stretch, isJumping ? 520 : 210, isJumping ? 30 : 14, dt);

    const turnChange = springs.yaw.velocity + springs.turn.velocity - before.turn;
    const leanChange = springs.lean.velocity - before.lean;
    const shake = (-leanChange * 0.003 - turnChange * 0.003) / Math.max(dt, 1e-5) - springs.lean.velocity * 0.05;
    springs.wobble.pull((clamp(shake, -0.6, 0.6) + (wish.wobble ?? 0)) * wobble * handling.wobble, 170, 9, dt);

    springs.lid.pull(clamp(this.express(wish.lid, eyes.lid), 0, 1), 200 * slowness, 24, dt);
    springs.slope.pull(this.express(wish.slope, eyes.slope), 150, 20, dt);
    springs.joy.pull(clamp(this.express(wish.joy, eyes.joy ?? 0), 0, 1), 170, 22, dt);
    springs.eyeScale.pull(this.express(wish.eyeScale, 1), 260, 17, dt);
    springs.uneven.pull(this.express(wish.uneven, 0), 120, 16, dt);
    springs.squint.pull(clamp(this.express(wish.squint, eyes.squint ?? 0), 0, 0.7), 200, 24, dt);
    springs.shut.pull(wish.shut ?? 0, wish.shut ? 90 * slowness : 420, wish.shut ? 17 : 36, dt);

    this.fly(dt, wanted, handling);
    gait?.follow(dt, wish, {
      turn: springs.yaw.velocity + springs.turn.velocity - before.turn,
      lean: springs.lean.velocity - before.lean,
      tilt: springs.tilt.velocity - before.tilt,
      nod: springs.pitch.velocity + springs.nod.velocity - before.nod,
      up: air.velocity - before.up,
    });
  }

  private push({ firmness }: Handling) {
    const { movement } = this.settings;
    for (const [part, speed] of Object.entries(this.pushes) as [Nudgeable, number][]) {
      this.springs[part].velocity += speed * movement * (part === "stretch" ? firmness : 1);
    }
    this.pushes = {};
  }

  private express(wished: number | undefined, resting: number) {
    return resting + ((wished ?? resting) - resting) * this.settings.expressiveness;
  }

  private followHand(hand: { yaw: number; pitch: number }, dt: number) {
    const { turn, nod } = this.springs;
    const yaw = hand.yaw / SUBSTEPS;
    turn.value += yaw;
    turn.velocity += (yaw / Math.max(dt, 1e-4) - turn.velocity) * 0.2;
    nod.value = clamp(nod.value + hand.pitch / SUBSTEPS, -1.2, 1.2);
    nod.velocity = 0;
    this.gait?.turnedByHand(turn.value);
  }

  private fly(dt: number, wanted: Facing, { fallGravity, firmness }: Handling) {
    const { air, gait, springs } = this;
    if (air.crouch > 0 && (air.crouch -= dt) <= 0) {
      air.velocity = air.push;
      gait?.takeOff(wanted);
    }
    if (air.height <= 0 && air.velocity <= 0) return;
    air.velocity -= GRAVITY * (air.velocity < 0 ? fallGravity : 1) * dt;
    air.height += air.velocity * dt;
    if (air.height > 0) return;
    const speed = -air.velocity;
    springs.stretch.velocity -= Math.min(4, speed * 0.012) * firmness;
    const rebound = gait?.land(speed) ?? 0;
    air.height = rebound ? 0.01 : 0;
    air.velocity = rebound;
  }

  private pose(mark: Pose["mark"]): Pose {
    const { springs, air, time } = this;
    const { movement, breathing, turning } = this.settings;
    const { temperament } = this.character;
    const joy = clamp(springs.joy.value, 0, 1);
    const breathRate = temperament === "sleepy" ? 1.5 : temperament === "nervous" ? 3.4 : 2.1;
    const breath = mix(Math.sin(time * breathRate) * 0.012, Math.sin(time * 1.5) * 0.026, this.sleepBreath);
    const range = Math.max(turning, 0.25);
    const ahead = (gaze: Spring, body: Spring, reach: number) =>
      clamp(gaze.value * 0.2 + (gaze.value - body.value / (reach * range)) * 0.9, -1.1, 1.1);
    const pose: Pose = {
      lookX: ahead(springs.x, springs.yaw, YAW_FROM_GAZE),
      lookY: ahead(springs.y, springs.pitch, PITCH_FROM_GAZE),
      yaw: clamp(springs.yaw.value, -1.3, 1.3) + springs.turn.value,
      pitch: clamp(springs.pitch.value, -0.75, 0.75) + springs.nod.value,
      tilt: springs.tilt.value,
      lean: springs.lean.value,
      wobble: springs.wobble.value,
      stretch: clamp(springs.stretch.value + breath * breathing, 0.62, 1.15),
      height: air.height * movement,
      drift: 0,
      loose: { left: [0, 0], right: [0, 0] },
      ripple: { phase: time * 2.6, amount: 0, flap: 0 },
      eyeScale: clamp(springs.eyeScale.value, 0.4, 1.7),
      uneven: clamp(springs.uneven.value, -MOST_UNEVEN, MOST_UNEVEN),
      lid: clamp(springs.lid.value, 0, 1),
      slope: springs.slope.value,
      joy,
      squint: clamp(springs.squint.value, 0, 0.75),
      shut: clamp(Math.max(springs.shut.value, this.blinking.closed * (1 - joy)), 0, 1),
      mark,
    };
    this.gait?.shape(pose);
    return pose;
  }
}

const springsFor = ({ side }: Character, { eyes }: Temperament) => ({
  x: new Spring(side * 0.5),
  y: new Spring(),
  yaw: new Spring(),
  pitch: new Spring(),
  turn: new Spring(),
  nod: new Spring(),
  lean: new Spring(),
  tilt: new Spring(),
  stretch: new Spring(1),
  wobble: new Spring(),
  lid: new Spring(eyes.lid),
  slope: new Spring(eyes.slope),
  joy: new Spring(eyes.joy ?? 0),
  eyeScale: new Spring(1),
  uneven: new Spring(),
  squint: new Spring(eyes.squint ?? 0),
  shut: new Spring(),
});
