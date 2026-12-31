export const languages = { id: "Indonesia", en: "English" } as const;
export type Locale = keyof typeof languages;
export const fallback: Locale = "id";
export function resolveLocale(
  choice: string | null,
  preferences: readonly string[],
): Locale {
  if (choice === "id" || choice === "en") return choice;
  for (const tag of preferences) {
    const code = tag.toLowerCase().split(/[-_]/)[0];
    if (code === "id" || code === "en") return code;
  }
  return fallback;
}
