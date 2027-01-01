export type MediaKind = "video" | "animation" | undefined;

export const DEFAULT_VIDEO_SEEK_SECONDS = 5;
export const MIN_VIDEO_SEEK_SECONDS = 1;
export const MAX_VIDEO_SEEK_SECONDS = 300;

export function normalizeVideoSeekSeconds(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value)
    ? clamp(Math.round(value), MIN_VIDEO_SEEK_SECONDS, MAX_VIDEO_SEEK_SECONDS)
    : DEFAULT_VIDEO_SEEK_SECONDS;
}

export function supportsMediaAction(kind: MediaKind, action: string): boolean {
  return kind === "video" || (kind === "animation" && !/^video-(mute|volume)/.test(action));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
