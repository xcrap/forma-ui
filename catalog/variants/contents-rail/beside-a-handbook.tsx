import { ContentsRail, Text } from 'formafui/react';

const contents = [
  {
    label: 'Your first day',
    href: '#first-day',
    items: [
      { label: 'Keys and doors', href: '#keys' },
      { label: 'Your accounts', href: '#accounts' },
    ],
  },
  {
    label: 'How a week goes',
    href: '#week',
    items: [
      { label: 'Monday, the list', href: '#monday' },
      { label: 'Thursday, the close', href: '#thursday' },
    ],
  },
  { label: 'Names and facts', href: '#names' },
  { label: 'When something is wrong', href: '#mistakes' },
];

export default function Example() {
  return (
    <div data-part="reader" role="region" aria-label="Handbook" tabIndex={0}>
      <div data-part="handbook">
        <ContentsRail layout="list" placement="start" label="In this handbook" items={contents} />
        <Text as="article" layout="article">
          <h2 id="first-day">Your first day</h2>
          <p>
            Come at nine, when the night desk has gone home and the kettle is free. Somebody will
            show you the archive, the darkroom and the one window that does not close.
          </p>
          <h3 id="keys">Keys and doors</h3>
          <p>
            The front door needs the large key, turned twice. The archive has a code, and it changes
            on the first of every month. Ask the picture desk, not the porter.
          </p>
          <h3 id="accounts">Your accounts</h3>
          <p>
            You get one name for mail, for the story list and for the picture archive. Choose a long
            sentence as your password, and never write it on the board.
          </p>
          <h2 id="week">How a week goes</h2>
          <p>
            The paper closes on Thursday at six. Everything before that is a promise, and everything
            after it is an apology.
          </p>
          <h3 id="monday">Monday, the list</h3>
          <p>
            We meet at ten and go through what we have. Bring two stories, one that is sure and one
            that you would rather write.
          </p>
          <h3 id="thursday">Thursday, the close</h3>
          <p>
            Pages go to the printer one after another. If yours is late, say so at four and not at
            five.
          </p>
          <h2 id="names">Names and facts</h2>
          <p>
            Call once more before you write a name. People forgive an opinion, and they never
            forgive a wrong letter in the name of their mother.
          </p>
          <h2 id="mistakes">When something is wrong</h2>
          <p>
            We correct it the same day, in the same place, and in plain words. Tell the desk first.
            Nobody here has lost a job over a mistake that they reported.
          </p>
        </Text>
      </div>
    </div>
  );
}
