import { useRef, useState } from 'react';
import { TagsInput } from 'formafui/react';

const places = ['Furnas', 'Horta', 'Lajes do Pico', 'Madalena', 'Nordeste', 'Ribeira Grande'];
// Stands in for a request to your server.
const search = (query: string) =>
  new Promise<string[]>((resolve) => {
    const fits = (place: string) => place.toLowerCase().includes(query.toLowerCase());
    setTimeout(resolve, 400, places.filter(fits));
  });

export default function Example() {
  const [found, setFound] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const last = useRef('');
  async function look(query: string) {
    last.current = query;
    setLoading(query !== '');
    const names = query ? await search(query) : [];
    // An answer that comes too late is not shown.
    if (query !== last.current) return;
    setFound(names);
    setLoading(false);
  }
  return (
    <TagsInput
      id="places"
      label="Places in this story"
      name="places"
      placeholder="Type a place"
      defaultValue={['Horta']}
      ignoreCase
      filter={false}
      minQueryLength={1}
      suggestions={found}
      loading={loading}
      onSearchChange={(query) => void look(query)}
    />
  );
}
