declare module 'virtual:examples' {
  import type { ComponentType } from 'react';
  import type { Facts } from './about';
  type Load<Part> = () => Promise<Record<string, Part>>;
  /** By component. The first example has no name, the others go by the name of their file. */
  const files: Record<
    string,
    | {
        names: string[];
        html: Load<string>;
        tsx: Load<string>;
        react: Load<ComponentType>;
        facts: () => Promise<Facts>;
      }
    | undefined
  >;
  export default files;
}
