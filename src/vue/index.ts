import { defineComponent, h, onBeforeUnmount, onMounted, shallowRef, watch, type PropType } from "vue";
import type { BodyName } from "../bodies/catalog";
import { dangotchi, type Dangotchi as Avatar, type Reactions } from "../element/avatar";
import type { FinishName } from "../finishes";
import type { Advanced } from "../options";

export type DangotchiRef = Reactions;

export const Dangotchi = defineComponent({
  name: "Dangotchi",
  props: {
    name: { type: String, required: true },
    /** Width and height in CSS pixels. */
    size: { type: Number, default: 64 },
    body: String as PropType<BodyName>,
    finish: String as PropType<FinishName>,
    color: String,
    background: { type: Boolean, default: undefined },
    cursor: { type: Boolean, default: undefined },
    social: { type: Boolean, default: undefined },
    interactive: { type: Boolean, default: undefined },
    still: { type: Boolean, default: undefined },
    hoverArea: String,
    label: { type: [String, Boolean] as PropType<string | false>, default: undefined },
    advanced: Object as PropType<Advanced>,
  },
  setup(props, { expose }) {
    const canvas = shallowRef<HTMLCanvasElement>();
    let avatar: Avatar | null = null;
    const options = () => {
      const { finish, color, background, cursor, social, interactive, still, hoverArea, label, advanced } = props;
      return { finish, color, background, cursor, social, interactive, still, hoverArea, label, advanced };
    };
    const create = () => {
      avatar?.remove();
      avatar = dangotchi(canvas.value!, props.name, { ...options(), body: props.body });
    };

    onMounted(create);
    onBeforeUnmount(() => avatar?.remove());
    watch(() => [props.name, props.body], create, { flush: "post" });
    watch(options, (changed) => avatar?.update(changed), { deep: true });

    const reactions: Reactions = {
      cheer: () => avatar?.cheer(),
      wince: () => avatar?.wince(),
      poke: () => avatar?.poke(),
      listening: (on) => avatar?.listening(on),
      thinking: (on) => avatar?.thinking(on),
      talking: (on) => avatar?.talking(on),
      waiting: (on) => avatar?.waiting(on),
      sleep: (on) => avatar?.sleep(on),
      follow: (element) => avatar?.follow(element),
      lookAway: (element) => avatar?.lookAway(element),
    };
    expose(reactions);
    return () => h("canvas", { ref: canvas, style: { width: `${props.size}px`, height: `${props.size}px` } });
  },
});
