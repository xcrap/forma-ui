import { CardStack, CardStackItem } from 'formafui/react';

const cards = [
  { value: 'lento-books', title: 'Lento Books', detail: 'Gift card', figure: '€40' },
  { value: 'cafe-lince', title: 'Café Lince', detail: '10 stamps', figure: '7 of 10' },
  { value: 'city-library', title: 'City library', detail: 'Reader', figure: '2207 418' },
  { value: 'tidal-house', title: 'Tidal House', detail: 'Membership', figure: '0418 2207' },
  { value: 'bakery-pao', title: 'Bakery Pão', detail: 'Points', figure: '312' },
  { value: 'cinema-ideal', title: 'Cinema Ideal', detail: 'Ten visits', figure: '4 left' },
  { value: 'museum-pass', title: 'Museum pass', detail: '2027', figure: 'No. 1186' },
  { value: 'swim-hall', title: 'Swim hall', detail: 'Season', figure: 'Lane 1 to 4' },
  { value: 'bike-share', title: 'Bike share', detail: 'Yearly', figure: 'Since May' },
  { value: 'ponte-transit', title: 'Ponte Transit', detail: 'Travel card', figure: '23 days left' },
];

export default function Example() {
  return (
    <CardStack label="All cards">
      {cards.map((card) => (
        <CardStackItem {...card} key={card.value} />
      ))}
    </CardStack>
  );
}
