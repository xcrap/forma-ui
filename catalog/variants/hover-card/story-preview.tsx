import { Heading, HoverCard, Text } from '@forma-ui/react';

export default function Example() {
  return (
    <article data-part="story-text">
      <Heading level={3}>Your letters, March</Heading>
      <Text>
        Maria Goulart writes from Madalena to say that the walls on page 14 are older than we
        printed. The parish book mentions them in 1740, when the monks still owned the land and the
        road to the harbor had no name.
      </Text>
      <Text>
        João Sequeira remembers the harvest of 1987. The grapes went down to the sea in baskets, and
        for a week the whole village smelled of must. They kept the last basket for the band.
      </Text>
      <Text>
        Both letters answer{' '}
        <HoverCard
          id="black-sand"
          position="top"
          content={
            <>
              <img
                data-part="cover"
                src="/examples/html/art/vineyard.webp"
                alt=""
                width={560}
                height={327}
              />
              <strong data-part="title">Working the black sand</strong>
              <span data-part="description">A season with families who farm the lava.</span>
              <span data-part="meta">Field notes, 9 minute read</span>
            </>
          }
        >
          <a href="/examples/html/">Working the black sand</a>
        </HoverCard>{' '}
        from the last issue. Write to us before Friday and we print the best replies.
      </Text>
    </article>
  );
}
