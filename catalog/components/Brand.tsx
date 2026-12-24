/** An F of three rows, like lines of markup: two bars and a dot. Its corners follow the theme. */
export function Mark() {
  return (
    <span className="forma-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function Brand() {
  return (
    <a className="brand" href="#/overview" aria-label="Forma UI home">
      <Mark />
      <span>
        Forma <span className="brand-ui">UI</span>
      </span>
    </a>
  );
}
