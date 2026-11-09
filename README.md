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

## Comandos
- `pnpm dev`: sobe API e web
- `pnpm test` / `pnpm test:e2e`