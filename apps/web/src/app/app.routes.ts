import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/home').then((m) => m.Home),
    title: 'Gestão de TCCs',
  },
  {
    path: 'tccs/novo',
    loadComponent: () => import('./pages/tcc-form/tcc-form').then((m) => m.TccForm),
    title: 'Novo TCC · Gestão de TCCs',
  },
  {
    path: 'tccs',
    loadComponent: () => import('./pages/tccs/tccs').then((m) => m.Tccs),
    title: 'TCCs · Gestão de TCCs',
  },
  {
    path: 'estatisticas',
    loadComponent: () => import('./pages/estatisticas/estatisticas').then((m) => m.Estatisticas),
    title: 'Estatísticas · Gestão de TCCs',
  },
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
