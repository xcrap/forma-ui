import type { Kind } from './library';

// Put one option from each provider in the first few rows of the picker.
const choices: Record<Kind, string[]> = {
  Text: [
    'GPT-6.3 Astra',
    'Claude Opus 5.6',
    'Gemini Carbon',
    'DeepSeek V4.1 Flash',
    'GPT-6.2 Sol',
    'GPT-6.1 Terra',
    'GPT-6 Luna',
    'Claude Sonnet 5.6',
    'Claude Haiku 5.5',
    'Claude Fable 5.2',
    'Gemini Neon',
    'Gemini Helium',
    'DeepSeek V4 Pro',
  ],
  Image: [
    'GPT Image 2.6 Sunburst',
    'Nano Banana 3',
    'Midjourney V9',
    'FLUX 3.1 Image',
    'GPT Image 2.6 Flare',
  ],
  Video: ['Gemini Omni 1.2 Flash', 'Kling 4.5 Preview', 'Runway Gen-4.5', 'Veo 3.1', 'Kling 4.0'],
};

// Most API IDs differ from their display names only in punctuation.
const modelKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/[-.\s]+/g, ' ')
    .trim();
const aliases = new Map([
  ['Gemini Carbon', 'gemini-4-carbon'],
  ['Gemini Neon', 'gemini-4-neon'],
  ['DeepSeek V4.1 Flash', 'deepseek-flash'],
  ['Nano Banana 3', 'gemini-nano-banana-3'],
]);

// Only custom names should come back from history. Keep older labels available in library filters.
const knownModels = new Set(
  [
    ...Object.values(choices).flat(),
    ...aliases.values(),
    'GPT-5',
    'Claude Sonnet 4.5',
    'Gemini 2.5 Pro',
    'DeepSeek',
    'Midjourney v7',
    'GPT Image 1.5',
    'FLUX.1',
    'Nano Banana',
    'Runway Gen-4',
    'Sora 2',
    'Kling',
  ].map(modelKey),
);

export function modelSuggestions(kind: Kind, saved: string[], query: string) {
  const term = modelKey(query);
  const custom = saved.filter((name) => !knownModels.has(modelKey(name)));
  return [...choices[kind], ...custom].filter(
    (name) => modelKey(name).includes(term) || modelKey(aliases.get(name) ?? '').includes(term),
  );
}
