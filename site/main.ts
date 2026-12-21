import { setUpChat } from "./chat";
import { codeExamples } from "./code";
import { find } from "./dom";
import { setUpHero } from "./hero";
import { setUpHost } from "./host";
import { setUpPanel } from "./playground/panel";
import { setUpStage } from "./playground/stage";
import { setUpReactions } from "./reactions";
import { setUpSettings } from "./settings";
import { snippets } from "./snippets";
import { state } from "./state";
import { addWordmarks } from "./wordmark";

addWordmarks();
setUpHost();
setUpHero();
codeExamples(find("usage-code"), "usage", (platform) =>
  snippets[platform]({ name: state.name, finish: state.finish === "soft" ? undefined : state.finish }),
);
setUpChat();
setUpStage();
setUpPanel();
setUpReactions();
setUpSettings();
