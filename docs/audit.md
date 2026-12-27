# Chess Academy audit

## Scope and outcome

Inspected the application source, styles, data, server, scripts, dependency manifest and lockfile. Ran the test suite, lint, production build and dependency audit. Exercised the development app and locally served production build in a browser. Changes were targeted fixes; the visual design and feature set were retained.

The personal, local-first application is functional within the limits below. Public accounts and cloud synchronization remain future work. Live OpenAI responses could not be verified because no API key was configured.

## Architecture

- Routing, shared layout, board controls, pages, content and services have separate directories. The chess rules, engine, persistence and teacher client have identifiable boundaries.
- The largest page is the analysis screen, at approximately 130 lines. It combines UI orchestration with engine and history state. It is manageable today, though further growth would justify extracting an analysis hook.
- The Express teacher is separated from server-side engine verification. Storage operations are separated from the workspace provider and hook.
- Unreferenced Vite starter styles and assets remain in `src/App.css`, `src/index.css` and `src/assets`. They are not imported by the app. The workspace also contains an empty `Back-end` directory. No working features were removed.
- Removed the two direct TypeScript type dependencies from this JavaScript project. The test libraries now cover UI feedback and IndexedDB transactions. Some transitive packages remain required by the tooling.

## Verified functionality

| Area | Evidence and limits |
| --- | --- |
| Navigation | Opened all eight routes through the development navigation. Lesson URLs also rendered. Production deep links to analysis and a lesson were served successfully. |
| Board and play | Used square selection, coordinate entry and drag-and-drop. Stockfish replied to a move. Verified undo, restart, flip, a new game as Black and resignation. Automated rules tests cover legal and illegal moves. |
| Analysis | Browser Stockfish returned a score, best move and principal variation in development and production. Imported a PGN, navigated its move list, loaded a valid FEN and confirmed an invalid FEN produced an error. Evaluation history covers positions analyzed during the current session. |
| Lessons and progress | Marked a lesson complete in the production test origin, reloaded, and verified the completion and dashboard/progress counts. |
| Puzzles | Verified legal incorrect-move feedback and solution feedback. Tests confirm each supplied puzzle has a mating move. |
| Persistence | Changed a setting, reloaded and observed it persist. Verified live cross-tab preference updates and restored the original setting. Automated IndexedDB tests cover persistence and concurrent updates. |
| Games | Resigned a game and opened its saved PGN from Recent games. The finished PGN result tag now reflects the outcome. |
| Teacher | Verified the local guidance in the browser. Tested real server-side Stockfish separately. Mocked the OpenAI provider in handler tests to verify context, input validation, origin rejection, rate limiting and failure handling. No live provider call was made. |
| Design | Reviewed desktop and tablet screenshots and mobile layouts. Checked document width on every route at 375px and 768px. Verified the mobile navigation dialog at 320px, including Escape and focus restoration. No horizontal page overflow was observed in those checks. |

## Bugs fixed

1. Separate tabs could overwrite each other's workspace records. Writes now use an atomic IndexedDB read-modify-write transaction. BroadcastChannel updates other tabs, with focus refresh as a fallback.
2. A legal non-mating puzzle move produced an additional incorrect “legal move” error. It now reports the actual puzzle outcome.
3. Empty or header-only PGN input was accepted as a game. It is now rejected. Analysis input errors clear when editing, and input lengths are bounded.
4. Finished and resigned games exported a PGN result of `*`. Exports now carry the correct result.
5. The local teacher did not explain named legal moves, did not distinguish an offline server from an unconfigured one, and did not scroll new messages into view. These paths were corrected.
6. Analysis navigation controls remained enabled at history boundaries. They now disable appropriately. Engine failure status is clearer in Play.
7. Mobile navigation lacked keyboard dismissal and focus management. Added Escape, focus trapping and restoration, and scrolling for short screens.
8. The lesson breadcrumb incorrectly showed “Page”. Nested routes now retain the section label. Long chat text wraps.
9. Invalid engine FEN input could create an unused worker before validation. Validation now happens first.
10. Unknown production API paths could fall through to the SPA. They now return JSON with HTTP 404.
11. Development hot reload exposed context identity errors during edits. The context, provider and hook now live in separate modules with distinct filenames for macOS compatibility.

## Incomplete or limited

- Live AI generation needs an OpenAI key and a real provider smoke test. The local fallback supports a small set of concepts and named legal moves. Generated explanations can still contain errors even with verified engine context.
- Authentication, MongoDB Atlas, cloud sync and multi-user authorization are documented plans. They are not implemented. The personal teacher server has no authentication and should remain on loopback until hardened.
- Board keyboard interaction relies on coordinate entry as an alternative to drag and click. The library's individual squares do not provide a complete accessible keyboard grid.
- Courses contain twelve short text lessons and the puzzle library contains three mate-in-one positions. There are no graded lesson quizzes or larger tactical sequences.
- Analysis history is session-local and only includes explicitly visited/analyzed positions. Unfinished games are not saved. Local storage is browser-origin specific, subject to quota and deletion. Only the latest 100 completed games are retained.
- The high-contrast piece setting applies a visual filter to the classic pieces. It does not provide a separate piece set.
- The browser checks covered selected viewport sizes in one browser. Physical devices, other browsers, screen readers and long-running high-depth searches were not exhaustively tested.
- No Git repository was present at the inspected project root or frontend directory, so a Git diff and tracked-secret history could not be audited.

## Security and dependencies

- The API key is read server-side from the environment. The example environment file contains no key, and local environment files are ignored. A pattern scan of source, server, public and built files found no literal OpenAI-key-shaped strings. This is not a comprehensive secret or history audit.
- The teacher validates FEN and bounds request sizes and chat history. It has a local in-memory rate limiter and an origin hostname allowlist. Those controls are insufficient for public exposure. Add authentication, authorization, CSRF protection, distributed quotas and resource limits before deployment.
- `pnpm audit --json` reported zero known advisories for the updated lockfile at audit time. This does not prove the absence of vulnerabilities.
- Stockfish's GPL license is included with the worker. Review corresponding-source obligations before distribution.

## Checks

- `npm run test` — 18 tests passed across 6 files. Coverage includes chess rules, PGN results and validation, puzzles, local teacher, teacher handler with a mocked provider, IndexedDB transactions and real server-side Stockfish.
- `npm run lint` — passed.
- `npm run build` — passed. The latest build produced a roughly 425 KB JavaScript bundle before gzip and a separately served Stockfish WASM asset.
- Production smoke test — locally served routes, worker analysis, teacher fallback, lesson persistence, drag-and-drop, resignation and review succeeded.
- Fresh development startup and analysis showed no console warnings or errors. Temporary hot-reload errors occurred while restructuring the context and were addressed by splitting the modules.

Browser verification created puzzle attempts on the `127.0.0.1:5173` origin and test lesson/game records on the separate `127.0.0.1:3002` production-test origin. Existing records were not deleted. The preference changes were restored.

## Recommended next steps

1. Test the live OpenAI integration with a configured key and verify provider error and timeout behavior in a controlled environment.
2. Add browser regression tests for routing, play, FEN/PGN, persistence and mobile navigation to CI.
3. Improve the board's keyboard and screen-reader interaction and test with assistive technology.
4. Add backups or export before introducing accounts. Implement authenticated, authorized synchronization before public deployment.
5. Remove unused starter files after confirming they are no longer needed, and initialize version control if this directory is intended to be a repository.
