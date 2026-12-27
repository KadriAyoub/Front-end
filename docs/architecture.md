# Architecture and public-platform roadmap

## Current boundaries

React Router owns navigation. Page components compose shared controls and boards. The chess.js service validates moves and reconstructs game history. The browser engine service owns a worker per analysis request and terminates it on completion or cancellation. Scores use White's perspective.

The IndexedDB repository stores a personal workspace containing lesson identifiers, puzzle attempts, finished games, and settings. The workspace provider loads and saves that record. Browser storage failures are surfaced in the interface.

The teacher client sends a FEN, a question, and bounded chat history to the Express API when configured. The server validates the position, runs its own Stockfish analysis, and sends the verified context to OpenAI. The model is instructed to use legal moves and verified evaluations. Generated explanations can still contain mistakes and should be treated as instructional guidance. No API key is exposed to the client.

## Public accounts

The public version should introduce an authentication provider using OpenID Connect. The server should establish secure, HttpOnly, SameSite session cookies, validate sessions on every protected route, and enforce ownership of each workspace. Add CSRF protection for state-changing requests and explicit trusted origins. Keep anonymous local use available and offer a deliberate migration when a user signs in.

Use MongoDB Atlas collections for users, workspaces, lesson completions, puzzle attempts, and games. Index user ownership and timestamps. Store unique event IDs for attempts and games. Enforce unique user/course/lesson keys for completion. Use least-privilege database credentials and a private network connection.

## Synchronization

Introduce a repository interface with local and authenticated remote implementations. Add an IndexedDB outbox of changes with stable event IDs and a last-synced revision. The server should accept idempotent batches and return a new revision plus changes since the previous one. Merge lesson completion as a set and deduplicate attempts and games by ID. Resolve preference conflicts by revision. Keep failed writes in the outbox for retry and expose sync status.

## Deployment

Build the SPA in CI and run the Express server behind a TLS reverse proxy. Serve the SPA fallback for application routes while reserving `/api` for API responses. Serve WASM as `application/wasm` and cache versioned assets. Configure secrets in the deployment environment and restrict allowed origins. The included server binds to loopback by default.

Before public exposure, add authentication, per-user quotas, distributed rate limiting, request timeouts, resource limits, observability, and a shared job queue for engine work. The current in-memory rate limiter and single engine slot are intended for personal use. Add backups, retention policies, privacy controls, and integration tests for authorization and synchronization.
