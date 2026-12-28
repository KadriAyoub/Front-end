# PGN import and full Game Review

## Workflow

Open **Import Game** from the dashboard, Game History or Position Analysis. Choose a local .pgn file or paste text and select **Load Game**. The preview shows names, ratings when supplied, date, result, event, opening and move count. Select the games to import, then choose **Analyze & Review Game**. Analysis runs locally with the existing Stockfish worker. The progress indicator counts saved positions. Cancel pauses analysis and Resume continues from the last saved position. After all selected games finish, the first review opens at its normal /review/:gameId route. The other games are available in Game History.

Files are read in the browser and are limited to 5 MB. No PGN is sent to the teacher server. A missing or asterisk result is marked incomplete, and the available moves can still be reviewed. A decisive result on a nonterminal board is accepted for resignations and time losses. The importer reports line and column for invalid notation, illegal moves, inconsistent move numbers or contradictory results.

## Why the workflow was missing

Position Analysis could load a PGN into a temporary board. Game Review required a game ID in the local workspace and loaded its analysis from the review cache. There was no import screen that created a workspace record and started the full review pipeline.

## Implementation

- src/services/pgn/parse.js tokenizes PGN, validates and replays the main line with chess.js, and preserves the original game text and headers. Comments, numeric annotations and nested variations are retained in the stored PGN. Variations are not analyzed or legality-checked.
- src/services/storage/gameRecords.js creates the shared practice/import record. WorkspaceContext saves selected imports in one IndexedDB workspace transaction. Imports carry a source marker, original metadata and completion status.
- src/pages/ImportGame.jsx provides local upload, paste, preview, selection, progress and cancellation. Exact PGN duplicates reuse an existing record and its compatible cache.
- src/services/review/model.js uses the shared parser to build the existing review model. The existing review/cache.js service evaluates positions using Stockfish, checkpoints results in the reviews object store, and computes the existing classifications and statistics. The normal Review page renders the board, evaluation bar, graph, move list, summary, key moments, retry and continuation.
- App.jsx and AppLayout.jsx add the route and breadcrumb. Dashboard.jsx, Analysis.jsx and GameHistory.jsx expose the entry points. Dashboard.module.css handles long history names, and Review.jsx identifies imported players.

The cache key includes game ID, engine version, depth and review version. PGN equality is checked before reuse. A new depth gets a separate cache entry. Browser site data controls persistence and can be cleared by the user.

## Verification

The Chess.com API export request returned HTTP 403, so an authentic Chess.com export was not independently verified. tests/fixtures/chesscom-style.pgn is a synthetic standards-compliant example with Chess.com-style clock comments, ratings, a resignation result, annotations and a variation. Historical PGN Mentor game scores in tests/fixtures/review-games.json provide additional real-game coverage.

- The regular automated suite covers parsing, metadata, invalid input, incomplete games, multi-game files, special moves, persistence and shared review-cache integration. The cache unit test uses an explicitly mocked engine.
- The opt-in Stockfish suite runs the production UCI client against the installed real Stockfish WASM engine through a Node transport. It verifies cancellation and resumption, legal best moves, cache reuse, and complete 75-ply and 132-ply historical reviews.
- The local headless Chrome acceptance test uploads the synthetic file, checks its preview, runs the browser Stockfish worker, checks graph and move navigation, refreshes and reopens the review, restarts Chrome with the same profile, and checks cache reuse. It also pastes a checkmate PGN, checks retry board restoration, best-move preview, keyboard navigation and mobile overflow.
- Lint and the production build pass.

## Reproduce

From Front-end, run the following commands.

~~~sh
npm test
npm run lint
npm run build
RUN_STOCKFISH_TESTS=1 npm test -- tests/pgn-import-stockfish.test.js
node scripts/test-pgn-import-browser.js
~~~

The browser test requires Chrome at the default macOS path or a path supplied through CHROME_PATH. It uses a temporary browser profile and a local Vite server on port 5176. The opt-in engine tests are skipped in the regular suite.

## Remaining limitations

- Verify a user-exported Chess.com PGN when one is available. The synthetic fixture cannot establish compatibility with every Chess.com export variation.
- The parser validates the main line and balances variation parentheses. It retains variation contents without verifying their moves. It requires standard SAN and consistent move numbers.
- Imports and reviews use browser-local IndexedDB. Clearing site data removes them. Browser quota or storage failures can prevent saving. The workspace stores game records together, so very large libraries may need a future storage migration.
- Analysis runs sequentially. Higher depths and long batches can take time. Concurrent tabs can independently start analysis for the same game.
