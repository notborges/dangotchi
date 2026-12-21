export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return h >>> 0;
}

const traitHash = (name: string, trait: string) => hash(`${trait}:${name}:${trait}`);

export const pick = <T>(name: string, trait: string, options: readonly T[]): T => options[traitHash(name, trait) % options.length]!;
export const fraction = (name: string, trait: string) => traitHash(name, trait) / 4294967296;
