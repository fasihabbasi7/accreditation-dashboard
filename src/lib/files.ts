// UC-11 rules for evidence files: allowed types, size limit and content check.
export const MAX_BYTES = 5 * 1024 * 1024;
const ZIP = [0x50, 0x4b, 0x03, 0x04];
export const TYPES: Record<string, { mime: string; magic: number[] }> = {
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", magic: ZIP },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", magic: ZIP },
  png: { mime: "image/png", magic: [0x89, 0x50, 0x4e, 0x47] },
  jpg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
  jpeg: { mime: "image/jpeg", magic: [0xff, 0xd8, 0xff] },
};
export const CRITERIA = ["Programme objectives & outcomes", "Curriculum", "Faculty", "Students & intake", "Laboratories", "Facilities", "CQI", "Industry linkage", "Other"];
export const extOf = (name: string) => name.split(".").pop()!.toLowerCase();

/** Returns an error message, or null when the file is acceptable. */
export function checkFile(name: string, size: number, head: Uint8Array): string | null {
  if (!name || size === 0) return "Choose a file that is not empty.";
  const t = name.includes(".") ? TYPES[extOf(name)] : undefined;
  if (!t) return "File type not allowed. Use PDF, DOCX, XLSX, PNG or JPG.";
  if (size > MAX_BYTES) return "The file is larger than 5 MB.";
  if (!t.magic.every((b, i) => head[i] === b)) return "The file content does not match its type.";
  return null;
}
export const fmtSize = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
