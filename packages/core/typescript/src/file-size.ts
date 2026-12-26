/** A file size in the reader's language: "70 bytes", "1.5 MB". */
export function fileSize(bytes: number, locale?: string) {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];
  let unit = 0;
  let value = bytes;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: units[unit],
    // The short form of a byte is "byte" in any number.
    unitDisplay: unit ? 'short' : 'long',
    maximumFractionDigits: 1,
  }).format(value);
}
