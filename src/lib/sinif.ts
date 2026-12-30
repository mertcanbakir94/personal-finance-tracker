/** Joins class names conditionally. */
export function sinif(...parcalar: Array<string | false | null | undefined>): string {
  return parcalar.filter(Boolean).join(" ");
}
