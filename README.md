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

## Variáveis de ambiente da API
| Variável | Padrão | Uso |
|---|---|---|
| `DJANGO_DB_PATH` | `apps/api/db.sqlite3` | Banco SQLite (os testes E2E usam um separado) |
| `DJANGO_MEDIA_ROOT` | `apps/api/media` | Pasta dos PDFs enviados |

## Comandos
- `pnpm dev`: sobe API (http://localhost:8000) e web (http://localhost:4200)
  - O Angular repassa `/api` e `/media` para o Django via `apps/web/proxy.conf.json`
- `pnpm test` / `pnpm test:e2e`