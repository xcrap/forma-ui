/** Something that grows, such as a mark of a scale or the line of a heading. */
export interface Reed {
  node: ElementCSSInlineStyle;
  grow?: number;
}

/**
 * What stands around a pointer grows, like reeds around a hand: `much` at the place itself, and
 * nothing from `reach` places on. Only those that change are touched. Without a place all rest.
 */
export function sway(reeds: readonly Reed[], at = 0, much = 0, reach = 1) {
  for (const [i, reed] of reeds.entries()) {
    const away = Math.min(1, Math.abs(i - at) / reach);
    const grow = Math.round(much * (1 - away * away) ** 2 * 100) / 100;
    if (grow !== (reed.grow ?? 0))
      reed.node.style.setProperty('--_grow', String((reed.grow = grow)));
  }
}
