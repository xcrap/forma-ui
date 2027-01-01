import { CardStack, CardStackItem, Icon } from 'formafui/react';

const art = '/examples/html/art/';
// A photograph is cut to where its color carries the words.
const close = { scale: 1.5, transformOrigin: '60% 30%' };

export default function Example() {
  return (
    <CardStack label="Wallet">
      <CardStackItem
        value="transit"
        title="Ponte Transit"
        detail="Travel card"
        image={art + 'night.webp'}
        ink="light"
        figure={
          <>
            23 <small>days left</small>
          </>
        }
        facts={[
          { label: 'Card', value: '3081 5526' },
          { label: 'Until', value: '6 April' },
        ]}
        parts={{ image: { style: { scale: 1.25, transformOrigin: '0 50%' } } }}
      />
      <CardStackItem
        value="gift"
        title="Lento Books"
        detail="Gift card"
        image={art + 'dawn.webp'}
        ink="dark"
        figure="€40"
        facts={[
          { label: 'Code', value: '7Q42 08KM' },
          { label: 'Expires', value: 'Never' },
        ]}
        parts={{ image: { style: { objectPosition: '50% 20%' } } }}
      />
      <CardStackItem
        value="member"
        title="Tidal House"
        detail="Membership"
        image={art + 'violet.webp'}
        ink="dark"
        figure="0418 2207"
        facts={[
          { label: 'Member', value: 'Marta Rocha' },
          { label: 'Until', value: 'June' },
        ]}
        parts={{ image: { style: { ...close, objectPosition: '50% 0', scale: 1.75 } } }}
      />
      <CardStackItem
        value="flight"
        title="Solvane Air"
        detail="Boarding pass"
        image={art + 'sunset.webp'}
        ink="dark"
        figure={
          <>
            LIS <Icon name="arrow-right" size="lg" label="to" /> KEF
          </>
        }
        facts={[
          { label: 'Gate', value: '14' },
          { label: 'Seat', value: '4A' },
          { label: 'Boards', value: '18:25' },
        ]}
        parts={{ image: { style: { ...close, objectPosition: '50% 20%' } } }}
      >
        <img src={art + 'boarding-code.svg'} alt="Boarding code" width={70} height={70} />
      </CardStackItem>
    </CardStack>
  );
}
