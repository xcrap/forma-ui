import { ContentsRail, Text } from 'formafui/react';

const contents = [
  { label: 'How to read a tide table', href: '#tide-table' },
  {
    label: 'Why the sea moves',
    href: '#sea',
    items: [{ label: 'Springs and neaps', href: '#springs' }],
  },
  {
    label: 'The four numbers',
    href: '#numbers',
    items: [{ label: 'Where zero is', href: '#zero' }],
  },
  {
    label: 'Between high and low',
    href: '#between',
    items: [{ label: 'The rule of twelfths', href: '#twelfths' }],
  },
  {
    label: 'What the table leaves out',
    href: '#left-out',
    items: [{ label: 'Wind and pressure', href: '#weather' }],
  },
  { label: 'Planning a walk', href: '#walk' },
  { label: 'When you are unsure', href: '#unsure' },
];

export default function Example() {
  return (
    <div data-part="reader" role="region" aria-labelledby="tide-table" tabIndex={0}>
      <ContentsRail label="In this article" items={contents} />
      <Text as="article" layout="article">
        <h1 id="tide-table">How to read a tide table</h1>
        <p>
          It is a small page of numbers, pinned up in every harbor. Learn to read it and you know
          when to go down to the beach and, more important, when to leave.
        </p>
        <h2 id="sea">Why the sea moves</h2>
        <p>
          The moon pulls at the water, and the water follows. Most coasts meet two high waters and
          two low ones in a little more than a day. So each day, everything comes about fifty
          minutes later.
        </p>
        <h3 id="springs">Springs and neaps</h3>
        <p>
          The sun pulls too, with a little less than half the strength. At new moon and at full moon
          both pull along one line, and the sea goes far in both directions. These are spring tides.
        </p>
        <p>
          A week later, at half moon, sun and moon pull across each other. Those are neaps, and the
          sea hardly seems to try.
        </p>
        <h2 id="numbers">The four numbers</h2>
        <p>
          Each day has four lines, and each line is a time and a height. This is a Tuesday in May.
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">Tide</th>
              <th scope="col">Time</th>
              <th scope="col">Height</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Low</th>
              <td>04:12</td>
              <td>0.6 m</td>
            </tr>
            <tr>
              <th scope="row">High</th>
              <td>10:24</td>
              <td>3.4 m</td>
            </tr>
            <tr>
              <th scope="row">Low</th>
              <td>16:36</td>
              <td>0.7 m</td>
            </tr>
            <tr>
              <th scope="row">High</th>
              <td>22:48</td>
              <td>3.3 m</td>
            </tr>
          </tbody>
        </table>
        <h3 id="zero">Where zero is</h3>
        <p>
          Heights are not counted from the sand. They are counted from a line drawn so low that the
          sea almost never falls below it. A low of 0.1 is a day to go and see what the sea usually
          hides.
        </p>
        <h2 id="between">Between high and low</h2>
        <p>
          The table gives you the two ends and leaves out the middle. The sea does not move at an
          even pace. It starts slowly, runs, and slows down again.
        </p>
        <h3 id="twelfths">The rule of twelfths</h3>
        <p>
          Sailors share the range out over six hours. In the first hour the water rises by one
          twelfth of it, then by two, by three and by three again, by two, and by one.
        </p>
        <h2 id="left-out">What the table leaves out</h2>
        <p>
          The table is worked out years ahead, from the moon and the sun alone. It knows nothing
          about the weather of this week.
        </p>
        <h3 id="weather">Wind and pressure</h3>
        <p>
          When the air pressure falls, the sea stands higher. A strong wind toward the land piles up
          more water on top. After two days of storm the sea can be half a meter above its number.
        </p>
        <h2 id="walk">Planning a walk</h2>
        <p>
          Start two hours before low water, follow the sea out, and turn around when it does. Look
          up two things the evening before:
        </p>
        <ul>
          <li>the height of the next high water, not only of the low one</li>
          <li>a way up from the beach that you have seen yourself</li>
        </ul>
        <h2 id="unsure">When you are unsure</h2>
        <p>
          Ask somebody who fishes there. They have read the same page every morning for forty years,
          and they know the one place where it is wrong.
        </p>
      </Text>
    </div>
  );
}
