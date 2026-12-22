import { dangotchi, type Dangotchi } from "dangotchi";
import { button, find, make } from "./dom";
import { keepAvatar, onChange, state } from "./state";

const THINKING = 2600;
const PER_WORD = 200;
const POPO = { body: "robot", interactive: false, marks: true } as const;
const isNo = (text: string) => /^no(t|pe)?\b/i.test(text);

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

/** A small conversation, the way an app would use the library: it thinks about the answer, says it, and asks before it does anything. */
export function setUpChat() {
  const chat = find("chat");
  const lines = find("chat-lines");
  const replies = find("chat-replies");
  const field = find<HTMLInputElement>("chat-field");
  const status = find("chat-status");
  const head = dangotchi(chat.querySelector("canvas")!, "Popo", { ...POPO, label: false });
  let speaker!: Dangotchi;
  let isAnswering = false;

  const scrollDown = () => lines.scrollTo({ top: lines.scrollHeight, behavior: "smooth" });
  const addLine = (text: string, isMine: boolean) => {
    const canvas = make("canvas");
    const words = make("p", { textContent: text });
    lines.append(make("li", { className: isMine ? "mine" : "" }, canvas, words));
    scrollDown();
    return { canvas, words };
  };
  const addMine = (text: string) => {
    const slot = keepAvatar(addLine(text, true).canvas);
    onChange(() => {
      const { name, finish, body, color, advanced } = state;
      slot.show(name, { finish, body, color, advanced, interactive: false });
    });
  };
  const addAnswer = (text = "") => {
    const { canvas, words } = addLine(text, false);
    speaker = dangotchi(canvas, "Popo", POPO);
    return words;
  };
  const ask = (isAsking: boolean) => {
    replies.hidden = !isAsking;
    status.textContent = isAsking ? "Needs your answer" : "Assistant";
    speaker.asking(isAsking);
    scrollDown();
  };

  const send = async (text: string) => {
    isAnswering = true;
    const isReply = !replies.hidden;
    ask(false);
    addMine(text);

    const words = addAnswer();
    status.textContent = "Thinking";
    speaker.thinking(true);
    await wait(THINKING);
    speaker.thinking(false);

    status.textContent = "Answering";
    speaker.talking(true);
    const answer = !isReply ? "I can do that now. Shall I go ahead?" : isNo(text) ? "Okay, I'll leave it as it is." : "Done. I let everyone know.";
    for (const word of answer.split(" ")) {
      words.append(`${word} `);
      scrollDown();
      await wait(PER_WORD);
    }
    speaker.talking(false);

    ask(!isReply);
    if (isReply && !isNo(text)) speaker.cheer();
    isAnswering = false;
  };

  replies.append(...["Yes, please", "Not now"].map((reply) => Object.assign(button(reply, () => send(reply)), { className: "pill" })));
  field.onfocus = () => head.follow(field);
  field.onblur = () => head.follow(null);
  find("chat-form").onsubmit = (event) => {
    event.preventDefault();
    if (isAnswering) return;
    const text = field.value.trim();
    if (!text) return speaker.wince();
    field.value = "";
    send(text);
  };

  addMine("What's on today?");
  addAnswer("Two calls, and nothing after lunch.");
  addMine("Can you move the second one to Friday?");
  addAnswer("Friday at 10 is free. Shall I move it?");
  ask(true);
  const arrival = new IntersectionObserver(
    ([entry]) => {
      if (!entry!.isIntersecting) return;
      head.greet();
      arrival.disconnect();
    },
    { threshold: 0.5 },
  );
  arrival.observe(chat);
}
