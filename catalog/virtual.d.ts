declare module 'virtual:examples' {
  import type { ComponentType } from 'react';
  type Load<Part> = () => Promise<Record<string, Part>>;
  /** By component. The first example has no name, the others go by the name of their file. */
  const files: Record<
    string,
    | { names: string[]; html: Load<string>; tsx: Load<string>; react: Load<ComponentType> }
    | undefined
  >;
  export default files;
}
