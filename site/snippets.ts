import type { DangotchiOptions, Defaults } from "dangotchi";

type Example = DangotchiOptions & { name: string };

const isPresent = ([, value]: [string, unknown]) => value !== undefined;
const present = (example: object) => Object.entries(example).filter(isPresent);
const escapeHtml = (text: string) => text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function literal(value: unknown, isTall = false): string {
  if (typeof value !== "object" || value === null) return JSON.stringify(value);
  const lines = present(value).map(([key, each]) => `${key}: ${literal(each)}`);
  if (lines.length === 0) return "{}";
  return isTall ? `{\n${lines.map((line) => `  ${line},\n`).join("")}}` : `{ ${lines.join(", ")} }`;
}

const attribute = ([key, value]: [string, unknown]) => (value === true ? key : `${key}="${escapeHtml(String(value))}"`);
const jsxProp = ([key, value]: [string, unknown]) => {
  if (value === true) return key;
  const isPlainText = typeof value === "string" && !/["\\&{]/.test(value);
  return isPlainText ? `${key}="${value}"` : `${key}={${literal(value)}}`;
};
const vueProp = ([key, value]: [string, unknown]) =>
  typeof value === "object" ? `:${key}="${escapeHtml(literal(value).replaceAll('"', "'"))}"` : attribute([key, value]);

/** The call that sets something for everyone, or nothing if there is nothing to set. */
function everyone(defaults: Defaults = {}) {
  const { advanced, ...others } = defaults;
  const options = [...present(others).map(([key, value]) => `${key}: ${literal(value)}`), ...(advanced ? ["advanced"] : [])];
  if (options.length === 0) return "";
  return `${advanced ? `const advanced = ${literal(advanced, true)};\n` : ""}setDefaults({ ${options.join(", ")} });`;
}

const paragraphs = (...parts: string[]) => parts.filter(Boolean).join("\n\n");

const call = (options: object) => (present(options).length > 0 ? `, ${literal(options)}` : "");

export const snippets = {
  HTML({ advanced, ...example }: Example, defaults?: Defaults) {
    const setup = everyone(defaults);
    const imports = `// In your script\nimport "dangotchi/element";${setup && '\nimport { setDefaults } from "dangotchi";'}`;
    const own = advanced ? `document.querySelector("dango-tchi").advanced = ${literal(advanced)};` : "";
    return paragraphs(imports, setup, own, `<!-- In your page -->\n<dango-tchi ${present(example).map(attribute).join(" ")}></dango-tchi>`);
  },
  React(example: Example, defaults?: Defaults) {
    const setup = everyone(defaults);
    const imports = `${setup && 'import { setDefaults } from "dangotchi";\n'}import { Dangotchi } from "dangotchi/react";`;
    return paragraphs(imports, setup, `<Dangotchi ${present(example).map(jsxProp).join(" ")} />`);
  },
  Vue(example: Example, defaults?: Defaults) {
    const setup = everyone(defaults);
    const component = `<script setup>\nimport { Dangotchi } from "dangotchi/vue";\n</script>\n\n<template>\n  <Dangotchi ${present(example).map(vueProp).join(" ")} />\n</template>`;
    if (!setup) return component;
    return paragraphs('// Where your app starts\nimport { setDefaults } from "dangotchi";', setup, `<!-- In a component -->\n${component}`);
  },
  JavaScript({ name, ...options }: Example, defaults?: Defaults) {
    const setup = everyone(defaults);
    const imports = `import { dangotchi${setup && ", setDefaults"} } from "dangotchi";`;
    return paragraphs(imports, setup, `const avatar = dangotchi(canvas, ${JSON.stringify(name)}${call(options)});\navatar.cheer();`);
  },
  PNG({ name, marks: _, cursor: __, interactive: ___, still: ____, ...options }: Example, defaults?: Defaults) {
    const setup = everyone(defaults && { ...defaults, marks: undefined, cursor: undefined, interactive: undefined, still: undefined });
    const imports = `import { png${setup && ", setDefaults"} } from "dangotchi/png";`;
    return paragraphs(imports, setup, `const file = await png(${JSON.stringify(name)}, ${literal({ size: 256, ...options })});`);
  },
  Server({ name, finish, body, color, background, advanced }: Example, defaults?: Defaults) {
    const { marks, cursor, interactive, still, ...look } = { advanced, ...defaults };
    const query = new URLSearchParams(present({ size: 256, finish, body, color: color?.slice(1), background }).map(([key, value]) => [key, String(value)]));
    const options = present(look).length > 0 ? `{ defaults: ${literal(look)} }` : "";
    return `import { handler } from "dangotchi/server";\n\nBun.serve({ fetch: handler(${options}) });\n\n// GET /${encodeURIComponent(name)}.png?${query}`;
  },
};
export type Platform = keyof typeof snippets;

export function highlighted(code: string): (Node | string)[] {
  return code.split(/("(?:\\.|[^"\\])*"|\/\/.*|<!--.*?-->)/).map((part, i) => {
    if (i % 2 === 0) return part;
    const span = document.createElement("span");
    span.className = part.startsWith('"') ? "string" : "comment";
    span.textContent = part;
    return span;
  });
}
