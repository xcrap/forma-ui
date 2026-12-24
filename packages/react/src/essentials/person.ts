const personTones = ['sage', 'ochre', 'iris', 'clay', 'sea', 'rose'] as const;

export type AvatarTone = 'neutral' | 'accent' | (typeof personTones)[number];

/** The first letters of the first and the last name. */
export function initialsOf(name: string) {
  const words = name.split(/[\s\u00a0]+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const letters = [words[0], words.length > 1 ? words.at(-1) : undefined].map(
    (word) => word?.match(/[\p{L}\p{N}]\p{M}*/u)?.[0] ?? '',
  );
  return letters.join('').toLocaleUpperCase();
}

/** One of the six tones, always the same one for a name. */
export function avatarToneOf(name: string): AvatarTone {
  let sum = 0;
  for (const letter of name.trim().normalize()) sum = (sum * 31 + letter.codePointAt(0)!) >>> 0;
  return personTones[sum % personTones.length]!;
}
