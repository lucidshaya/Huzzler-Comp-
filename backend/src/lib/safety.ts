/**
 * Small guards shared by routes and services.
 */

/**
 * Makes text safe for an exact, case-insensitive `ilike` match. Without this, `%` and `_` act as
 * wildcards, so a username of "%" would match someone else's account.
 */
export const exactLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * True if a storage path sits in the user's own folder (optionally a sub-folder), with no tricks
 * like "../" that could point into someone else's folder.
 */
export function isOwnPath(userId: string, path: unknown, folder = ""): path is string {
  if (typeof path !== "string" || path.length > 300) return false;
  if (path.includes("..") || path.includes("//") || path.includes("\\") || /[\u0000-\u001f]/.test(path)) return false;
  return path.startsWith(`${userId}/${folder ? `${folder}/` : ""}`);
}
