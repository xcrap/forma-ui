import { Text } from '@forma-ui/react';

export default function Example() {
  return (
    <Text layout="article">
      <h2>Before first light</h2>
      <p>
        The boats leave Rabo de Peixe at four. By then the ice is on board, and the bread that was
        baked at two is still warm under a cloth.
      </p>
      <blockquote>
        <p>You read the water with your feet, not your eyes.</p>
      </blockquote>
      <p>What they need for a morning fits in one box:</p>
      <ul>
        <li>two kilos of ice for every crate</li>
        <li>
          a printed <a href="/examples/html/">tide table</a> in a dry pocket
        </li>
      </ul>
    </Text>
  );
}
