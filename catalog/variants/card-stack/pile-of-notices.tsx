import { useState } from 'react';
import { Avatar, CardPile, CardPileItem, Icon, Item } from 'formafui/react';

const news = [
  {
    from: 'Solvane Air',
    text: 'Boarding starts at gate 14.',
    when: 'Now',
    sign: <Icon name="send" />,
  },
  {
    from: 'Ana Freitas',
    text: 'I left the keys with Rui. The blue box stands behind the kitchen door.',
    when: '12 min',
    sign: <Avatar name="Ana Freitas" aria-hidden="true" />,
    href: '/examples/html/',
  },
  {
    from: 'Tidal House',
    text: 'Your sauna is booked for Sunday.',
    when: '1 h',
    sign: <Icon name="calendar" />,
  },
  {
    from: 'Ponte Transit',
    text: 'Line 2 is back on time.',
    when: '2 h',
    sign: <Icon name="map-pin" />,
  },
];

export default function Example() {
  const [notices, setNotices] = useState(news);
  return (
    <CardPile label="Notices">
      {notices.map(({ from, text, when, sign, href }) => (
        <CardPileItem
          key={from}
          dismissLabel={`Dismiss the ${href ? 'message' : 'notice'} from ${from}`}
          onDismiss={() => setNotices((all) => all.filter((one) => one.from !== from))}
        >
          <Item leading={sign} description={text} trailing={when} href={href}>
            {from}
          </Item>
        </CardPileItem>
      ))}
    </CardPile>
  );
}
