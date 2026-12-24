import { useEffect, useState } from 'react';

/** Says how many results there are, once the typing has stopped and not with every letter. */
export function ResultStatus({ text }: { text: string }) {
  const [said, say] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => say(text), text ? 700 : 0);
    return () => clearTimeout(timer);
  }, [text]);
  return (
    <p className="visually-hidden" role="status">
      {said}
    </p>
  );
}

export const countOf = (count: number) => count + (count === 1 ? ' result' : ' results');
