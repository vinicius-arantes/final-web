import { httpResource } from '@angular/common/http';
import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { TccsApi } from '../../core/api/tccs-api';
import {
  resumir, serieCronologica, serieDecrescente, serieNaOrdem,
} from '../../core/estatisticas';
import { Estatisticas as EstatisticasApi, IDIOMA_OPCOES, STATUS_OPCOES, TIPO_OPCOES } from '../../core/models';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';

/** Mesmas famílias de cor do `<app-status-badge>`, na ordem de STATUS_OPCOES */
const CORES_STATUS = ['#78909c', '#1e88e5', '#43a047', '#e53935'];
const LIMITE_PESSOAS = 10;

const percentual = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 0 });
const numero = new Intl.NumberFormat('pt-BR');

@Component({
  selector: 'app-estatisticas',
  imports: [
    GraficoBarras, RouterLink,
    MatButtonModule, MatCardModule, MatIconModule, MatProgressSpinnerModule,
  ],
  templateUrl: './estatisticas.html',
  styleUrl: './estatisticas.scss',
})
export class Estatisticas {
  private readonly api = inject(TccsApi);

  protected readonly estatisticasRes = httpResource<EstatisticasApi>(() => this.api.urlEstatisticas);

  protected readonly coresStatus = CORES_STATUS;
  protected readonly limitePessoas = LIMITE_PESSOAS;

  /** `null` enquanto carrega ou em erro (`value()` lança em erro: ver valorSeguro) */
  private readonly dados = computed(() =>
    this.estatisticasRes.hasValue() ? this.estatisticasRes.value() : null,
  );

  protected readonly vazio = computed(() => this.dados()?.total_geral === 0);

  protected readonly indicadores = computed(() => {
    const est = this.dados();
    if (!est) return [];
    const r = resumir(est);
    return [
      { id: 'total', rotulo: 'TCCs cadastrados', valor: numero.format(r.total), detalhe: '', icone: 'description' },
      {
        id: 'andamento', rotulo: 'Em andamento', valor: numero.format(r.emAndamento),
        detalhe: 'Em elaboração ou enviados', icone: 'pending',
      },
      { id: 'aprovados', rotulo: 'Aprovados', valor: numero.format(r.aprovados), detalhe: '', icone: 'check_circle' },
      {
        id: 'taxa', rotulo: 'Taxa de aprovação',
        valor: r.taxaAprovacao === null ? '—' : percentual.format(r.taxaAprovacao),
        detalhe: `${numero.format(r.aprovados)} de ${numero.format(r.aprovados + r.reprovados)} avaliados`,
        icone: 'trending_up',
      },
    ];
  });

  protected readonly series = computed(() => {
    const est = this.dados();
    if (!est) return null;
    return {
      status: serieNaOrdem(est.por_status, STATUS_OPCOES),
      tipo: serieNaOrdem(est.por_tipo, TIPO_OPCOES),
      idioma: serieNaOrdem(est.por_idioma, IDIOMA_OPCOES),
      semestre: serieCronologica(est.por_semestre),
      orientador: serieDecrescente(est.por_orientador),
      coorientador: serieDecrescente(est.por_coorientador),
      curso: serieDecrescente(est.por_curso),
      departamento: serieDecrescente(est.por_departamento),
      unidade: serieDecrescente(est.por_unidade_academica),
    };
  });

  /** Semestre é opcional no cadastro: quantos ficaram de fora do gráfico por tempo */
  protected readonly semSemestre = computed(() => {
    const est = this.dados();
    if (!est) return 0;
    const comSemestre = Object.values(est.por_semestre).reduce((a, b) => a + b, 0);
    return est.total_geral - comSemestre;
  });
}
