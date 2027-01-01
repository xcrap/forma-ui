import { exampleWidth } from './example-styles';
import type { Language } from './components/language';

export const languageNames: Record<Language, string> = {
  html: 'HTML',
  tailwind: 'Tailwind',
  react: 'React',
};

// These are the same measures as the preview. Keep whole class names here so Tailwind can scan them.
const measures: Record<string, string> = {
  '17.5rem': 'max-w-[17.5rem]',
  '20rem': 'max-w-[20rem]',
  '21rem': 'max-w-[21rem]',
  '22rem': 'max-w-[22rem]',
  '23rem': 'max-w-[23rem]',
  '24.5rem': 'max-w-[24.5rem]',
  '25rem': 'max-w-[25rem]',
  '27rem': 'max-w-[27rem]',
  '30rem': 'max-w-[30rem]',
  'var(--fui-composer-width, 31rem)': 'max-w-[var(--fui-composer-width,31rem)]',
  '34rem': 'max-w-[34rem]',
  '36rem': 'max-w-[36rem]',
  '40rem': 'max-w-[40rem]',
  '44rem': 'max-w-[44rem]',
  '45rem': 'max-w-[45rem]',
  '56rem': 'max-w-[56rem]',
  '58rem': 'max-w-[58rem]',
};

/** The component keeps its public markup. The app supplies its column and type. */
export function tailwindFrame(html: string) {
  return tailwindFrameFor(exampleWidth(html));
}

export function tailwindFrameFor({ width, max }: { width: string; max: string }) {
  const measure = (width === 'fit-content' ? max : width).match(/^min\(100%, (.*)\)$/)?.[1];
  const limit = (measure && measures[measure]) || 'max-w-full';
  const size = width === 'fit-content' ? 'w-fit' : 'w-full';
  return `mx-auto min-w-0 ${size} ${limit} font-fui text-fui-base text-fui-text leading-[1.5]`;
}

// Scripts on a standalone page load the public files. A bundled app imports the package.
export function packageImports(source: string) {
  return source
    .replaceAll(
      'Use the address that your page loads Forma from.',
      'Bundle this script with formafui installed.',
    )
    .replaceAll("from '/forma/src/index.js'", "from 'formafui'")
    .replaceAll("from '/forma/src/pour.js'", "from 'formafui/pour'")
    .replaceAll("from '/forma/src/theme.js'", "from 'formafui/theme'")
    .replaceAll("from '/forma/src/undo.js'", "from 'formafui/undo'");
}

export function tailwindCode(html: string, classes: string) {
  // Indenting a multiline text field would change its value.
  const content = packageImports(html.trim()).replace(
    /<(textarea|pre)\b[^>]*>[^]*?<\/\1>|^(?=.)/gm,
    (part) => part || '  ',
  );
  return `<div class="${classes}">\n${content}\n</div>\n`;
}
