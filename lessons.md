# 绿茵青春物语（football-academy）— Project Lessons & Guardrails

1. **Strict TypeScript & Build Gate**: Every phase MUST pass `npm test` (`vitest run`) and `npm run build` (`tsc --noEmit && vite build`) with zero errors.
2. **Relative Asset Paths**: Keep `vite.config.ts` with `base: './'` so `./assets/...` resolves cleanly in Web, Windows launcher, and future Capacitor builds.
3. **Graceful Art Fallback**: Every character portrait, CG, background, player avatar, and 2.5D facility sprite MUST gracefully fall back (e.g., `<expr>` -> `normal` -> clean inline SVG/styled silhouette) with zero broken `<img>` icons.
4. **Core Gameplay Invariants (Never Violate)**:
   - **Hidden SSR Protagonist `华堂堂`**: When protagonist name (trimmed) === `'华堂堂'`, automatically transform into hidden SSR all-around leader (`allPositionMastery: true`, all positions 100% effective) with built-in traits `goal_machine` (99% probability of scoring >= 1 goal per played match) and `true_leader` (all opposing players' 6 stats reduced by 10%). **NEVER** show any UI hint/placeholder mentioning `华堂堂`.
   - **Recruit Boundary**: Winning a `practice` match yields training points, funds, EXP, and item drops ONLY — `pendingRecruit` MUST be `null` (NO recruiting). Winning any official tournament match (`school_league`, `city_cup`, `national_cup`, `world_cup`) triggers 3-choose-1 post-match recruitment (`roster` cap = 28).
   - **3-Year × 52-Week Calendar (156 Weeks)**: Includes Chinese high school milestones (military training, midterm/final academic redline with 1-week suspension, winter/summer camps, graduation dual endings).
5. **Four-Layer Architecture**: Strict unidirectional dependency `src/data` -> `src/engine` (pure TS, no React/DOM) -> `src/renderer` -> `src/components` / `src/App.tsx`.
6. **Backward-Compatible Saves**: `saveManager.ts` must always hydrate older saves cleanly via `migrateGameState`.
7. **Codex Sandbox Execution Rule**: Inside the Codex Windows sandbox, `esbuild` child-process spawn fails with `spawn EPERM` when running `vitest` or `vite build`. Codex should run `npx tsc --noEmit` for type verification and skip `npm test` / `npm run build`; the host Agent runs `npm test` and `npm run build` immediately after handoff.
