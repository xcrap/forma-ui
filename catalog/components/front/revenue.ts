const wave = (labels: string[], values: number[]) =>
  labels.map((label, index) => ({ label, value: values[index] }));

/** What a small shop took in, for the three periods of the large card. */
export const periods = {
  week: {
    label: 'Week',
    total: '€11,840',
    change: '+4.1% on the week before',
    data: wave(
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      [1240, 1380, 1310, 1620, 2010, 2360, 1920],
    ),
  },
  month: {
    label: 'Month',
    total: '€48,210',
    change: '+12.4% on the month before',
    data: wave(
      ['1', '4', '7', '10', '13', '16', '19', '22', '25', '28'],
      [3420, 3810, 3660, 4280, 4120, 4760, 5230, 5080, 6410, 7440],
    ),
  },
  year: {
    label: 'Year',
    total: '€512,900',
    change: '+18.7% on the year before',
    data: wave(
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      [31200, 29800, 34100, 36900, 39400, 44800, 47300, 45200, 43900, 49800, 54200, 56300],
    ),
  },
} as const;
export type Period = keyof typeof periods;
