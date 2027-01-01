import {
  Activity,
  CalendarDays,
  ChartNoAxesColumn,
  CircleGauge,
  Gauge,
  Hash,
  ListTree,
  Timer,
} from 'lucide-react';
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
        html: 'dl[data-fui="stat"] > dt, [data-part="value"]',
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
        html: '[data-fui="stat-group"], data-columns',
        react: '<StatGroup label columns>',
        detail:
          'Several stats in a row. Four columns become two on a phone, and the parts line up across each row. Choose 2, 3 or 4 columns, and set --fui-stat-gap for the space between them.',
      },
      {
        html: 'a[data-part="link"]',
        react: 'href, linkAs',
        detail: 'Makes the whole stat a link to the page behind the figure.',
      },
      {
        html: 'button[data-part="link"]',
        react: 'onClick',
        detail:
          'Makes the whole stat a button, for a figure that filters the list under it. Point aria-describedby at the figure, as React does, so that the number is read after the name.',
      },
      {
        html: 'aria-current="true" on the link, aria-pressed on the button',
        react: 'selected',
        detail:
          'The figure whose rows are on screen: a pale ground, full ink and a tick. The room for the tick is always there, so nothing moves. On a button write aria-pressed="false" for the others.',
      },
      {
        html: '[data-part="target"]',
        react: 'target',
        detail: 'How far the figure is from its goal: a thin bar over the words that say it.',
      },
      {
        html: '[data-part="icon"]',
        react: 'icon, iconTone',
        detail: 'What it counts, before the label.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'Colors the figure and its trend, for the one that needs attention.',
      },
      {
        html: 'data-appearance',
        react: 'appearance',
        detail:
          'A stat stands on the page without a box. Outline gives one a sheet of its own, and framed puts one frame around a group, with lines between the stats.',
      },
    ],
  },
  {
    id: 'rolling-number',
    name: 'Rolling number',
    category: 'Data display',
    icon: Hash,
    description: 'Let the digits of a number roll to its next value, or a line to its next text.',
    api: [
      {
        html: '<data data-fui="rolling-number" value>',
        react: 'value',
        detail:
          'The number. When it changes, only the digits that differ roll: up when it grows and down when it falls. In HTML set the value from a script and the text follows, or write the text yourself. On any other element than <data> there is no value, and the text is all it takes.',
      },
      {
        html: 'data-currency, data-style, data-unit, data-notation, data-digits, data-sign',
        react: 'format',
        detail:
          'How the number is written. React takes the options of Intl.NumberFormat. In HTML name a currency such as EUR, a style such as percent, a unit by its English name such as kilogram or percent, compact as the notation, the number of decimals, and always or exceptZero for the sign.',
      },
      {
        html: 'lang, data-locale',
        react: 'locale',
        detail:
          'The language of the number. It comes from the closest lang of the page, unless you name one.',
      },
      {
        html: '<time data-fui="rolling-number" datetime>',
        react: 'children, dateTime',
        detail:
          'A text of your own, such as a time or a score, in place of a value. Write the next one into the element. Digits belong together by their place, counted from the end.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md or lg. Without a size it is as large as the text around it, as in a sentence, a button or a Stat.',
      },
      {
        html: 'data-emphasis="whole"',
        react: 'emphasis',
        detail:
          'The whole part leads, and the currency, the decimals and the unit step back. It stays one text, so it is read and copied whole.',
      },
      {
        html: 'data-tabular',
        react: 'tabular',
        detail:
          'All digits get one width, so nothing beside them moves. For a number that changes all the time, or numbers in a column.',
      },
      {
        html: 'data-direction',
        react: 'direction',
        detail:
          'Choose up or down for every change, as for time that is left. Without it the value decides.',
      },
      {
        html: 'data-motion="fade"',
        react: 'motion',
        detail:
          'Changes in place, where movement would be too much. Whoever asks the system for less motion always gets this.',
      },
      {
        html: '<span data-fui="rolling-text">',
        react: '<RollingText direction motion>',
        detail:
          'A line that rolls to its next text as a whole, such as a status or the label of a button. It stays on one line, and dots end one that is too long.',
      },
      {
        html: 'role="status" around it',
        react: 'role="status" around it',
        detail:
          'A screen reader reads the text as it is, never a digit at a time, and says nothing when it changes. Put a status around a value that somebody waits for, and not around one that changes all the time.',
      },
      {
        html: 'A key, or a number out of view',
        react: 'A key, or a number out of view',
        detail:
          'The next text is there at once after a key, when the number is not on the screen, and with forced colors. Many changes in a row are one movement, which turns round when the value does.',
      },
      {
        html: '--fui-rolling-number-duration',
        react: 'style',
        detail: 'How long a digit is on its way: 240 ms, and 360 ms in the two large sizes.',
      },
      {
        html: '--fui-rolling-text-duration',
        react: 'style',
        detail: 'How long the line is on its way, 240 ms by itself.',
      },
    ],
  },
  {
    id: 'timer',
    name: 'Timer',
    category: 'Feedback',
    icon: Timer,
    description: 'Count down the time that is left, or count up the time since the start.',
    api: [
      {
        html: 'data-duration, data-left',
        react: 'duration, left',
        detail:
          'How long it is, and what is left if some of it is over already. React takes seconds, and HTML also a time such as 10:00 or 1:30:00. When the length changes, what is over stays over, so 60 seconds more are one more minute that is left. For a fresh start, write data-left again, or give the component another key in React.',
      },
      {
        html: '<time data-part="time">',
        react: 'left',
        detail:
          'Write the time that is left into the page, so it is there before any script and without one. The ring is drawn by the script, and by React on the server. From an hour on the number is smaller: add data-long to the timer, or the script does when it starts.',
      },
      {
        html: 'data-running',
        react: 'running, defaultRunning, onRunningChange(running)',
        detail:
          'Add the attribute to start it, and take it away to wait. Started again after the end, it starts over. It counts from a point in time, so it is right after a sleep, in a hidden tab and on a slow page. A timer that is taken out of the page and comes back has gone on.',
      },
      {
        html: '<button commandfor command>',
        react: 'running, duration',
        detail:
          'A button needs no script of yours. Name the id of the timer, and one of --toggle, --start, --pause, --restart, --reset and --add. For --add the value of the button says how much, such as 60 or 1:00, and -0:30 takes some away. It also works in browsers that do not know commands yet. In React, set the props from your own buttons.',
      },
      {
        html: 'fui:timer-change',
        react: 'onRunningChange(running)',
        detail:
          'Sent when it starts, waits, ends or gets another length, and not every second. The detail has the state, which is ready, running, paused or done, and the seconds in left and duration.',
      },
      {
        html: 'fui:timer-done',
        react: 'onDone()',
        detail:
          'Sent once, when the time is up. A browser can delay it by about a second in a hidden tab, and by more on a phone that sleeps. What has to happen at an exact moment belongs on your server.',
      },
      {
        html: 'data-count="up"',
        react: 'count="up"',
        detail: 'Shows the time since the start, and the ring fills. It ends at the same moment.',
      },
      {
        html: 'data-face',
        react: 'face',
        detail: 'Choose dots or line. Without it the ring has 60 marks, as a clock does.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail:
          'Choose sm, md or lg. It never gets wider than the window, also where somebody made the text larger.',
      },
      {
        html: 'data-layout="inline"',
        react: 'layout="inline"',
        detail:
          'A small ring and the time, as large as the text around them and in its color, for a message or a button. It has no label, no note and no word for the end, so say in the message what happens then.',
      },
      {
        html: '[data-part="label"], [data-part="note"]',
        react: 'label, note',
        detail:
          'A few words above and below the time. React writes "of 10:00" below it, and nothing with null. Both make room for the last ten seconds, when the number grows and the ring fills once more. While it waits and at the end, "Paused" or the whole length is in the place of the note.',
      },
      {
        html: 'role="timer", aria-label',
        react: 'label, aria-label',
        detail:
          'A screen reader can read the time that is left at any moment, and is not told every second. It hears when the last ten seconds begin and when the time is up. Name what the timer is for, because the name is said with both.',
      },
      {
        html: 'data-paused-label, data-done-label, data-last-label',
        react: '<Words>',
        detail:
          'The words it says by itself: "Paused", "Done" and "{count} seconds left". They come in the language of the page, if you have given Forma UI its words.',
      },
      {
        html: '--fui-timer-size, --fui-timer-color, --fui-timer-weight',
        react: 'style',
        detail:
          'How wide the ring is, the color of its hand and its end, and the weight of the number. The marks have a color, a width and an opacity of their own: --fui-timer-mark-color, --fui-timer-mark-width and --fui-timer-mark-opacity.',
      },
    ],
  },
  {
    id: 'live-activity',
    name: 'Live activity',
    category: 'Feedback',
    icon: Activity,
    description:
      'Show what is going on, such as an upload or a call, in a small pill that grows into a panel.',
    api: [
      {
        html: '[data-part="activity"]',
        react: '<LiveActivityItem>',
        detail:
          'One for each thing that is going on. It is a popover that holds its own button, so give it an id, the popover attribute and a button with popovertarget. Then it opens without any script. In React, render one while it goes on.',
      },
      {
        html: 'hidden',
        react: 'hidden',
        detail:
          'Shows and hides an activity, and that is all a page has to do. The newest one speaks, and the one before it stands beside it as a circle. Press the circle to hear more of that one. When one ends and another begins in the same moment, it is one pill that changes. Taking an activity out of the page works as well.',
      },
      {
        html: 'data-rest',
        react: 'rest',
        detail:
          'What shows while nothing else is going on, such as "Saved". Without one there is nothing to see then.',
      },
      {
        html: '[data-part="pill"]',
        react: 'leading, label, value',
        detail:
          'The small form, in three parts that can each be left out. Leading is a Progress ring, an Avatar, an Icon or a Timer, and the circle shows nothing else. The label says what is going on in two or three words. The value is a figure that changes. Hide the first and the last one from screen readers with aria-hidden, as React does.',
      },
      {
        html: '[data-part="panel"]',
        react: 'heading, note, actions, children',
        detail:
          'The large form. It has the same three parts, which travel there from the pill, a note and a few buttons. A Timer in the place of the three works too. An activity without a panel is a line to read: write a span for its pill, and leave out the popover.',
      },
      {
        html: 'data-placement',
        react: 'placement',
        detail:
          'Choose top or bottom, and it floats over the page and stays in sight while that scrolls. Put it first in the body or in its column for top, and last for bottom. Without it, it stands where you put it, such as in a header. Its container needs a width.',
      },
      {
        html: '--fui-live-activity-offset',
        react: 'style',
        detail:
          'How far it stays from that edge, 0.75rem by itself. The safe area of a phone counts as well. Above a Navbar at the bottom, give it the height of that bar and a little more. Where people type on a phone, the top is better, because the keyboard covers the bottom. Messages of a Toast come at the bottom end of the window, so leave them another edge.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'On an activity. It colors the icon that leads it. With success and nothing in the leading part, a tick is drawn there.',
      },
      {
        html: 'fui:before-open-change, fui:open-change',
        react: 'open, defaultOpen, onOpenChange(open, { reason })',
        detail:
          'Sent by the whole component when a panel is about to open or close, and when it has. The detail has the activity in target and why in reason. A panel stays open while another activity begins, and that one speaks afterwards. When the open one ends, the one that follows it in the same moment takes over its panel.',
      },
      {
        html: 'aria-label',
        react: 'label',
        detail:
          'Name the region, such as "Going on". A screen reader hears the label of an activity when it begins and when the label changes, and that it has ended. It never hears the figures, but finds them in the panel.',
      },
      {
        html: 'data-ended-label',
        react: '<Words>',
        detail: 'What is said when an activity has ended: "{name}: ended".',
      },
      {
        html: '--fui-live-activity-width, --fui-live-activity-height',
        react: 'style',
        detail:
          'How wide the panel is and how high the pill, 20rem and 2.25rem by themselves. The panel never gets wider than the window. On one activity the width is only for that one. There are also --fui-live-activity-bg, --fui-live-activity-radius and --fui-live-activity-shadow. With data-theme="invert" it is dark on a light page, and light on a dark one.',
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
          'A meter measures something that can rise and fall. For a task that is running toward its end, use Progress.',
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
        html: 'data-variant="ring", --fui-meter-fill',
        react: 'variant="ring"',
        detail:
          'Draw the amount around its value. In HTML, set the share from 0 to 100, and data-level to warning or danger. When a script changes the meter inside, enhancement updates both. Five characters fit in the ring, or four in a small one. Put a longer text beside it in [data-part="amount"], as React does.',
      },
      {
        html: 'data-variant="upright", --fui-meter-fill',
        react: 'variant="upright"',
        detail:
          'A gauge as small as an icon, for a list of things that are more or less urgent, full or strong. Its label and value are read out and not shown, so put words beside it.',
      },
      {
        html: 'data-size, [data-part="help"]',
        react: 'size, help',
        detail: 'Choose sm, md or lg. Help text describes the meter to assistive technology.',
      },
      {
        html: '[data-part="target"], --fui-meter-target',
        react: 'target',
        detail:
          'A line on the bar where the amount should be, as a share from 0 to 100 in HTML. Say in the help text what it stands for.',
      },
    ],
  },
  {
    id: 'dial',
    name: 'Dial',
    category: 'Data display',
    icon: CircleGauge,
    description: 'Read a value that keeps changing on a round gauge, such as a speed.',
    api: [
      {
        html: '<meter min max value>',
        react: 'min, max, value',
        detail:
          'Set the value of the native meter and all of the dial follows. The needle goes there, and the number in the middle counts along. For an amount that rarely changes, use Meter.',
      },
      {
        html: 'low, high, optimum',
        react: 'low, high, optimum',
        detail:
          'Native thresholds pick the color, as in Meter. Set optimum to the lowest value where little is good, such as the load of a server. Say in the help text what is wrong, because color alone does not.',
      },
      {
        html: 'label[for], [data-part="sr-label"]',
        react: 'label, hideLabel',
        detail:
          'Every dial has a name, under the number. Where the page shows it already, hide the label and it is still read out.',
      },
      {
        html: '[data-part="value"] > b',
        react: 'unit',
        detail:
          'The number, and its unit after it. The number is as large as the longest one of the range lets it be, and keeps that size.',
      },
      {
        html: 'data-digits, data-notation, data-format, lang, data-locale',
        react: 'format, locale',
        detail:
          'How the numbers are written: with a fixed count of decimals, short as in 1.2K, or with other options of Intl.NumberFormat. Give values with decimals a fixed count, so the number is as large with every one of them. The language is that of the page, unless you name one.',
      },
      {
        html: 'data-scale',
        react: 'scale',
        detail:
          'Into how many parts the ring is divided, such as 4. Each end of a part has its number, which lights up when the needle is near. Long numbers get small there, so write them short with data-notation. For the medium and the large size.',
      },
      {
        html: 'data-sweep',
        react: 'sweep',
        detail: 'Three quarters of a circle by itself. Choose full or half for another share.',
      },
      {
        html: 'data-face',
        react: 'face',
        detail:
          'Ticks by itself. Choose fine for more and thinner ones, or line for one line that opens where the needle is.',
      },
      {
        html: 'data-size, --fui-dial-size',
        react: 'size, style',
        detail:
          'Choose sm, md or lg: 96, 160 and 240 pixels wide. The variable sets a width of your own.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail:
          'Choose success, warning, danger or info for a range without thresholds. It wins over them.',
      },
      {
        html: '[data-part="help"]',
        react: 'help',
        detail:
          'A line under the label that describes the meter to assistive technology. Give it role="status" when a change in it must be heard.',
      },
      {
        html: 'aria-valuetext',
        react: 'valueText',
        detail:
          'What a screen reader says: the number and its unit, written with every change. It always hears the new value, never the numbers on the way, and only when somebody asks for it.',
      },
      {
        html: 'A key, or a dial out of view',
        react: 'A key, or a dial out of view',
        detail:
          'The new value is there at once after a key and when the dial is not on the screen. With reduced motion nothing travels, and the ring fades in. Nothing runs while the value stays.',
      },
      {
        html: 'Without JavaScript',
        react: 'Without JavaScript',
        detail:
          'The number, its unit and the label are there, with a plain bar in place of the ring. The dial of React has its ring from the server.',
      },
      {
        html: '--fui-dial-duration',
        react: 'style',
        detail:
          'How long the needle takes to its value, 320 ms by itself. It then goes a little past it and comes to rest.',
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
        html: 'data-size, --fui-heatmap-color, --fui-heatmap-cell',
        react: 'size, style',
        detail:
          'Choose sm, md or lg. One color makes the whole ramp in both themes. Set --fui-heatmap-surface when the heatmap does not sit on a card.',
      },
      {
        html: 'data-tone',
        react: 'tone',
        detail: 'Choose success, warning, danger, info or accent for the color of the steps.',
      },
      {
        html: 'data-selectable, fui:day-select',
        react: 'onDaySelect(day), selected',
        detail:
          'Makes the days buttons. The event carries the date as YYYY-MM-DD and the value. Prevent it to keep the choice in your own code.',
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
        html: '--fui-term-width, --fui-description-width',
        react: 'style',
        detail:
          'Terms take 8rem in every list, so lists line up. Set another length for longer or shorter terms, or the least width of a column in a grid.',
      },
      {
        html: 'data-size',
        react: 'size',
        detail: 'Choose sm, md (default) or lg.',
      },
      {
        html: 'data-align="end", [data-part="total"]',
        react: 'align="end", <DescriptionItem total>',
        detail: 'Amounts under each other at the end, as on a receipt, with the sum under a line.',
      },
      {
        html: 'data-columns="2 | 3 | 4"',
        react: 'columns',
        detail: 'The most columns of a grid. A narrow list has fewer.',
      },
    ],
  },
] as const satisfies readonly ComponentDoc[];
