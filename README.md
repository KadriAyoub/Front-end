# Chess Academy

A personal chess learning studio built with React, Vite, chess.js, React Chessboard, Stockfish, and IndexedDB. The interface works locally without an AI API key.

## Run locally

Use Node.js 22.12 or newer and pnpm.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the Vite URL printed in the terminal. The development command starts Vite and the optional Express teacher server on loopback port 3001. Vite proxies `/api` to that server.

To enable AI explanations, copy `.env.example` to `.env` and set `OPENAI_API_KEY` on the server. Restart the development command after editing it. The key is never sent to the browser. Without a key, the teacher provides local guidance and concept explanations.

## Features

- Dashboard with a daily rotating puzzle, current lesson, progress, quick actions, and recent games
- Three courses with twelve lessons and locally saved completion
- Play as White or Black against Stockfish, with legal moves, undo, restart, orientation, and resignation
- Game Review with local full-game Stockfish analysis, evaluation graph, classifications, retries and saved reports
- Position analysis with FEN and PGN import, move navigation, adjustable depth, evaluation, best move, and principal variation
- Three verified mate-in-one puzzles with hints and accuracy tracking
- Position-aware teacher chat with optional server-side OpenAI integration
- Local progress charts and board, piece, sound, and spacing preferences

The board supports dragging, selecting squares, and coordinate entry. Promotions default to a queen; coordinate entry also accepts a promotion suffix such as `e7e8n`.

## Checks and production

```sh
pnpm test
pnpm lint
pnpm build
pnpm start
```

The production server serves the built SPA and teacher API on port 3001 by default. Set `TEACHER_PORT` and `TEACHER_HOST` as needed. The default host is loopback. Keep secrets in server environment variables. Public deployment requires the additional security work described in [the architecture document](docs/architecture.md).

## Project structure

```text
src/
  components/       Layout, shared controls, interactive board
  pages/            Routed application screens
  data/             Courses and verified puzzle positions
  services/
    chess/          Rules, game history, sound
    engine/         Browser Stockfish UCI service
    ai/             Teacher client and local guidance
    storage/        IndexedDB repository and workspace state
  styles/           Global design tokens
public/engines/     Stockfish lite single-thread worker, WASM, license
server/             Express teacher API and server-side verification
scripts/            Development launcher and engine asset sync
tests/              Chess, content, and engine tests
docs/               Architecture and public-platform roadmap
```

See [Game Review](docs/game-review.md) for scoring, caching and interaction details.
See [PGN import](docs/pgn-import.md) for the import workflow and acceptance tests.

## Engine and data

The browser uses the Stockfish 19 lite single-threaded WASM build. The engine runs in a Web Worker and does not require cross-origin isolation. The build script synchronizes the worker and WASM from the pinned dependency. If upgrading the engine, update the filenames in the sync script and engine service together.

Stockfish is distributed under GPLv3. Its license is included in `public/engines/Stockfish-LICENSE.txt`. Corresponding upstream source and build instructions are available at [Stockfish.js](https://github.com/nmrugg/stockfish.js) and [Stockfish](https://github.com/official-stockfish/Stockfish). Review license obligations before distributing builds.

Progress is stored in the current browser's IndexedDB. It is device- and origin-specific. Clearing browser site data removes it. Finished games are recorded on checkmate, draw, or resignation. Unfinished games are not saved.
