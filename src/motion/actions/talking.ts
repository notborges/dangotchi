import { speechAt } from "../speech";
import { withManners, type Action, type Play } from "./action";

const talk =
  (pace: number, energy: number): Play =>
  ({ seconds, toward, eyes }) => {
    const { beat, loudness, sway } = speechAt(seconds * pace);
    return {
      x: toward.x + sway * 0.22,
      y: toward.y - loudness * 0.12 + beat * 0.16,
      stretch: 1 + beat * 0.07 * energy,
      tilt: (sway * 6 + beat * 8) * energy,
      lean: toward.x * 0.3 + sway * 0.3 * energy,
      joy: eyes.joy ?? 0,
      mark: "sound",
      speechTime: seconds * pace,
    };
  };

export const talking: Action = {
  seconds: 4.5,
  play: withManners(talk(1, 1), {
    sleepy: talk(0.6, 0.7),
    grumpy: (moment) => ({ ...talk(0.9, 0.8)(moment), slope: 0.7 + speechAt(moment.seconds * 0.9).loudness * 0.3 }),
    shy: (moment) => ({ ...talk(0.9, 0.6)(moment), y: moment.toward.y + 0.3 }),
    cheerful: talk(1.15, 1.4),
    curious: talk(1.1, 1.15),
    nervous: talk(1.45, 0.9),
    dreamy: talk(0.7, 1),
  }),
};
