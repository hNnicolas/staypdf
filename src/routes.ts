import { isLocale, type Key, type Locale } from './i18n';

export const TOOLS = ['edit', 'sign', 'compress', 'merge', 'organize', 'redact', 'protect'] as const;
export type ToolId = (typeof TOOLS)[number];

export interface Route {
  locale: Locale;
  tool: ToolId | null;
}

export function isTool(value: string): value is ToolId {
  return (TOOLS as readonly string[]).includes(value);
}

/** `/`, `/edit/`, `/fr/`, `/fr/edit/`: English at the root, other languages under their code. */
export function parsePath(pathname: string): Route {
  const parts = pathname.split('/').filter(Boolean);
  let locale: Locale = 'en';
  if (parts[0] && isLocale(parts[0])) {
    locale = parts[0];
    parts.shift();
  }
  const tool = parts[0] && isTool(parts[0]) ? parts[0] : null;
  return { locale, tool };
}

export function pathFor(locale: Locale, tool: ToolId | null): string {
  const prefix = locale === 'en' ? '/' : `/${locale}/`;
  return tool ? `${prefix}${tool}/` : prefix;
}

export function seoKeys(tool: ToolId | null): { title: Key; description: Key } {
  const id = tool ?? 'home';
  return { title: `seo.${id}.title` as Key, description: `seo.${id}.description` as Key };
}
