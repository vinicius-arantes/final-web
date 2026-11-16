# Gestão de TCCs

Monorepo (Turborepo + pnpm) com o backend Django REST (`apps/api`)
e o frontend Angular (`apps/web`).

## Requisitos
- Node 24+, pnpm 11+
- Python 3.12+, uv

## Primeira execução
- `pnpm install`
- `pnpm --filter api py:install` (cria `apps/api/.venv` com uv)
- `pnpm --filter api migrate`
- `pnpm --filter api seed` (⚠️ apaga e recria os dados)
- `pnpm --filter e2e browsers:install` (baixa o Chromium do Playwright)

## Variáveis de ambiente da API
| Variável | Padrão | Uso |
|---|---|---|
| `DJANGO_DB_PATH` | `apps/api/db.sqlite3` | Banco SQLite (os testes E2E usam um separado) |
| `DJANGO_MEDIA_ROOT` | `apps/api/media` | Pasta dos PDFs enviados |

## Comandos
- `pnpm dev`: sobe API (http://localhost:8000) e web (http://localhost:4200)
  - O Angular repassa `/api` e `/media` para o Django via `apps/web/proxy.conf.mjs`
    (destino configurável com `API_URL`, padrão `http://localhost:8000`)
- `pnpm lint`: typecheck dos testes E2E
- `pnpm test`: testes Django (`apps/api`) + Vitest (`apps/web`)
- `pnpm test:e2e`: Playwright (`apps/e2e`)

## Testes E2E (integração)
`pnpm test:e2e` sobe uma instância **isolada** de tudo, sem tocar no banco de desenvolvimento:

| Serviço | Porta | Detalhe |
|---|---|---|
| API | 8001 | banco e uploads em `apps/e2e/.tmp/`, recriados e populados com `load.py` a cada execução |
| Web | 4300 | `ng serve` com `API_URL=http://localhost:8001` |

- `tests/api/`: contrato da API (formato, busca, upload, status, estatísticas), chamado **pelo proxy do front**
- `tests/ui/`: fluxos na interface com Chromium
- Relatório de falhas: `pnpm --filter e2e report`