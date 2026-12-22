<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/wordmark-dark.webp" />
    <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/wordmark-light.webp" width="440" alt="dangotchi" />
  </picture>
</p>

<p align="center">Little living avatars, made from a name. For people, bots and anything else that needs a face.</p>

<p align="center"><img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/crowd.webp" alt="Sixteen avatars looking around, each made from a name" /></p>

Give it a name and get a 3D character that moves, looks around and reacts. The same name always gives the same one, so there are no images to upload or store.

**[Try it on dangotchi.mosi.sh](https://dangotchi.mosi.sh)**

## Install

```sh
bun add dangotchi
```

Works with npm, pnpm and yarn too. No dependencies.

## Use it

### HTML

```js
import "dangotchi/element";
```

```html
<dango-tchi name="Pedro" size="64" finish="felt"></dango-tchi>
```

### React

```jsx
import { Dangotchi } from "dangotchi/react";

<Dangotchi name="Pedro" size={64} finish="felt" />;
```

### Vue

```vue
<script setup>
import { Dangotchi } from "dangotchi/vue";
</script>

<template>
  <Dangotchi name="Pedro" :size="64" finish="felt" />
</template>
```

### Anything else

```js
import { dangotchi } from "dangotchi";

const avatar = dangotchi(canvas, "Pedro", { finish: "felt" });
avatar.update({ finish: "jelly" });
avatar.remove();
```

### A picture instead

`png` draws the same avatar as a still, without a browser or a graphics card.

```js
import { png } from "dangotchi/png";

const file = await png("Pedro", { size: 256, finish: "felt" });
```

### A picture from a URL

```js
import { handler } from "dangotchi/server";

Bun.serve({ fetch: handler() });
// GET /Pedro.png?size=256&finish=felt&body=cat&color=ff5500&background
```

`handler` takes a standard `Request` and returns a `Response`. Sizes go up to 512 unless you pass `maxSize`, and `defaults` sets what is used when the address leaves something out.

## Options

Only the name is needed.

| Option | Default | |
| --- | --- | --- |
| `size` | `64` | Width and height in pixels. `dangotchi()` fills the canvas you give it instead. |
| `finish` | `"soft"` | What it's made of: `soft`, `vinyl`, `jelly`, `glass`, `felt`, `gradient`, `flat`, `cel`, `outline` or `crayon`. |
| `body` | from the name | Any of `bodyNames`. |
| `color` | from the name | Any hex colour, like `#ff5500`. The shading, eyes and background follow it. |
| `background` | `false` | Adds a matching background colour. |
| `marks` | `false` | Shows a small sign for what it's doing, like a question mark when it asks. |
| `cursor` | `false` | Reacts when the cursor comes near. |
| `social` | `false` | Looks at other social avatars next to it now and then. |
| `interactive` | `false` | Click to poke, drag to rotate. |
| `still` | `false` | Holds still until someone hovers over it or you call an action. Good for long lists. |
| `hoverArea` | | An element around it that wakes a `still` one too, like `li` for the whole row. |
| `label` | the name | The label for screen readers. Use `false` if the name is already next to it. |
| `advanced` | | Fine-tuning, like `{ eyeSize: 1.1, energy: 0.8 }`. Try them all in the [playground](https://dangotchi.mosi.sh/#playground) and copy the result. |

<p align="center"><img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/finishes.webp" width="800" alt="The ten finishes, in the order above" /></p>

### For every avatar

Keep your settings in one object and use it for the whole app, or for a single avatar.

```js
import { dangotchi, setDefaults } from "dangotchi";

const rosy = { cheeks: 1, eyeSize: 1.1, energy: 1.4 };

setDefaults({ finish: "felt", advanced: rosy }); // every avatar
dangotchi(canvas, "Pedro", { advanced: rosy }); // just this one
```

`setDefaults` takes `finish`, `color`, `background`, `marks`, `cursor`, `social`, `interactive`, `still`, `hoverArea` and `advanced`. Avatars already on the page update too, and an avatar's own options always win. To turn something off for one avatar, pass `false`, or write `background="false"` in HTML.

## Reactions

Call an action when something happens in your app. Every personality does it differently.

```js
avatar.cheer(); // once
avatar.thinking(true); // until you turn it off
avatar.thinking(false);
```

All ten actions work both ways.

| | | |
| --- | --- | --- |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/poke.webp" width="96" alt="" /> | `poke()` | When someone clicks it. `interactive` does this for you. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/cheer.webp" width="96" alt="" /> | `cheer()` | When something works. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/wince.webp" width="96" alt="" /> | `wince()` | When something fails. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/greet.webp" width="96" alt="" /> | `greet()` | When someone arrives. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/listening.webp" width="96" alt="" /> | `listening()` | While someone writes or talks. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/thinking.webp" width="96" alt="" /> | `thinking()` | While it works on an answer. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/talking.webp" width="96" alt="" /> | `talking()` | While its answer comes in. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/asking.webp" width="96" alt="" /> | `asking()` | When it needs your answer, like an approval. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/waiting.webp" width="96" alt="" /> | `waiting()` | While something loads. Left on, it gets bored and falls asleep. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/sleep.webp" width="96" alt="" /> | `sleep()` | When nobody is around. Left on, it wakes up when you turn it off. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/follow.webp" width="96" alt="" /> | `follow(element)` | To watch an element or someone typing. |
| <img src="https://raw.githubusercontent.com/notborges/dangotchi/main/docs/reactions/lookAway.webp" width="96" alt="" /> | `lookAway(element)` | To look away, like from a password. |

Only one shows at a time. If several are on, it does the latest, then goes back to the one before.

The pictures have `marks` on.

Call them on what `dangotchi()` returns, on the `<dango-tchi>` element, or on a `ref` in React and Vue. `follow` and `lookAway` stop when you pass `null`. They never read what is typed.

## How it works

- The name decides the body, the colour and the personality. There are 24 bodies and eight personalities.
- Every avatar on the page is drawn on one shared WebGL canvas. The ones off screen aren't drawn, and `still` ones are drawn once.
- Without WebGL, avatars fall back to pictures that still move a little.
- With reduced motion on, they hold still.

## Development

```sh
bun run check     # types
bun test          # the browser tests need Google Chrome, set CHROME_PATH if it isn't found
bun run build     # writes dist/
bun run site      # dangotchi.mosi.sh on your computer, playground included
bun run pictures  # redraws the pictures on this page, needs img2webp from libwebp
bun examples/react/index.html
```

`src/bodies` makes the shapes, `src/character` turns a name into a character, `src/motion` moves it, `src/finishes` paints it, `src/marks` makes the signs and `src/render` draws it. `src/element`, `react`, `vue`, `png` and `server` are thin layers on top.

## Credits

Inspired by Grok Bot. Not affiliated with xAI.

[MIT](LICENSE)
