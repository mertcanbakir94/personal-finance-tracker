/** Koşullu class birleştirme — bağımlılıksız mini clsx (bundle bütçesi). */
export function sinif(...parcalar: Array<string | false | null | undefined>): string {
  return parcalar.filter(Boolean).join(" ");
}
