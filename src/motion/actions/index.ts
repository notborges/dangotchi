import type { Action } from "./action";
import { asking } from "./asking";
import { cheer } from "./cheer";
import { greet } from "./greet";
import { listening } from "./listening";
import { poke } from "./poke";
import { sleep, wake } from "./sleep";
import { talking } from "./talking";
import { thinking } from "./thinking";
import { waiting } from "./waiting";
import { wince } from "./wince";

/** Everything it can be told to do. */
const told = { poke, cheer, wince, greet, listening, thinking, talking, asking, waiting, sleep };

export type ActionName = keyof typeof told;
export const actionNames = Object.keys(told) as ActionName[];

export const actions: Record<ActionName | "wake", Action> = { ...told, wake };
