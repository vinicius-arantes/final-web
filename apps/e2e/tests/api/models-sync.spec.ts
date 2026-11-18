import { expect, test } from '@playwright/test';
import { IDIOMA_OPCOES, rotuloDe, SEMESTRE_OPCOES, STATUS_OPCOES, TIPO_OPCOES } from '../../../web/src/app/core/models';
import { getJson } from './helpers';

/**
 * Garante que as opções definidas no front (models.ts) batem com as choices do backend.
 * Se alguém mudar um rótulo ou valor no Django, este teste quebra.
 */
test.describe('models.ts do front x choices do backend', () => {
  let tccs: any[];

  test.beforeAll(async ({ request }) => {
    tccs = await getJson(request, '/api/tccs/');
  });

  test('rótulos de status, tipo e idioma iguais aos *_display da API', () => {
    for (const t of tccs) {
      expect(rotuloDe(STATUS_OPCOES, t.status)).toBe(t.status_display);
      expect(rotuloDe(TIPO_OPCOES, t.tipo)).toBe(t.tipo_display);
      expect(rotuloDe(IDIOMA_OPCOES, t.idioma)).toBe(t.idioma_display);
    }
  });

  test('o backend aceita todas as opções do front e rejeita valores fora delas', async ({ request }) => {
    const id = tccs[0].id;
    const original = tccs[0];
    const casos = [
      ...STATUS_OPCOES.map((o) => ({ status: o.valor })),
      ...TIPO_OPCOES.map((o) => ({ tipo: o.valor })),
      ...IDIOMA_OPCOES.map((o) => ({ idioma: o.valor })),
      ...SEMESTRE_OPCOES.map((o) => ({ semestre_letivo_defesa: o.valor })),
    ];
    for (const data of casos) {
      const resp = await request.patch(`/api/tccs/${id}/`, { data });
      expect(resp.status(), JSON.stringify(data)).toBe(200);
    }
    for (const data of [{ status: '4' }, { tipo: 'TESE' }, { idioma: 'ES' }, { semestre_letivo_defesa: '2019/2' }]) {
      const resp = await request.patch(`/api/tccs/${id}/`, { data });
      expect(resp.status(), JSON.stringify(data)).toBe(400);
    }

    // Restaura o registro para não afetar outros testes
    const { status, tipo, idioma, semestre_letivo_defesa } = original;
    await request.patch(`/api/tccs/${id}/`, { data: { status, tipo, idioma, semestre_letivo_defesa } });
  });
});
