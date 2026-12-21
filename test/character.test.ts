import { expect, test } from "bun:test";
import { character } from "dangotchi";

/** If this fails, everyone who uses the library gets different avatars. */
test("a name keeps its character for good", () => {
  const traits = ["Pedro", "kate@example.com", "Ivan", "Zoë", "李雷", "🍡", "agent-7", ""].map((name) => {
    const { name: _, ...rest } = character(name);
    return [name, rest];
  });
  expect(Object.fromEntries(traits)).toMatchSnapshot();
});
