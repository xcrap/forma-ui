import { Avatar, Heading, HoverCard, Profile, Text } from '@forma-ui/react';

export default function Example() {
  return (
    <article data-part="story-text">
      <Heading level={3}>The whaleboats race again</Heading>
      <Text>
        On the second Sunday of August the old boats leave Horta under sail.{' '}
        <HoverCard
          id="leonor"
          content={
            <>
              <Profile
                avatar={<Avatar tone="ochre">LM</Avatar>}
                name="Leonor Melo"
                detail="Photo editor, Horta"
              />
              <span data-part="description">
                Follows the whaling boats, the regattas and the people who repair them.
              </span>
              <span data-part="meta">
                <span>
                  <strong>48</strong> stories
                </span>
                <span>
                  <strong>312</strong> photographs
                </span>
              </span>
            </>
          }
        >
          <a href="/examples/html/?author=leonor">Leonor Melo</a>
        </HoverCard>{' '}
        photographed them from the water, and{' '}
        <HoverCard
          id="tomas"
          content={
            <>
              <Profile
                avatar={<Avatar tone="sage">TA</Avatar>}
                name="Tomás Avelar"
                detail="Photographer, Pico"
              />
              <span data-part="description">Works on film, mostly at dawn.</span>
              <span data-part="meta">
                <span>
                  <strong>21</strong> stories
                </span>
                <span>
                  <strong>140</strong> photographs
                </span>
              </span>
            </>
          }
        >
          <a href="/examples/html/?author=tomas">Tomás Avelar</a>
        </HoverCard>{' '}
        spent the winter in the sheds where they are repaired.
      </Text>
      <Text>
        Each hull is eleven meters of cedar, built for speed and silence. Seven people sail it, and
        nobody has an engine to fall back on when the wind drops in the channel.
      </Text>
      <Text>
        The crews train from May, after work, until the light goes. By September the boats are back
        on their cradles and the varnish comes out again.
      </Text>
    </article>
  );
}
