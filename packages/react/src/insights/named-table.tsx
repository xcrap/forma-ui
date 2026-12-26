'use client';
import { createContext, useContext, type ComponentPropsWithRef } from 'react';

/** The id of the title above the table, from the frame around it. */
export const TitleOfTable = createContext<string | undefined>(undefined);

/** A table that is called what the title of its frame says, unless it has a name of its own. */
export function NamedTable(props: ComponentPropsWithRef<'table'>) {
  const title = useContext(TitleOfTable);
  const named = props['aria-label'] ?? props['aria-labelledby'];
  return (
    // Not for a table in the details of a row.
    <TitleOfTable value={undefined}>
      <table {...props} aria-labelledby={named === undefined ? title : props['aria-labelledby']} />
    </TitleOfTable>
  );
}
