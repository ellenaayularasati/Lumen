import { z } from "zod";

// ---------- Profile photo ----------

/**
 * An optional profile photo, kept only in this browser and in the plan file the person downloads.
 * It's a small square JPEG made in the browser (see `makeProfilePhoto`), never sent to the server.
 */
export const PHOTO_SIZE = 320;
export const PhotoSchema = z
  .string()
  .max(400_000)
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/);

/** Centre-crops an uploaded image to a square and shrinks it, so it's small enough to keep. */
export async function makeProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("That file isn't an image. Try a JPG or PNG.");
  if (file.size > 20_000_000) throw new Error("That image is too large. Try one under 20 MB.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Couldn't read that image. Try a JPG or PNG.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Couldn't process that image.");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.85);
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
