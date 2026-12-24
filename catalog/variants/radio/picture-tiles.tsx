import { RadioGroup } from '@forma-ui/react';

const photo = (name: string) => <img src={`/examples/html/art/${name}.webp`} alt="" />;

export default function Example() {
  return (
    <RadioGroup
      legend="Cover of the issue"
      layout="tiles"
      name="cover"
      defaultValue="horizon"
      options={[
        { value: 'horizon', label: 'First light', picture: photo('horizon') },
        { value: 'sunset', label: 'Sunset', picture: photo('sunset') },
        { value: 'violet', label: 'Violet hour', picture: photo('violet') },
      ]}
    />
  );
}
