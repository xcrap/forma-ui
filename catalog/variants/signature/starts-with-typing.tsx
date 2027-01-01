import { Signature } from 'formafui/react';

export default function Example() {
  return (
    <Signature
      label="Approved by"
      name="approved-by"
      autoComplete="name"
      defaultMode="type"
      details={
        <>
          <span>Travel costs, March</span>
          <span>€412.60</span>
        </>
      }
    />
  );
}
