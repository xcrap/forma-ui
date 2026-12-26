export function sortTiles(
  list: HTMLElement,
  options: {
    root: Element;
    signal: AbortSignal;
    onSort: (tile: HTMLElement, byKeys: boolean, from: number) => boolean | void;
    keeps?: string;
  },
): void;
