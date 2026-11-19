import { Routes } from '@angular/router';

const emConstrucao = (titulo: string) => ({
  loadComponent: () => import('./pages/em-construcao/em-construcao').then((m) => m.EmConstrucao),
  title: `${titulo} · Gestão de TCCs`,
  data: { titulo },
});

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
    title: 'Gestão de TCCs',
  },
  { path: 'tccs', ...emConstrucao('TCCs') },
  { path: 'alunos', ...emConstrucao('Alunos') },
  { path: 'professores', ...emConstrucao('Professores') },
  { path: 'cursos', ...emConstrucao('Cursos') },
  { path: 'departamentos', ...emConstrucao('Departamentos') },
  { path: 'unidades-academicas', ...emConstrucao('Unidades Acadêmicas') },
  { path: '**', redirectTo: '' },
];
