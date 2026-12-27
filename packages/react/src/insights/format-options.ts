/** The same attributes as in HTML. What has no name there goes along as it is. */
export function formatOptions(format: Intl.NumberFormatOptions = {}) {
  const { style, currency, unit, notation, signDisplay, ...others } = format;
  const { minimumFractionDigits: least, maximumFractionDigits: most, ...more } = others;
  const hasDigits = least !== undefined && least === most;
  const rest = hasDigits ? more : others;
  const isCurrency = style === 'currency';
  const isUnit = style === 'unit';
  return {
    style: isCurrency || isUnit ? undefined : style,
    currency: isCurrency ? currency : undefined,
    unit: isUnit ? unit : undefined,
    notation,
    sign: signDisplay,
    digits: hasDigits ? String(least) : undefined,
    format: Object.keys(rest).length ? JSON.stringify(rest) : undefined,
  };
}
