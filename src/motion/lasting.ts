import type { ActionName } from "./actions";

/** One time, or on and off. */
export type Extent = "once" | boolean;

const news: ActionName[] = ["cheer", "wince"];
const endedByNews: ActionName[] = ["waiting", "sleep"];

/** What it was told to do until it is told otherwise. It outlives the avatar, which is made anew for another name. */
export class Lasting {
  /** The latest one comes last. */
  private actions: readonly ActionName[] = [];

  get isEmpty() {
    return this.actions.length === 0;
  }

  tell(action: ActionName, extent: Extent) {
    if (extent && news.includes(action)) this.actions = this.actions.filter((each) => !endedByNews.includes(each));
    if (extent === "once") return;
    this.actions = this.actions.filter((each) => each !== action);
    if (extent) this.actions = [...this.actions, action];
  }

  latest(canDo: (action: ActionName) => boolean) {
    return this.actions.filter(canDo).at(-1) ?? null;
  }
}
