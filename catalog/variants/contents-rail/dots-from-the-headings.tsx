import { ContentsRail, Text } from 'formafui/react';

export default function Example() {
  return (
    <div data-part="reader" role="region" aria-label="Bread for the early boat" tabIndex={0}>
      <ContentsRail article="bread" face="dots" placement="start" label="In this recipe" />
      <Text as="article" id="bread" layout="article">
        <h2>Bread for the early boat</h2>
        <p>
          The bakery in Lajes lights its oven at one. By four the first loaves are on the quay, and
          the boats leave with them still warm.
        </p>
        <h3>The evening before</h3>
        <p>
          Mix the flour with water and leave it alone for an hour. Then add the salt and what you
          kept from the last dough. It looks like too much water, and it is not.
        </p>
        <h3>At one in the morning</h3>
        <p>
          Turn the dough out and fold it, four times, like a letter. Wait half an hour and do it
          again. Nobody needs to knead at this time of the night.
        </p>
        <h3>Into the oven</h3>
        <p>
          It has to be as hot as it will go. Put a cup of water in with the loaves, and do not open
          the door to look. You will smell it when it is time.
        </p>
        <h3>The hardest part</h3>
        <p>
          Wait until the bread has stopped singing. The crust cracks as it cools, and if you hold
          your ear close you can hear it. Then cut it.
        </p>
        <h3>What is left over</h3>
        <p>
          There is always a loaf that nobody took. Slice it, rub it with garlic, and it is a soup by
          noon.
        </p>
      </Text>
    </div>
  );
}
