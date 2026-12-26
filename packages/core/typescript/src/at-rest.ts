/**
 * Whether a move of the pointer goes nowhere. Safari sends one when a list scrolls under a pointer at
 * rest. An iPad may not tell how far a move went, and that is no rest.
 */
export const atRest = ({ movementX, movementY }: MouseEvent) => movementX === 0 && movementY === 0;
