import { test as base, expect } from '@playwright/test';
import { TODOS_OS_CODIGOS } from '../src/constants/permissoes';

// Nos mocks de login, permissoes: ['*'] quer dizer "tudo liberado". O app
// não tem curinga (o grupo de permissão lista cada código), então aqui o
// '*' vira a lista de todos os códigos do app na hora em que o app lê o
// usuário logado. Mock sem '*' fica como está: é o teste de permissão.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript((codigos: string[]) => {
      const getItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (chave: string) {
        const valor = getItem.call(this, chave);
        if (chave !== 'auth' || !valor) return valor;
        try {
          const auth = JSON.parse(valor);
          const lista = auth?.permissoes ?? auth?.user?.permissoes;
          if (!Array.isArray(lista) || !lista.includes('*')) return valor;
          const expandida = [...new Set([...lista.filter((p) => p !== '*'), ...codigos])];
          if (auth.permissoes) auth.permissoes = expandida;
          else auth.user.permissoes = expandida;
          return JSON.stringify(auth);
        } catch {
          return valor;
        }
      };
    }, TODOS_OS_CODIGOS);
    await use(page);
  },
});

export { expect };
export type { Page } from '@playwright/test';
