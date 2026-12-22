import { setDefaults, type Advanced } from "dangotchi";
import { showCode } from "./code";
import { find, make, option } from "./dom";
import { literal } from "./snippets";
import { keepAvatar, onChange, state } from "./state";

const rosy: Advanced = { cheeks: 1, eyeSize: 1.1, energy: 1.4 };
const object = `const rosy = ${literal(rosy, true)};`;
const others = ["Rosa", "Leo", "Nina", "Theo"];

const scopes = {
  "Just one": {
    code: () => `import { dangotchi } from "dangotchi";\n\n${object}\n\ndangotchi(canvas, ${JSON.stringify(state.name)}, { advanced: rosy });`,
    everyone: undefined,
  },
  "Every avatar": {
    code: () => `import { setDefaults } from "dangotchi";\n\n${object}\n\nsetDefaults({ advanced: rosy });`,
    everyone: rosy,
  },
};
type Scope = keyof typeof scopes;

/** Not a mock: "Every avatar" really does change every avatar on this page. */
export function setUpSettings() {
  let scope: Scope = "Just one";
  const cast = [state.name, ...others].map((_, i) => {
    const canvas = make("canvas");
    const label = make("span");
    find("scope-cast").append(make("figure", {}, canvas, label));
    return { slot: keepAvatar(canvas), label, isHost: i === 0 };
  });

  const show = () => {
    const { code, everyone } = scopes[scope];
    showCode("scope-code", code());
    cast.forEach(({ slot, label, isHost }, i) => {
      const name = isHost ? state.name : others[i - 1]!;
      label.textContent = name;
      slot.show(name, { finish: state.finish, body: isHost ? state.body : undefined, color: isHost ? state.color : undefined, advanced: isHost ? rosy : undefined, label: false });
    });
    setDefaults({ interactive: true, advanced: everyone });
  };
  for (const each of Object.keys(scopes) as Scope[]) {
    const { input, element } = option("scope", each, () => {
      scope = each;
      show();
    }, each);
    input.checked = each === scope;
    find("scope").append(element);
  }
  onChange(show);
}
