export const SLIP: number;
export function offerSteps(
  event: MouseEvent,
  handle: HTMLElement,
  options: {
    root: Element;
    vertical?: boolean;
    step: (way: 1 | -1) => void;
    signal: AbortSignal;
  },
): void;
