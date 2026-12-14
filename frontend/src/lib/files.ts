export const MAX_RESUME_MB = 5;
export const MAX_RESUME_BYTES = MAX_RESUME_MB * 1024 * 1024;
export const RESUME_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"] as const;

export function validateResumeFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (!RESUME_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    return "Upload a PDF, DOCX, TXT or MD file.";
  }
  if (file.size === 0) return "The selected file is empty.";
  if (file.size > MAX_RESUME_BYTES) {
    return `File is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${MAX_RESUME_MB} MB.`;
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Give the browser a moment to start reading the blob before releasing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
