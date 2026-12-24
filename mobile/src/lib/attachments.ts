// Complaint attachments: which videos the API accepts and the shared 3-file cap.
// Pure helpers (no React / Expo imports) so they can be unit-tested directly.
// The API stays the authority on type and size; these only fail early on the phone.

export const MAX_ATTACHMENTS = 3; // the API accepts at most 3 attachments per complaint
export const VIDEO_TYPES = ['video/mp4', 'video/quicktime'] as const;

const EXTENSION_TYPES: Record<string, string> = { mp4: 'video/mp4', mov: 'video/quicktime' };
const GENERIC_TYPES = new Set(['', 'application/octet-stream', 'binary/octet-stream']);

export const UNSUPPORTED_VIDEO = 'Only MP4 or MOV videos can be attached.';

export function isVideo(mimeType: string | null | undefined): boolean {
  return typeof mimeType === 'string' && mimeType.trim().toLowerCase().startsWith('video/');
}

function extensionOf(name: string | null | undefined): string | null {
  if (!name) return null;
  const clean = name.split(/[?#]/)[0] ?? '';
  const m = /\.([A-Za-z0-9]+)$/.exec(clean);
  return m ? m[1].toLowerCase() : null;
}

/**
 * The MIME type to declare for a picked video, or null when it is not a
 * supported one. A reported supported type wins; a reported unsupported type is
 * rejected even if the extension looks right; a missing/generic type falls back
 * to the .mp4 / .mov extension. Never guesses beyond that.
 */
export function videoMimeType(asset: { mimeType?: string | null; fileName?: string | null; uri?: string | null }): string | null {
  const reported = typeof asset.mimeType === 'string' ? asset.mimeType.trim().toLowerCase() : '';
  if ((VIDEO_TYPES as readonly string[]).includes(reported)) return reported;
  if (!GENERIC_TYPES.has(reported)) return null;
  const ext = extensionOf(asset.fileName) ?? extensionOf(asset.uri);
  return (ext && EXTENSION_TYPES[ext]) || null;
}

const mb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/**
 * Returns a message for the user when the video cannot be attached, else null.
 * With no known server limit the size check is skipped and the server decides.
 */
export function checkVideo(mimeType: string | null | undefined, sizeBytes: number | null | undefined, maxMb?: number | null): string | null {
  if (!mimeType || !(VIDEO_TYPES as readonly string[]).includes(mimeType)) return UNSUPPORTED_VIDEO;
  if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes) || sizeBytes <= 0) return "Couldn't read this video. Pick another one.";
  if (typeof maxMb === 'number' && Number.isFinite(maxMb) && maxMb > 0 && sizeBytes > maxMb * 1024 * 1024) {
    return `This video is ${mb(sizeBytes)}; the limit is ${maxMb} MB.`;
  }
  return null;
}

/** Appends `file` unless the list is full or it is already there (same uri). */
export function addAttachment<T extends { uri: string }>(list: readonly T[], file: T): T[] {
  if (list.length >= MAX_ATTACHMENTS || list.some((x) => x.uri === file.uri)) return [...list];
  return [...list, file];
}
