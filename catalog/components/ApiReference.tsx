import { Fragment } from 'react';
import type { Entry } from '../registry';
import { reference } from '../reference';

/** Offers line breaks between the parts of a long selector, never inside an identifier. */
function Code({ children }: { children: string }) {
  const parts = children.split(/(?<=[=|,/(\]])/);
  return (
    <code>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </code>
  );
}

export function ApiReference({ entry }: { entry: Entry }) {
  const rows = 'api' in entry ? entry.api : reference[entry.id];
  return (
    <section
      data-doc-section="reference"
      id="doc-reference"
      className="doc-api"
      aria-labelledby="api-title"
    >
      <h2 id="api-title">API reference</h2>
      {/* Narrow screens restack the rows with display: grid, which would drop the implied roles. */}
      <table role="table" aria-labelledby="api-title">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              HTML
            </th>
            <th role="columnheader" scope="col">
              React
            </th>
            <th role="columnheader" scope="col">
              Behavior
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row.react} role="row">
              <th role="rowheader" scope="row" data-label="HTML">
                <Code>{row.html}</Code>
              </th>
              <td role="cell" data-label="React">
                <Code>{row.react}</Code>
              </td>
              <td role="cell">{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
