export function Mark() {
  return (
    <span className="forma-mark" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <i key={index} />
      ))}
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
