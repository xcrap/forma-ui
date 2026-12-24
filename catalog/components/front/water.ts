/** The height of the water at a harbor, every two hours of a day with two tides. */
export const water = Array.from({ length: 13 }, (_, index) => {
  const hour = index * 2;
  const height = 0.98 + 0.47 * Math.cos((2 * Math.PI * (hour - 3.87)) / 12.42);
  return { label: String(hour).padStart(2, '0') + ':00', value: Math.round(height * 100) / 100 };
});
