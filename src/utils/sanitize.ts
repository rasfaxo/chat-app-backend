export function sanitizeString(input: string): string {
  return input.replace(/[\x00-\x09\x0B-\x1F\x7F]/g, "").trim();
}
