export interface ItemNavegacao {
  rota: string;
  rotulo: string;
  icone: string;
}

/** Fonte única para o menu lateral e para as rotas */
export const NAVEGACAO: readonly ItemNavegacao[] = [
  { rota: '/', rotulo: 'Início', icone: 'home' },
  { rota: '/tccs', rotulo: 'TCCs', icone: 'description' },
  { rota: '/estatisticas', rotulo: 'Estatísticas', icone: 'insights' },
  { rota: '/alunos', rotulo: 'Alunos', icone: 'school' },
  { rota: '/professores', rotulo: 'Professores', icone: 'person' },
  { rota: '/cursos', rotulo: 'Cursos', icone: 'menu_book' },
  { rota: '/departamentos', rotulo: 'Departamentos', icone: 'corporate_fare' },
  { rota: '/unidades-academicas', rotulo: 'Unidades Acadêmicas', icone: 'account_balance' },
];
