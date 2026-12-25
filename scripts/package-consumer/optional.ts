import type * as Forma from 'formafui/react';

/*
  With `exactOptionalPropertyTypes` a prop that may be left out takes `undefined` only where its type
  says so. React says it for all of its own, and so do we, or `<Button size={size}>` fails in a
  component that hands an optional prop on. An error here names the props that refuse it.
*/
type Refused<Props> = Props extends object
  ? {
      [Name in keyof Props]-?: object extends Pick<Props, Name>
        ? { [One in Name]: undefined } extends Pick<Props, Name>
          ? never
          : Name
        : never;
    }[keyof Props]
  : never;
/** The same for what stands in a list, such as `items`. */
type Rows<Props> = Props extends object
  ? {
      [Name in keyof Props]-?: NonNullable<Props[Name]> extends readonly (infer Row)[]
        ? Row extends object
          ? Refused<Row>
          : never
        : never;
    }[keyof Props]
  : never;
type Library = typeof Forma;
type All = {
  [Name in keyof Library]: Library[Name] extends (props: infer Props) => unknown
    ? Refused<Props> | Rows<Props>
    : never;
};

export const refused: {
  [Name in keyof All as [All[Name]] extends [never] ? never : Name]: All[Name];
} = {};
