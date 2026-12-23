import { CalendarDays, ChartNoAxesColumn, Gauge, ListTree } from 'lucide-react';
import type { ComponentDoc } from './types';

export const insights = [
  {
    id: 'stat',
    name: 'Stat',
    category: 'Data display',
    icon: ChartNoAxesColumn,
    description: 'Show a key figure, how it changed and where it is heading.',
    api: [
      {
        html: 'dl[data-ui="stat"] > dt, [data-part="value"]',
        react: 'label, value, unit',
        detail:
          'The label is a term and the figure is its detail, so they are read together. Write the figure as people should read it. A unit is set smaller beside it.',
      },
      {
        html: '[data-part="change"], data-direction',
        react: 'change.value, change.direction',
        detail:
          'Choose up, down or flat for the arrow, and write the sign in the value. The arrow has a spoken name, which directionLabel translates.',
      },
      {
        html: 'data-tone on the change',
        react: 'change.tone',
        detail:
          'Choose success, warning, danger or info. Nothing is assumed from the direction, because up is not always good.',
      },
      {
        html: '[data-part="period"], [data-part="help"]',
        react: 'change.period, help',
        detail: 'Name what the figure is compared with, and add a note where it needs one.',
      },
      {
        html: '[data-part="trend"] > svg',
        react: 'trend, trendVariant',
        detail:
          'The points are your own numbers. For a line, polyline points are “period,value” from period 0, and the viewBox is “0 lowest last-period range”: twelve periods end at 11. For bars, write one rect per period, 0.75 wide and as high as its value, in a viewBox of “0 0 11.75 highest”. React writes the same SVG from a list.',
      },
      {
        html: 'role="img" and aria-label on the svg',
        react: 'trendLabel',
        detail:
          'Say in words what the trend shows. React falls back to its ends, lowest and highest.',
      },
      {
        html: 'data-size, data-layout="split"',
        react: 'size, layout',
        detail:
          'Choose sm, md or lg. Split places the trend beside the figure instead of below it.',
      },
      {
        html: '[data-ui="stat-group"], data-columns',
        react: '<StatGroup label columns>',
        detail:
          'Several stats on one surface. Four columns become two and then one by the width of the group, and the parts line up across each row. Choose 2, 3 or 4 columns. A last row with fewer stats leaves its end open.',
      },
    ],
  },
  {
    id: 'meter',
    name: 'Meter',
    category: 'Data display',
    icon: Gauge,
    description: 'Show an amount within a known range, such as space used.',
    api: [
      {
        html: '<meter min max value>',
        react: 'min, max, value',
        detail:
          'A meter measures something that can rise and fall. For a task that is running towards its end, use Progress.',
      },
      {
        html: 'low, high, optimum',
        react: 'low, high, optimum',
        detail:
          'Native thresholds pick the tone. Optimum says where a good value lies: set it to the lowest value for space used, or the highest for stock left.',
      },
      {
        html: 'label[for], [data-part="value"], aria-valuetext',
        react: 'label, valueText',
        detail:
          'Name the amount and write it out, because color alone does not say what is wrong. React writes a percentage by default, which can pass 100 while the bar stays full.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'Choose success, warning, danger or info for a range without thresholds. It wins over them.',
      },
      {
        html: 'data-variant="segmented"',
        react: 'parts',
        detail:
          'Show what the amount is made of. Each part has a label, a value and its text. Give up to four parts a data-series from 0 to 3, and group the rest without one. Parts replace the tone, the thresholds and the ring.',
      },
      {
        html: 'data-variant="ring", --ui-meter-fill',
        react: 'variant="ring"',
        detail:
          'Draw the amount around its value. In HTML, set the share from 0 to 100, and data-level to warning or danger. When a script changes the meter inside, enhancement updates both. Five characters fit in the ring, or four in a small one. Put a longer text beside it in [data-part="amount"], as React does.',
      },
      {
        html: 'data-size, [data-part="help"]',
        react: 'size, help',
        detail: 'Choose sm, md or lg. Help text describes the meter to assistive technology.',
      },
    ],
  },
  {
    id: 'heatmap',
    name: 'Heatmap',
    category: 'Data display',
    icon: CalendarDays,
    description: 'Show a quarter or a year of daily activity at a glance.',
    api: [
      {
        html: '<table> with a <td data-level> per day',
        react: 'start, values',
        detail:
          'Weekdays are rows and weeks are columns. In React, give the first day as YYYY-MM-DD and one number per day. A null, or an empty cell, leaves the day blank. An empty list shows an outlined quarter, so say in the summary what will appear.',
      },
      {
        html: 'data-level="0" to "4"',
        react: 'levels',
        detail:
          'Set the smallest value of each colored step. React uses quarters of the highest value by default.',
      },
      {
        html: 'data-measure',
        react: 'measure',
        detail:
          'Name what is counted. It stands beside the number on hover and focus, and is read out with it.',
      },
      {
        html: '<time datetime> in each week heading, data-locale',
        react: 'locale, weekStartsOn',
        detail:
          'The first day of the week, from which every date is counted without a time zone. Set the locale for every date, or in HTML leave it out to follow the lang of the page. Weeks start on monday or sunday.',
      },
      {
        html: 'Tab, arrow keys, Home and End',
        react: 'Tab, arrow keys, Home and End',
        detail:
          'The days are one tab stop that starts at the latest. Control with Home or End goes to the first or last day.',
      },
      {
        html: 'figcaption, [data-part="footer"]',
        react: 'title, summary, legend',
        detail: 'Name the heatmap, sum it up in a line and set the two words around the scale.',
      },
      {
        html: 'data-size, --ui-heatmap-color, --ui-heatmap-cell',
        react: 'size, style',
        detail:
          'Choose sm, md or lg. One color makes the whole ramp in both themes. Set --ui-heatmap-surface when the heatmap does not sit on a card.',
      },
    ],
  },
  {
    id: 'description-list',
    name: 'Description list',
    category: 'Data display',
    icon: ListTree,
    description: 'Pair each term with its detail for the facts of a record.',
    api: [
      {
        html: 'dl > div > dt + dd',
        react: '<DescriptionItem term>',
        detail: 'Each row holds a term and its detail: text, a badge, a link or code.',
      },
      {
        html: 'data-layout',
        react: 'layout',
        detail:
          'Choose inline (default) for terms beside their details, stacked, or grid for columns. Inline stacks by itself in a narrow container.',
      },
      {
        html: 'data-dividers',
        react: 'dividers',
        detail: 'Separate the rows with a hairline.',
      },
      {
        html: 'dd[data-part="action"]',
        react: 'action',
        detail:
          'Place a small button or link at the end of a row. Name the row in its aria-label when several say the same.',
      },
      {
        html: '--ui-term-width, --ui-description-width',
        react: 'style',
        detail:
          'Terms take 8rem in every list, so lists line up. Set another length for longer or shorter terms, or the least width of a column in a grid.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
