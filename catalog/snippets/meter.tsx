import { Meter } from '@forma-ui/react';

export default function Example() {
  return (
    <Meter
      label="Photo archive"
      value={41.6}
      max={50}
      low={35}
      high={45}
      optimum={0}
      valueText="41.6 of 50 GB"
      help="Nearly full. Older proofs move to cold storage at 45 GB."
    />
  );
}
