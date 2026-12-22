import { character, dangotchi, type BodyName, type Dangotchi, type DangotchiOptions, type FinishName } from "dangotchi";

export interface State {
  name: string;
  finish: FinishName;
  /** Undefined while the name decides. */
  body?: BodyName;
  /** Undefined while the name decides. */
  color?: string;
  background: boolean;
  marks: boolean;
  cursor: boolean;
  interactive: boolean;
  still: boolean;
  advanced: NonNullable<DangotchiOptions["advanced"]>;
}

export const state: State = { name: "Kate", finish: "soft", background: false, marks: true, cursor: true, interactive: true, still: false, advanced: {} };
const listeners = new Set<() => void>();

export function change(changes: Partial<State>) {
  Object.assign(state, changes);
  for (const listener of listeners) listener();
}

export function onChange(listener: () => void) {
  listeners.add(listener);
  listener();
}

export const ownBody = () => character(state.name).body;

/** Keeps one avatar on a canvas, and only starts a new one when it becomes somebody else. */
export function keepAvatar(canvas: HTMLCanvasElement) {
  let avatar: Dangotchi | null = null;
  let current = "";
  return {
    get avatar() {
      return avatar!;
    },
    /** Returns true if somebody new appeared. */
    show(name: string, { body, ...options }: DangotchiOptions) {
      const next = `${body}/${name}`;
      if (avatar && next === current) {
        avatar.update(options);
        return false;
      }
      avatar?.remove();
      avatar = dangotchi(canvas, name, { ...options, body });
      current = next;
      return true;
    },
  };
}
