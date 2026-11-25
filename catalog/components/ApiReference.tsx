import type { Entry } from '../registry';
import { reference } from '../reference';
export function ApiReference({ entry }: { entry: Entry }) {
  return (
    <section
      data-doc-section="reference"
      id="doc-reference"
      className="api-reference"
      aria-labelledby="api-title"
    >
      <h2 id="api-title">API reference</h2>
      <div data-ui="table-scroll">
        <table data-ui="table">
          <thead>
            <tr>
              <th scope="col">HTML</th>
              <th scope="col">React</th>
              <th scope="col">Behavior</th>
            </tr>
          </thead>
          <tbody>
            {('api' in entry ? entry.api : reference[entry.id]).map((row) => (
              <tr key={row.react}>
                <th scope="row">
                  <code>{row.html}</code>
                </th>
                <td>
                  <code>{row.react}</code>
                </td>
                <td>{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
