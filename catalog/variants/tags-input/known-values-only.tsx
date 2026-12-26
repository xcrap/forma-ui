import { TagsInput } from 'formafui/react';

const glazes = [
  { value: 'celadon', label: 'Celadon', description: 'Pale green, gloss' },
  { value: 'tenmoku', label: 'Tenmoku', description: 'Dark brown, gloss' },
  { value: 'shino', label: 'Shino', description: 'Milky white, satin' },
  { value: 'ash', label: 'Wood ash', description: 'Runs a little, matte' },
  { value: 'cobalt', label: 'Cobalt', description: 'Back in stock on Monday', disabled: true },
];

export default function Example() {
  return (
    <TagsInput
      id="glazes"
      label="Glazes for this bowl"
      name="glazes"
      placeholder="Find a glaze"
      knownOnly
      limit={3}
      defaultValue={['tenmoku']}
      suggestions={glazes}
    />
  );
}
