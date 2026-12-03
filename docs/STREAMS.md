# Parallel work streams

Read `docs/PLAN.md` first. Three sessions work in this folder at the same time. Each one owns its own files.

## Rules for every session

- Edit only the files your stream owns. Read anything.
- Do not change a contract file's signatures (`lib/tournament/types.ts`, `lib/tournament/index.ts` signatures, `lib/data/index.ts` signatures, `lib/auth.ts` signatures, `app/actions.ts` signatures). If one is wrong, stop and ask.
- Do not run `npm install`, change `package.json` or `package-lock.json`, commit, or switch branches. Ask if you need a package.
- Read `AGENTS.md`: this Next.js version differs from older ones. Check `node_modules/next/dist/docs/` before you write Next.js code.
- Ask approach questions to Hayley in your own chat, one at a time. Explain the decision, the options, the trade-offs and your recommendation first.
- Done means: your tests pass (`npx vitest run <your folder>`) and `npx tsc --noEmit` shows no errors in your files.

## LOGIC stream

Owns: `lib/tournament/index.ts` (bodies only), `lib/tournament/*.ts` helpers you add, `lib/tournament/*.test.ts`.

## DATA stream

Owns: `lib/data/**` (bodies of `index.ts`, plus `schema.ts`, `db.ts` and tests), `drizzle.config.ts`, `drizzle/**` (migrations), `scripts/**` (migrate, seed).

## UI stream

Owns: `app/**` except `app/actions.ts`, `components/**`, `lib/auth.ts` (bodies only), `proxy.ts` or `middleware.ts` if needed.

## Integrator (main session)

Owns: `app/actions.ts`, the contract files, `package.json`, `docs/**`.
