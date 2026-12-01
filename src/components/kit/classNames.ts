/** Joins class names, skipping empty values. Order does not affect Tailwind styling. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
