import { Lasting } from "../motion/lasting";

/** Everything it was told to go on with. */
export class Orders {
  readonly lasting = new Lasting();
  following: Element | null = null;
  avoiding: Element | null = null;
}
