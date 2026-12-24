import { SelectMenu, Words } from '@forma-ui/react';

const portuguese = {
  clearLabel: 'Limpar',
  'select-menu': { placeholder: 'Escolher uma opção', emptyLabel: 'Nada encontrado' },
};

export default function Example() {
  return (
    <Words lang="pt" words={portuguese}>
      <SelectMenu label="Ilha" options={[{ value: 'pico', label: 'Pico' }]} />
    </Words>
  );
}
