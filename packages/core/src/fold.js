/** Text to search in: without case and accents, so that "evora" finds "Évora". */
export const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();
