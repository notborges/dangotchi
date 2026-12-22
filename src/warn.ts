const said = new Set<string>();

/** Something that is asked for on every frame would otherwise say it on every frame. */
export function warnOnce(message: string) {
  if (said.has(message)) return;
  said.add(message);
  console.warn(`dangotchi: ${message}`);
}
