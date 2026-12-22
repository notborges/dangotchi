import { stillMoments, type MarkMoment, type MarkName } from "../marks/mark";
import { clamp, smoothstep } from "../math";
import type { Wish } from "./pose";

const APPEARING_SECONDS = 0.2;
const LEAVING_SECONDS = 0.25;

/** For those who don't want anything to move. */
export const stillMark = (name: MarkName): MarkMoment => ({ name, seconds: stillMoments[name], presence: 1, speechTime: stillMoments[name] });

/** The mark over its head. One has to be gone before the next can appear. */
export class Sign {
  private showing: MarkMoment | null = null;

  get isShowing() {
    return this.showing !== null;
  }

  update({ mark: wanted, speechTime }: Wish, dt: number): MarkMoment | null {
    if (this.showing) {
      const { showing } = this;
      showing.seconds += dt;
      showing.speechTime = speechTime ?? showing.speechTime;
      showing.presence = clamp(showing.presence + (showing.name === wanted ? dt / APPEARING_SECONDS : -dt / LEAVING_SECONDS), 0, 1);
      if (showing.presence === 0) this.showing = null;
    }
    if (!this.showing && wanted) this.showing = { name: wanted, seconds: 0, presence: 0, speechTime: speechTime ?? 0 };
    return this.showing && { ...this.showing, presence: smoothstep(0, 1, this.showing.presence) };
  }
}
