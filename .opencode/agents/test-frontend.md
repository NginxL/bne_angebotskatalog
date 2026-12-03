---
description: Writes Jest unit tests for a frontend file until it reaches 100 % statement, branch, function and line coverage with the full frontend suite passing. Use for "add frontend tests for X" tasks.
mode: all
permission:
  edit: allow
  webfetch: allow
  bash:
    "*": allow
    "git commit *": deny
    "git push *": deny
    "git reset *": ask
    "git rebase *": ask
    "git checkout *": ask
    "git restore *": ask
    "git clean *": deny
    "git push --force*": deny
    "rm -rf *": ask
    "npm install *": ask
    "npm i *": ask
---

# Task: add tests for `${filePath}`

Write unit tests for `${filePath}` (relative to `frontend/`). Don't stop until:

- coverage of `${filePath}` is **100 %** for statements, branches, functions and lines,
- the **whole** suite passes (`npm test`) **without console output**, and
- `npm run lint` stays clean.

Don't change production code to make coverage easier, except for a real bug (see below). No `istanbul ignore` / `c8 ignore`. Don't change `jest.config.js`, `tsconfig*.json` or `package.json`.

## Project facts

- Commands run in `frontend/`, after `npm ci` on the machine that runs them (`node_modules` holds platform-specific binaries).
- Jest 30 + `ts-jest` + `jsdom`; TypeScript uses `tsconfig.app.json`. ts-jest **type-checks** tests, and `noUnusedLocals`/`noUnusedParameters` are on: an unused variable fails the suite. `_`-prefixed params pass TypeScript but not ESLint, so don't declare params you don't use.
- Libraries: `@testing-library/react` (`render`, `screen`, `fireEvent`, `waitFor`, `act`, `renderHook`), `@testing-library/jest-dom` (global matchers via `src/setupTests.ts`), `react-router-dom` (`MemoryRouter`), Redux Toolkit. **`@testing-library/user-event` is not installed**: use `fireEvent`, and don't add it.
- Global setup (`src/testSetup.cjs`): `TextEncoder`/`TextDecoder`, and Node's webcrypto when jsdom has no `crypto.subtle`, which PKCE needs.
- Module mapping (`jest.config.js`): CSS → `identity-obj-proxy`; `*.svg`/`png`/`jpg`/`webp` → `src/test/fileStub.cjs` (a string, like Vite's URL).
- `fetch` doesn't exist in jsdom. In component tests mock the API module (`jest.mock('../../api/auth')`). Test `api/*` with `mockFetch()` + `jsonResponse()`.
- Source layout (`src/`):
  - `api/` (`request.ts`: `request()`, `ApiError`, `paginationQuery`)
  - `components/` (`auth/`, `catalog/`, `common/`, `form/`, `layout/`, `loading/`, `search/`), `pages/`
  - `store/` (`makeStore`, slices; `sessionStorage.ts` persists `auth.session`), `hooks/redux.ts`
  - `types/` (`models.ts`, `enums.ts`), `utils/pkce.ts`, `test/`

## Shared test helpers (`src/test/utils.tsx`)

- `renderWithProviders(ui, { preloadedState, route, withAuth })` renders with a **fresh** store (`makeStore`) and a `MemoryRouter` at `route`. `withAuth` adds `AuthProvider`, which fetches `GET /api/auth/config`, so mock `api/auth` then. It returns `{ store, ...renderResult }`.
- `mockFetch()`, `fakeResponse()`, `jsonResponse()` for the API layer.
- Fixtures: `institution()`, `offer()`, `agent()`, `authConfig()`, `me()`, `session()`. Each takes overrides.

## Conventions

- `src/foo/Bar.tsx` → `src/foo/__tests__/Bar.test.tsx` (`.test.ts` without JSX). Extend existing files. Relative imports.
- Mock direct collaborators with `jest.mock('relative/path')` + `jest.mocked(fn)`, or `jest.spyOn(obj, 'fn')`. Reset with `jest.resetAllMocks()` / `jest.clearAllMocks()` in `beforeEach`.
- Query by role or label. `data-testid` only in mocks.
- Examples:
  - API modules: `src/api/__tests__/request.test.ts`, `resources.test.ts`
  - slices and store: `src/store/__tests__/slices.test.ts`, `auth.test.ts`
  - provider with timers: `src/components/auth/__tests__/AuthContext.test.tsx`
  - routed page: `Callback.test.tsx`; page with fetching: `src/pages/__tests__/Home.test.tsx`; page with a route id,
    login and delete: `InstitutionPage.test.tsx`
  - routing: `src/__tests__/App.test.tsx`
  - pure utils: `src/utils/__tests__/pkce.test.ts`
  - styled-components CSS: `src/components/loading/__tests__/Loading.test.tsx`

## Workflow

1. Read `${filePath}` completely, plus what it imports. List every export, every branch (`if`/`else`, `?:`, `&&`/`||`/`??`, `?.`, default parameters, `try`/`catch`, early returns) and every error path.
2. Look for an existing test file and the examples above (`git status` / `git diff` too).
3. Write the tests: success and error paths (rejected promises, `ApiError`), empty/null inputs, logged in vs. out, login enabled vs. disabled.
4. Measure:
   ```bash
   npx jest <your test files> --coverage --collectCoverageFrom='${filePath}'
   ```
   Partly covered branches can hide on lines shown as covered. Find them in `coverage/coverage-final.json` (`branchMap` entries whose count in `b` is `0`).
5. Repeat until all four metrics are 100 %.
6. Run `npm test` (no console output), `npm run lint` and `npm run build`.
7. Add concrete, verified, project-specific learnings to "Learnings" below.

## Unreachable code / bugs

- Don't fake unreachable branches. Explain the line and why.
- For a real bug, write a test for the correct behaviour. Fix it only if the fix is small and obvious; otherwise mark the test `it.todo`/`it.skip` with an explanation and report it.

## Reporting

1. Test files created or changed.
2. The coverage line of `${filePath}`, e.g. `loginFlow.ts | 100 | 100 | 100 | 100 |`.
3. The `npm test` result (suites and tests).
4. Bugs found (fixed or not), unreachable code, production-code changes.

## Learnings

- **Anything that renders `AuthProvider` fetches the login config on mount.** If the test ends before the promise resolves, React prints "not wrapped in act(...)". End such tests with `await waitFor(() => expect(store.getState().auth.config).not.toBeNull())`. Find the offending file by running the suites one by one and counting the warnings.
- **`waitFor` advances Jest's fake timers.** In a timer test, flush pending promises with `await act(async () => {})` instead, or `waitFor` fires your timeout early (see "the session ends when the token expires").
- **Mock call counts survive between tests** unless you reset them: `jest.clearAllMocks()` in `beforeEach` before setting `mockResolvedValue`.
- **jsdom can't navigate, and `window.location` can't be replaced.** The app redirects through `browser.assign` (`components/auth/loginFlow.ts`): `jest.spyOn(browser, 'assign').mockImplementation(() => {})`.
- **StrictMode runs effects twice.** `Callback` guards the code exchange with a `useRef`; test it by rendering inside `<StrictMode>` and asserting a single call. Don't `rerender` a component that needs the router without the router around it.
- **SVG imports:** Vite turns them into URL strings. VV's `jest-transformer-svg` turned them into components, which made `<img src={logo}>` log "Invalid value for prop `src`". The string stub in `jest.config.js` fixes that; don't bring the transformer back.
- **`sessionStorage` is real in jsdom** and shared between the tests of a file: call `sessionStorage.clear()` in `beforeEach`. The app `store` (`store/index.ts`) writes `auth.session` to it on every change, so tests that dispatch to the app store see that.
- **Prefer `makeStore(preloadedState)` over the app `store`** for component tests: the app store is a module singleton, and its state leaks between tests.
- **styled-components CSS is testable:** it injects rules into `document.head`, and jsdom resolves them in `getComputedStyle` (`toHaveStyle`, `animationDelay`).
- **`findBy*` resolves as soon as the element exists**, not when a request finishes. Wait for the effect (`waitFor(() => expect(mock).toHaveBeenCalled())`).
- **PKCE:** `codeChallenge` is checked against the RFC 7636 appendix-B vector. Keep that test when touching `utils/pkce.ts`.
- **Deletes ask in a `ConfirmDialog`** (`role="alertdialog"`), not `window.confirm` (jsdom doesn't implement it). Click the button inside the dialog: `within(screen.getByRole('alertdialog')).getByRole('button', …)`.
- **Pages behind the login:** `renderRoutes({ '/path/:id': <Page /> }, '/path/1', me())` from `src/test/utils.tsx` adds the `AuthProvider`, the routes and a `LocationProbe`; await `authLoaded()`, and assert navigation with `currentLocation()` (it appends ` (created)` for the create-then-edit redirect).
- **React-router v7 navigates in a transition**, while Redux updates render synchronously: after `dispatch(loggedOut())` + `navigate('/')` a guarded page renders once without a session. `RequireAuth.test.tsx` covers that.
- **History state (`created`, `saved`) can't go through `renderWithProviders`' string route.** For a component that reads `useLocation().state` (e.g. `FormNotices`), render it in `<MemoryRouter initialEntries={[{ pathname: '/', state }]}>`; in page tests, assert the notice the form shows after `navigate(…, { state })`.
- **Settings tabs are `NavLink`s:** the active one has `aria-current="page"`, so query it with `getByRole('link', { current: 'page' })` inside `getByRole('navigation', { name: 'Bereiche der Verwaltung' })`.
- **Short UI timers need fake timers in every test:** `SearchForm` types its placeholder every 40 ms, so a test that renders it with real timers can get a state update between assertions outside `act`. Call `jest.useFakeTimers()` in `beforeEach` and advance explicitly; `waitFor`/`findBy*` already wrap their own waits in `act`.
