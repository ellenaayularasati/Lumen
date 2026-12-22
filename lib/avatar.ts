import { z } from "zod";

// Options for the profile avatar. Kept small on purpose: a few choices per part.

export const HAIR_STYLES = ["long", "bob", "buns", "braids", "pigtails", "short", "spiky", "curly"] as const;
export const HAIR_COLORS = ["pink", "black", "brown", "blonde", "mint", "lavender", "grey"] as const;
export const SKIN_TONES = ["light", "warm", "tan", "deep"] as const;
export const EYE_SHAPES = ["round", "almond", "dot", "sparkly", "happy", "sleepy", "wink"] as const;
export const EYE_COLORS = ["charcoal", "brown", "blue", "green", "pink"] as const;
export const EXPRESSIONS = ["calm", "smile", "surprised", "pout"] as const;
export const ACCESSORIES = ["none", "headband", "beanie", "strawberry", "headphones", "bonnet", "bows"] as const;

export const AvatarSchema = z.object({
  hair: z.enum(HAIR_STYLES),
  hairColor: z.enum(HAIR_COLORS),
  skin: z.enum(SKIN_TONES),
  eyes: z.enum(EYE_COLORS),
  // Older saved avatars have no eye shape; they get round eyes.
  eyeShape: z.enum(EYE_SHAPES).default("round"),
  expression: z.enum(EXPRESSIONS),
  accessory: z.enum(ACCESSORIES),
});
export type Avatar = z.infer<typeof AvatarSchema>;

export const DEFAULT_AVATAR: Avatar = {
  hair: "long",
  hairColor: "pink",
  skin: "light",
  eyes: "charcoal",
  eyeShape: "round",
  expression: "calm",
  accessory: "headband",
};

export const HAIR_HEX: Record<Avatar["hairColor"], string> = {
  pink: "#f7c6d9",
  black: "#3d3c42",
  brown: "#8b5e3c",
  blonde: "#f5e07a",
  mint: "#bfeedd",
  lavender: "#d8c8f2",
  grey: "#a3a3aa",
};
export const SKIN_HEX: Record<Avatar["skin"], string> = {
  light: "#f9dfc8",
  warm: "#efc49c",
  tan: "#c99266",
  deep: "#8e5d3d",
};
export const EYE_HEX: Record<Avatar["eyes"], string> = {
  charcoal: "#3f3f47",
  brown: "#7a4a2a",
  blue: "#5b8fd6",
  green: "#5ea97b",
  pink: "#d9799f",
};

export const LABELS = {
  hair: { long: "Long", bob: "Bob", buns: "Buns", braids: "Braids", pigtails: "Pigtails", short: "Short", spiky: "Spiky", curly: "Curly" },
  eyeShape: { round: "Round", almond: "Almond", dot: "Dot", sparkly: "Sparkly", happy: "Happy", sleepy: "Sleepy", wink: "Wink" },
  expression: { calm: "Calm", smile: "Smile", surprised: "Surprised", pout: "Pout" },
  accessory: {
    none: "None",
    headband: "Dotty headband",
    beanie: "Star beanie",
    strawberry: "Strawberry clip",
    headphones: "Headphones",
    bonnet: "Frilly bonnet",
    bows: "Ribbon bows",
  },
} as const;

const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function randomAvatar(): Avatar {
  return {
    hair: pick(HAIR_STYLES),
    hairColor: pick(HAIR_COLORS),
    skin: pick(SKIN_TONES),
    eyes: pick(EYE_COLORS),
    eyeShape: pick(EYE_SHAPES),
    expression: pick(EXPRESSIONS),
    accessory: pick(ACCESSORIES),
  };
}

// ---------- Usernames ----------

export const USERNAME_RULE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,18}[a-zA-Z0-9]$/;
export const USERNAME_HELP = "3–20 characters: letters, numbers, dots, dashes or underscores.";

export function usernameProblem(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return "Choose a username.";
  if (trimmed.length < 3) return "At least 3 characters.";
  if (trimmed.length > 20) return "20 characters at most.";
  if (!USERNAME_RULE.test(trimmed)) return USERNAME_HELP;
  return null;
}
