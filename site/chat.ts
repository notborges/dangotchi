import { dangotchi } from "dangotchi";
import { find, make } from "./dom";
import { keepAvatar, onChange, state } from "./state";

const THINKING = 2600;

/** A small conversation, the way an app would use the library: it reads along, waits for the answer and is glad when it comes. */
export function setUpChat() {
  const lines = find("chat-lines");
  const field = find<HTMLInputElement>("chat-field");
  const status = find("chat-status");
  const bot = dangotchi(document.querySelector<HTMLCanvasElement>(".chat-head canvas")!, "Popo", { body: "robot", label: false, interactive: false });

  const add = (text: string, isMine: boolean) => {
    const canvas = make("canvas");
    const line = make("li", { className: isMine ? "mine" : "" }, canvas, make("p", { textContent: text }));
    if (isMine) {
      const slot = keepAvatar(canvas);
      onChange(() => {
        const { name, finish, body, advanced } = state;
        slot.show(name, { finish, body, advanced, interactive: false });
      });
    } else dangotchi(canvas, "Popo", { body: "robot", interactive: false });
    lines.append(line);
    lines.scrollTo({ top: lines.scrollHeight, behavior: "smooth" });
  };

  add("Can you move my call to Friday?", true);
  add("Done. Friday at 10, and I let everyone know.", false);
  add("Perfect, thank you!", true);
  add("Anytime.", false);

  field.onfocus = () => bot.follow(field);
  field.onblur = () => bot.follow(null);
  let isAnswering = false;
  find("chat-form").onsubmit = (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (isAnswering) return;
    if (!text) return bot.wince();
    isAnswering = true;
    add(text, true);
    field.value = "";
    status.textContent = "Thinking";
    bot.waiting(true);
    setTimeout(() => {
      isAnswering = false;
      bot.waiting(false);
      bot.cheer();
      status.textContent = "Assistant";
      add("Got it. I'll let you know when it's done.", false);
    }, THINKING);
  };
}
