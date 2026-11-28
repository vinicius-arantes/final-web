import { Component, computed, input, signal } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import {
  BarController, BarElement, CategoryScale, ChartConfiguration, LinearScale, Plugin, Scale, Tooltip,
} from 'chart.js';
import { BaseChartDirective, provideCharts } from 'ng2-charts';
import { primeiros, Serie, soma } from '../../core/estatisticas';

export type Orientacao = 'horizontal' | 'vertical';
type Modo = 'grafico' | 'tabela';

/** Cor única para séries de uma só dimensão (magnitude, não identidade) */
export const COR_SERIE = '#257de0';
const COR_TEXTO = '#49454f';
const COR_GRADE = '#e7e0ec';
const ALTURA_BARRA = 30;
/** Rótulos do eixo de categorias: mais curtos em telas estreitas (texto completo no tooltip e na tabela) */
function maxCaracteres(larguraGrafico: number): number {
  return larguraGrafico < 480 ? 16 : 28;
}

const formatador = new Intl.NumberFormat('pt-BR');

/** Escreve o valor na ponta de cada barra: o número fica legível sem depender do hover */
const rotulosDeValor: Plugin<'bar'> = {
  id: 'rotulosDeValor',
  afterDatasetsDraw(chart) {
    const { ctx } = chart;
    const horizontal = chart.options.indexAxis === 'y';
    const meta = chart.getDatasetMeta(0);
    const valores = chart.data.datasets[0]?.data ?? [];
    ctx.save();
    ctx.fillStyle = COR_TEXTO;
    ctx.font = '500 12px Roboto, sans-serif';
    ctx.textAlign = horizontal ? 'left' : 'center';
    ctx.textBaseline = horizontal ? 'middle' : 'bottom';
    meta.data.forEach((barra, i) => {
      const { x, y } = barra.getProps(['x', 'y'], true);
      const texto = formatador.format(Number(valores[i] ?? 0));
      ctx.fillText(texto, horizontal ? x + 6 : x, horizontal ? y : y - 4);
    });
    ctx.restore();
  },
};

export function abreviar(texto: string, max: number): string {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

/**
 * Card com um gráfico de barras (Chart.js) e a alternativa em tabela.
 * A tabela mostra TODOS os itens (o gráfico pode mostrar só os primeiros, via `limite`)
 * e é o caminho acessível para leitores de tela.
 */
@Component({
  selector: 'app-grafico-barras',
  imports: [BaseChartDirective, MatCardModule, MatButtonToggleModule, MatIconModule],
  // Só esta rota usa gráficos: registrar aqui mantém o Chart.js fora do bundle inicial
  providers: [provideCharts({ registerables: [BarController, BarElement, CategoryScale, LinearScale, Tooltip] })],
  templateUrl: './grafico-barras.html',
  styleUrl: './grafico-barras.scss',
})
export class GraficoBarras {
  readonly titulo = input.required<string>();
  readonly descricao = input('');
  readonly serie = input.required<Serie>();
  readonly orientacao = input<Orientacao>('horizontal');
  /** Uma cor por item (ex.: status). Sem isso, todas as barras usam `COR_SERIE`. */
  readonly cores = input<readonly string[] | null>(null);
  /** Cabeçalho da primeira coluna da tabela (ex.: "Professor") */
  readonly rotuloCategoria = input('Categoria');
  /** Máximo de barras no gráfico; a tabela continua com todos */
  readonly limite = input<number | null>(null);

  protected readonly modo = signal<Modo>('grafico');
  protected readonly idTitulo = `grafico-${proximoId++}`;

  protected readonly visiveis = computed(() => {
    const limite = this.limite();
    return limite ? primeiros(this.serie(), limite) : { itens: this.serie(), ocultos: 0 };
  });
  protected readonly total = computed(() => soma(this.serie()));
  protected readonly vazia = computed(() => this.serie().length === 0);

  protected readonly altura = computed(() =>
    this.orientacao() === 'horizontal' ? this.visiveis().itens.length * ALTURA_BARRA + 32 : 280,
  );

  /** Resumo textual do gráfico para leitores de tela (o canvas em si é opaco) */
  protected readonly descricaoAcessivel = computed(() => {
    const itens = this.visiveis().itens.map((i) => `${i.rotulo}: ${formatador.format(i.valor)}`).join('; ');
    return `${this.titulo()}. ${itens}.`;
  });

  readonly dados = computed<ChartConfiguration<'bar'>['data']>(() => {
    const itens = this.visiveis().itens;
    return {
      labels: itens.map((i) => i.rotulo),
      datasets: [{
        data: itens.map((i) => i.valor),
        backgroundColor: this.cores() ? [...this.cores()!] : COR_SERIE,
        borderRadius: 4,
        borderSkipped: 'start',
        maxBarThickness: 32,
      }],
    };
  });

  readonly opcoes = computed<ChartConfiguration<'bar'>['options']>(() => {
    const horizontal = this.orientacao() === 'horizontal';
    const eixoValor = {
      beginAtZero: true,
      grace: '10%', // espaço para o rótulo de valor na ponta da barra
      ticks: { precision: 0, color: COR_TEXTO },
      grid: { color: COR_GRADE },
      border: { display: false },
    };
    const eixoCategoria = {
      ticks: {
        color: COR_TEXTO,
        autoSkip: false,
        callback(this: Scale, valor: number | string) {
          return abreviar(this.getLabelForValue(Number(valor)), maxCaracteres(this.chart.width));
        },
      },
      grid: { display: false },
    };
    return {
      indexAxis: horizontal ? 'y' : 'x',
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      layout: { padding: { right: horizontal ? 8 : 0, top: horizontal ? 0 : 8 } },
      scales: horizontal ? { x: eixoValor, y: eixoCategoria } : { x: eixoCategoria, y: eixoValor },
      plugins: {
        legend: { display: false }, // uma série só: o título do card já diz o que é
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const valor = Number(ctx.raw);
              const pct = this.total() ? Math.round((valor / this.total()) * 100) : 0;
              return ` ${formatador.format(valor)} TCC${valor === 1 ? '' : 's'} (${pct}%)`;
            },
          },
        },
      },
    };
  });

  protected readonly plugins = [rotulosDeValor];

  protected percentual(valor: number): string {
    const total = this.total();
    return total ? `${Math.round((valor / total) * 100)}%` : '—';
  }

  protected formatar(valor: number): string {
    return formatador.format(valor);
  }
}

let proximoId = 0;
