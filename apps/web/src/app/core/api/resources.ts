import { Injectable } from '@angular/core';
import { Aluno, Curso, Departamento, Professor, UnidadeAcademica } from '../models';
import { ApiResource } from './api-resource';

@Injectable({ providedIn: 'root' })
export class UnidadesAcademicasApi extends ApiResource<UnidadeAcademica> {
  protected readonly recurso = 'unidades-academicas';
}

@Injectable({ providedIn: 'root' })
export class DepartamentosApi extends ApiResource<Departamento> {
  protected readonly recurso = 'departamentos';
}

@Injectable({ providedIn: 'root' })
export class CursosApi extends ApiResource<Curso> {
  protected readonly recurso = 'cursos';
}

@Injectable({ providedIn: 'root' })
export class AlunosApi extends ApiResource<Aluno> {
  protected readonly recurso = 'alunos';
}

@Injectable({ providedIn: 'root' })
export class ProfessoresApi extends ApiResource<Professor> {
  protected readonly recurso = 'professores';
}
