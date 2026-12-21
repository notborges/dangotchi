import { Dangotchi, type DangotchiRef } from "dangotchi/vue";
import { createApp, defineComponent, h, ref } from "vue";

const Chat = defineComponent(() => {
  const avatar = ref<DangotchiRef>();
  const isThinking = ref(false);
  const ask = () => {
    isThinking.value = !isThinking.value;
    avatar.value?.waiting(isThinking.value);
  };
  return () => [
    h(Dangotchi, { ref: avatar, name: "Helper", size: 160, cursor: true }),
    h("p", h("button", { type: "button", onClick: ask }, isThinking.value ? "Answer" : "Ask")),
  ];
});

createApp(Chat).mount("#app");
