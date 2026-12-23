import { type ReactNode, useEffect, useState } from "react";
import en from "./en.json";
import fr from "./fr.json";
import { I18nContext, type Locale } from "./useTranslation";

export type { I18nContextValue, Locale } from "./useTranslation";
export { useTranslation } from "./useTranslation";

type NestedValue = string | NestedValue[] | { [key: string]: NestedValue };

const translations: Record<Locale, NestedValue> = { en, fr };
const DEFAULT_LOCALE: Locale = "en";

/** Dotted key lookup ("footer.legal.title") → string | undefined. */
function lookup(obj: NestedValue, path: string): string | undefined {
  let current: NestedValue | undefined = obj;
  for (const part of path.split(".")) {
    if (current == null || typeof current !== "object") return undefined;
    current = Array.isArray(current)
      ? current[Number(part)]
      : (current as Record<string, NestedValue>)[part];
  }
  return typeof current === "string" ? current : undefined;
}

/** First fr/en entry of navigator.languages wins; otherwise default "en". */
function detect(): Locale {
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const lang of langs) {
    const code = (lang ?? "").toLowerCase().split(/[-_]/)[0];
    if (code === "fr" || code === "en") return code;
  }
  return DEFAULT_LOCALE;
}

/** Exact locale version first, then en — never fr on an en page. */
export function pickLocalized<T extends { locale: string }>(
  items: readonly T[],
  locale: Locale,
): T | undefined {
  return items.find((i) => i.locale === locale) ?? items.find((i) => i.locale === "en");
}

/** Dedup by slug: exact locale wins; fr pages fall back to en, en pages never see fr. */
export function localize<T extends { slug: string; locale: string }>(
  items: readonly T[],
  locale: Locale,
): T[] {
  const bySlug = new Map<string, T>();
  for (const item of items) {
    if (item.locale === locale) bySlug.set(item.slug, item);
    else if (locale === "fr" && item.locale === "en" && !bySlug.has(item.slug))
      bySlug.set(item.slug, item);
  }
  return [...bySlug.values()];
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    const detected = detect();
    // Diagnostic log: shows which locale was chosen and from which browser languages.
    console.log("[i18n] detected:", detected, "| languages:", navigator.languages);
    setLocale(detected);
  }, []);

  const t = (key: string): string =>
    lookup(translations[locale], key) ??
    // Fallback is always English — an en page never shows fr.
    (locale === "en" ? undefined : lookup(translations.en, key)) ??
    key;

  return <I18nContext.Provider value={{ locale, t }}>{children}</I18nContext.Provider>;
}
