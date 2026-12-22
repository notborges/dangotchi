import type { ActionName } from "../motion/actions";
import type { Extent } from "../motion/lasting";
import { Avatar, type DangotchiOptions } from "./avatar";
import { Orders } from "./orders";
import type { Performer } from "./reactions";

/** Keeps the avatar of a component, which needs a new one for every name. The next one goes on with what the last was told. */
export class Keeper implements Performer {
  private readonly orders = new Orders();
  private avatar: Avatar | null = null;

  get isEmpty() {
    return this.avatar === null;
  }

  create(canvas: HTMLCanvasElement, name: string, options: DangotchiOptions) {
    this.remove();
    this.avatar = new Avatar(canvas, name, options, this.orders);
  }
  update(options: DangotchiOptions) {
    this.avatar?.update(options);
  }
  remove() {
    this.avatar?.remove();
    this.avatar = null;
  }

  tell(action: ActionName, extent: Extent) {
    if (this.avatar) this.avatar.tell(action, extent);
    else this.orders.lasting.tell(action, extent);
  }
  follow(element: Element | null) {
    this.orders.following = element ?? null;
    this.avatar?.rouse();
  }
  lookAway(element: Element | null) {
    this.orders.avoiding = element ?? null;
    this.avatar?.rouse();
  }
}
