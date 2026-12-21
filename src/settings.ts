export interface Setting {
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
}

const setting = (label: string, min: number, max: number, step: number, value: number): Setting => ({
  label,
  min,
  max,
  step,
  default: value,
});

export const settingGroups = {
  Body: {
    scale: setting("Size", 0.6, 1.25, 0.01, 1),
    shading: setting("Shading", 0, 2, 0.01, 1),
    puffiness: setting("Puffiness", 0.4, 1.8, 0.01, 1),
    lightAngle: setting("Light direction", -180, 180, 1, -122),
    texture: setting("Material strength", 0, 2, 0.01, 1),
    saturation: setting("Colour strength", 0, 1.4, 0.01, 1),
    brightness: setting("Brightness", -0.2, 0.2, 0.005, 0),
    shadow: setting("Floor shadow", 0, 1.5, 0.01, 1),
  },
  Markings: {
    cheeks: setting("Cheeks", 0, 1, 0.01, 0),
    facePatches: setting("Face patch chance", 0, 1, 0.01, 0.4),
    animalMarkings: setting("Animal markings chance", 0, 1, 0.01, 0.4),
    lowEyes: setting("Low eyes chance", 0, 1, 0.01, 0.35),
    twoTone: setting("Two-tone", 0, 1, 0.01, 0),
  },
  Eyes: {
    eyeSize: setting("Size", 0.5, 1.8, 0.01, 1),
    eyeHeight: setting("Height", 0.5, 1.6, 0.01, 1),
    eyeSpacing: setting("Spacing", 0.5, 1.7, 0.01, 1),
    eyeLevel: setting("Position", -25, 25, 0.5, 0),
    gazeRange: setting("Gaze range", 0, 2, 0.01, 1),
    expressiveness: setting("Expressiveness", 0, 1.6, 0.01, 1),
  },
  Motion: {
    energy: setting("Energy", 0.2, 2.2, 0.01, 1),
    movement: setting("Body movement", 0, 2, 0.01, 1),
    turning: setting("Turning", 0, 2, 0.01, 1),
    gait: setting("Body-specific movement", 0, 1.5, 0.01, 1),
    wobble: setting("Wobble", 0, 2, 0.01, 1),
    breathing: setting("Breathing", 0, 3, 0.01, 1),
    awareness: setting("Cursor awareness", 0, 1, 0.01, 1),
  },
} satisfies Record<string, Record<string, Setting>>;

type Groups = typeof settingGroups;
export type SettingName = { [G in keyof Groups]: keyof Groups[G] }[keyof Groups];
export type Settings = Record<SettingName, number>;

export const defaultSettings = Object.fromEntries(
  Object.values(settingGroups).flatMap((group) => Object.entries(group).map(([name, { default: value }]) => [name, value])),
) as Settings;
