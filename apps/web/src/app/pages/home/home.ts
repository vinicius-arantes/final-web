import { httpResource } from '@angular/common/http';
import { Component, computed } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/** Raiz do DRF: `{ "alunos": "http://.../api/alunos/", ... }` */
type ApiRoot = Record<string, string>;

@Component({
  selector: 'app-home',
  imports: [MatCardModule, MatIconModule, MatProgressSpinnerModule],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  protected readonly apiRoot = httpResource<ApiRoot>(() => '/api/');
  protected readonly endpoints = computed(() => Object.keys(this.apiRoot.value() ?? {}));
}
