export type Accent = 'graphite' | 'indigo' | 'forest' | 'ocean' | 'plum';
export type Appearance = 'light' | 'dark' | 'system';
export interface ThemeSettings {
  accent: Accent;
  radius: number;
  spacing: number;
  height: number;
}
export type Dimension = Exclude<keyof ThemeSettings, 'accent'>;
export const defaultTheme: Readonly<ThemeSettings>;
export const dimensions: Readonly<Record<Dimension, { label: string; min: number; max: number }>>;
export const accents: Readonly<Record<Accent, { label: string; light: string[]; dark: string[] }>>;
export function normalizeTheme(input: unknown): ThemeSettings;
export function themeCss(input: ThemeSettings): string;
export function readTheme(source?: Window): ThemeSettings;
export function saveTheme(input: ThemeSettings, source?: Window): void;
export function watchTheme(callback: (value: ThemeSettings) => void, source?: Window): () => void;
export const appearances: readonly Appearance[];
export function readAppearance(source?: Window): Appearance;
export function saveAppearance(value: Appearance, source?: Window): void;
export function watchAppearance(callback: (value: Appearance) => void, source?: Window): () => void;
export function syncTheme(
  doc?: Document,
  source?: Window,
  options?: { appearance?: boolean },
): () => void;
