export type Look = 'graphite' | 'mist' | 'linen' | 'dusk';
export type Accent = 'graphite' | 'indigo' | 'forest' | 'ocean' | 'plum';
/** A name from `accents`, any color as #rrggbb, or 'look' for the look's own accent. */
export type AccentValue = Accent | 'look' | `#${string}`;
export type Appearance = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'default' | 'comfortable';
export interface ThemeSettings {
  look: Look;
  accent: AccentValue;
  density: Density;
  /** Corner radius of a control in px. */
  radius: number;
  /** One step of spacing in px. */
  spacing: number;
  /** Height of a control in px. */
  height: number;
  /** Frame of a control or a card in px. */
  line: number;
  /** Size of the text in a control in px. Every other size keeps its distance to it. */
  type: number;
  /** Duration of a transition in ms. */
  motion: number;
}
export type Dimension = Exclude<keyof ThemeSettings, 'look' | 'accent' | 'density'>;
/** An accent, the text on it, its soft fill and the focus color. */
export type AccentPartners = [accent: string, onAccent: string, soft: string, focus: string];
export interface LookInfo extends Readonly<Record<Dimension, number>> {
  label: string;
  /** What is different about it, in one sentence. */
  detail: string;
  light: readonly string[];
  dark: readonly string[];
  /** The surface that is hardest to read on, in light and in dark. */
  paper: readonly string[];
}
export interface ContrastRow {
  side: 'light' | 'dark';
  label: string;
  color: string;
  on: string;
  ratio: number;
  needs: number;
  passes: boolean;
}
export const looks: Readonly<Record<Look, LookInfo>>;
export const densities: readonly Density[];
export const defaultTheme: Readonly<ThemeSettings>;
export const dimensions: Readonly<
  Record<Dimension, { label: string; min: number; max: number; step: number; unit: 'px' | 'ms' }>
>;
export const accents: Readonly<Record<Accent, { label: string; light: string[]; dark: string[] }>>;
/** The WCAG contrast of two colors written as #rrggbb, from 1 to 21. */
export function contrast(a: string, b: string): number;
/**
 * An accent with its partners for one look. `adjusted` is true for a side where the color had to
 * get lighter or darker than the one asked for, so that text on it and next to it can be read.
 */
export function accentColors(
  accent: AccentValue,
  look?: Look,
): {
  light: AccentPartners;
  dark: AccentPartners;
  adjusted: { light: boolean; dark: boolean };
};
/** The measured contrast of everything the accent touches. */
export function contrastReport(input: Partial<ThemeSettings>): ContrastRow[];
/** Complete, valid settings from anything. What is missing or wrong comes from the look. */
export function normalizeTheme(input: unknown): ThemeSettings;
/** A theme as a short word for a link, such as `mist-ocean-compact-r6`. */
export function encodeTheme(input: Partial<ThemeSettings>): string;
/** Settings from such a word, or null when it is not one. Safe with untrusted input. */
export function decodeTheme(text: unknown): ThemeSettings | null;
/** For a section, pass its `selector` and give the section data-look. */
export function themeCss(input: Partial<ThemeSettings>, options?: { selector?: string }): string;
/** A look file of your own. `source` is the text of the file it starts from, empty for graphite. */
export function lookCss(
  input: Partial<ThemeSettings>,
  options?: { name?: string; source?: string },
): string;
/** Where the file of a look is. */
export function lookUrl(look: Look): string;
/** Load the file of a look, once. Resolves when it can be shown, or cannot be found. */
export function loadLook(look: Look, doc?: Document): Promise<void>;
export function readTheme(source?: Window): ThemeSettings;
/** `saveTheme({ look: 'mist' })` is enough: the rest comes from the look. */
export function saveTheme(input: Partial<ThemeSettings>, source?: Window): void;
export function watchTheme(callback: (value: ThemeSettings) => void, source?: Window): () => void;
export const appearances: readonly Appearance[];
/**
 * The saved choice. When nothing is saved it is what the page starts with, the `data-theme-start`
 * of the html element, or light.
 */
export function readAppearance(source?: Window): Appearance;
/** Save the choice and tell every open page. `syncTheme()` shows it. */
export function saveAppearance(value: Appearance, source?: Window): void;
export function watchAppearance(callback: (value: Appearance) => void, source?: Window): () => void;
/** Whether the page is dark now. In the mode `system` that is up to the device. */
export function isDark(source?: Window): boolean;
/** Tells when the page turns dark or light, whether by a choice, in another tab or by the device. */
export function watchDark(callback: (dark: boolean) => void, source?: Window): () => void;
/**
 * Shows the saved settings and the saved mode, and follows them. A `data-theme` that the page is
 * written with stays, unless `data-theme-start` is there too, which the script in the head sets.
 */
export function syncTheme(
  doc?: Document,
  source?: Window,
  options?: { appearance?: boolean },
): () => void;
