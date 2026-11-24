import { FormControl, FormGroup } from '@angular/forms';
import { arquivoPdf, formatarBytes, mensagemDeErro, opcaoSelecionada, regrasDaBanca } from './validadores';

const arquivo = (nome: string, tipo: string, bytes = 10) => new File([new Uint8Array(bytes)], nome, { type: tipo });

describe('validadores', () => {
  it('opcaoSelecionada: objeto ok, texto digitado não', () => {
    expect(opcaoSelecionada(new FormControl({ id: 1 }))).toBeNull();
    expect(opcaoSelecionada(new FormControl(null))).toBeNull();
    expect(opcaoSelecionada(new FormControl('ana'))).toEqual({ opcaoNaoSelecionada: true });
  });

  it('arquivoPdf: aceita PDF por MIME ou extensão; recusa outros, vazios e grandes', () => {
    const v = arquivoPdf(100);
    expect(v(new FormControl(null))).toBeNull();
    expect(v(new FormControl(arquivo('tcc.pdf', 'application/pdf')))).toBeNull();
    expect(v(new FormControl(arquivo('TCC.PDF', '')))).toBeNull();
    expect(v(new FormControl(arquivo('tcc.docx', 'application/msword')))).toEqual({ naoEhPdf: true });
    expect(v(new FormControl(arquivo('tcc.pdf', 'application/pdf', 0)))).toEqual({ arquivoVazio: true });
    expect(v(new FormControl(arquivo('tcc.pdf', 'application/pdf', 101)))).toEqual({
      arquivoGrande: { maximo: 100, atual: 101 },
    });
  });

  describe('regrasDaBanca', () => {
    const grupo = (v: Record<string, number | null>) =>
      new FormGroup(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, new FormControl(x)])));

    it('banca com três professores diferentes é válida', () => {
      expect(regrasDaBanca(grupo({ orientador: 1, coorientador: 2, presidente: 1, primeiro_membro: 3, segundo_membro: 4 }))).toBeNull();
    });

    it('acusa membro repetido na banca', () => {
      expect(regrasDaBanca(grupo({ orientador: 1, coorientador: null, presidente: 1, primeiro_membro: 1, segundo_membro: 4 }))).toEqual({
        bancaRepetida: true,
      });
    });

    it('ignora membros ainda não escolhidos', () => {
      expect(regrasDaBanca(grupo({ orientador: null, coorientador: null, presidente: 1, primeiro_membro: null, segundo_membro: null }))).toBeNull();
    });

    it('acusa coorientador igual ao orientador', () => {
      expect(regrasDaBanca(grupo({ orientador: 1, coorientador: 1, presidente: 2, primeiro_membro: 3, segundo_membro: 4 }))).toEqual({
        coorientadorIgualOrientador: true,
      });
    });
  });

  it('mensagens e formatação', () => {
    expect(mensagemDeErro({ required: true })).toBe('Campo obrigatório.');
    expect(mensagemDeErro({ maxlength: { requiredLength: 255 } })).toBe('Máximo de 255 caracteres.');
    expect(mensagemDeErro({ servidor: 'Erro do backend.' })).toBe('Erro do backend.');
    expect(mensagemDeErro({ arquivoGrande: { maximo: 10 * 1024 * 1024 } })).toBe('O PDF deve ter no máximo 10 MB.');
    expect(formatarBytes(512)).toBe('512 B');
    expect(formatarBytes(2048)).toBe('2 KB');
    expect(formatarBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
});
