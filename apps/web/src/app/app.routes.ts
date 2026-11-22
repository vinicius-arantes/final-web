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
  {
    path: 'alunos',
    loadComponent: () => import('./pages/alunos/alunos').then((m) => m.Alunos),
    title: 'Alunos · Gestão de TCCs',
  },
  {
    path: 'professores',
    loadComponent: () => import('./pages/professores/professores').then((m) => m.Professores),
    title: 'Professores · Gestão de TCCs',
  },
  {
    path: 'cursos',
    loadComponent: () => import('./pages/cursos/cursos').then((m) => m.Cursos),
    title: 'Cursos · Gestão de TCCs',
  },
  {
    path: 'departamentos',
    loadComponent: () => import('./pages/departamentos/departamentos').then((m) => m.Departamentos),
    title: 'Departamentos · Gestão de TCCs',
  },
  {
    path: 'unidades-academicas',
    loadComponent: () => import('./pages/unidades-academicas/unidades-academicas').then((m) => m.UnidadesAcademicas),
    title: 'Unidades Acadêmicas · Gestão de TCCs',
  },
  { path: '**', redirectTo: '' },
];
