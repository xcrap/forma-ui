import { enhance, setWords } from '/forma/src/index.js';

setWords('pt', {
  clearLabel: 'Limpar',
  removeLabel: 'Remover {name}',
  'select-menu': { placeholder: 'Escolher uma opção', emptyLabel: 'Nada encontrado' },
});
enhance();
