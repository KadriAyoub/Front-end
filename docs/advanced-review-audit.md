# Advanced Game Review validation audit

## Scope and method

The existing review screen and design were preserved. The audit used the application’s Stockfish 19 lite single-thread WASM worker in the in-app browser, at depth 8 for the complete historical corpus. Each PGN was replayed through chess.js. The harness compared each engine score with its raw UCI output, checked move and position association, validated best-move legality, recomputed mover loss and side accuracy, checked graph indices, and tested retry answers.

The fixtures are historical game scores from [PGN Mentor](https://www.pgnmentor.com/files.html). They are normalized through chess.js without annotations. The fixture file records the source URL and move characteristics. The decisive nonterminal score alone does not establish how the game ended. A separate browser test explicitly used the application’s Resign action.

| Game | Plies | Positions | Coverage | White / Black accuracy |
| --- | ---: | ---: | --- | --- |
| [Staunton–Brodie, 1851](https://www.pgnmentor.com/events/London1851.pgn) | 29 | 30 | Checkmate, castling | 94% / 70% |
| [Williams–Loewenthal, 1851](https://www.pgnmentor.com/events/London1851.pgn) | 24 | 25 | Decisive nonterminal final position | 87% / 92% |
| [Szen–Horwitz, 1851](https://www.pgnmentor.com/events/London1851.pgn) | 75 | 76 | Castling, en passant, promotion | 91% / 88% |
| [Capablanca–Alekhine, 1927, game 11](https://www.pgnmentor.com/events/WorldChamp1927.pgn) | 132 | 133 | Promotion, decisive game, 66 moves | 92% / 95% |
| [Alekhine–Capablanca, 1927, game 22](https://www.pgnmentor.com/events/WorldChamp1927.pgn) | 172 | 173 | Long agreed draw, 86 moves | 97% / 97% |
| [Steinitz–Lasker, 1894, game 12](https://www.pgnmentor.com/events/WorldChamp1894.pgn) | 96 | 97 | Threefold repetition | 95% / 96% |
| [Korchnoi–Karpov, 1978, game 5](https://www.pgnmentor.com/events/WorldChamp1978.pgn) | 247 | 248 | Stalemate, 124 moves | 95% / 95% |

The final run covered **775 moves, 782 positions and 779 Stockfish searches**. Terminal positions use the rules result. The results are depth-dependent estimates and may vary with engine version or settings. Raw evidence is in [review-audit-results.json](review-audit-results.json).

## Tested and passed

- All seven PGNs completed with no recorded perspective or validation errors. The harness compared both colors’ normalized scores against the worker’s raw UCI scores.
- Every available best move was checked for legality. Move classification and graph point indices were checked against the corresponding ply and mover. Both sides’ accuracy was independently recomputed from the documented formula.
- The graph contained one point per position. Clicking its midpoint in the UI selected position 15 of 29 and displayed the corresponding move and evaluation. Selecting the last position displayed the checkmating move and +M0.
- The vertical bar changed with navigation. A best-move preview rendered an arrow in the board SVG. The underlying best moves were legal in the corpus checks.
- The harness checked correct and incorrect retry answers for 25 mistake, miss or blunder positions. Browser checks opened retry for both a mistake and a blunder. All 64 rendered squares matched the settled pre-blunder position. The correct answer produced confirmation and a legal incorrect answer produced retry feedback.
- The browser completed a new practice game after resignation and opened its review. A full browser refresh reopened a saved review. Changing depth selected a separate cache entry.
- Cancellation after three saved positions resumed to completion. A subsequent cache read did not invoke the engine. The browser also paused and resumed a long review at depth 10.
- The final worker instrumentation recorded nine workers created, nine terminated, zero active at the end, and a peak of one. Seven full-game runs used one worker each. The remaining two belonged to the cancellation and resumption test.
- **46 automated tests passed** across 10 files. Lint and the production build passed.

## Tested and failed before fixes

| Finding | Evidence | Correction |
| --- | --- | --- |
| Excessive worker creation | Baseline created 807 workers for the corpus and cancellation test, with peak concurrency one. | Reuse a sequential worker per review and terminate it on completion, failure or cancellation. |
| Overbroad Great labels | The baseline labeled a one-ply mate and several routine captures Great. | Require a legal forcing follow-up and comparable same-depth centipawn lines. Exclude recaptures, moves out of check and immediate mate. |
| Weak special-label evidence | The original Brilliant and Miss checks could accept short or unverified variations. | Require additional legal line evidence and conservative score conditions. Missed mate requires a variation that actually ends in mate. |
| Premature repetition termination | The 1894 game reached a claimable repetition at ply 95 and continued to ply 96. The baseline skipped engine analysis at ply 95. | Apply terminal scoring to the recorded final position only. A regression test covers this PGN. |
| Conflicting retry feedback | A legal but incorrect coordinate answer also displayed an invalid-move error. | Let the retry feedback handle rejected legal coordinates. Browser and component tests passed after the fix. |

The [baseline results](review-audit-baseline.json) capture the original behavior. The final corpus run used 12 seconds of browser-measured elapsed time versus 87 seconds for the baseline. These are single runs, not controlled benchmarks. The review version was raised to 4 to invalidate earlier classifications and terminal handling.

## Not tested

- No heap profiler or long-duration repeated-navigation soak was used. Worker termination was counted, which does not prove the absence of every JavaScript or WASM memory leak.
- The complete corpus was analyzed at depth 8. Depth 10 was exercised in the UI, including one resumed long game. Depths 12 and 15 were not exhaustively tested on this corpus.
- Browser graph clicks were sampled at the midpoint and endpoint navigation was checked. Every point’s mapping was checked at the data level, and all points were not individually clicked.
- The corpus did not produce a Brilliant classification. Its positive and negative cases are covered by deterministic unit tests. No claim of real-game Brilliant accuracy is made.
- Other browsers, devices, multi-tab simultaneous analysis, storage quota exhaustion and extended background-tab suspension were not profiled.

## Remaining limitations

Stockfish’s finite-depth evaluations can change with depth. Independent position searches can disagree, and the accuracy metric is a local estimate. The tightened Great, Brilliant and Miss rules remain heuristics. A legal principal variation does not prove a sacrifice sound or a tactic uniquely best. The remaining Great and Miss examples in the corpus satisfy the implemented criteria and merit deeper human review.

Simultaneous tabs can still analyze the same game independently. The cache protects completed checkpoints, but there is no cross-tab analysis lock. Higher-depth long games can take substantially longer and may hit the per-search timeout.

## Reproduce

Run `npm run audit:review` and open `http://127.0.0.1:5174/tests/audit/review.html` in a browser. Select **Run real-game audit**. The local development server writes the results to `docs/review-audit-results.json`. The harness seeds historical games in the test origin’s IndexedDB and provides review links for UI checks. It is not included in the production build.

Run `npm run test`, `npm run lint` and `npm run build` for the standard checks. The harness and fixture data are under `tests/audit` and `tests/fixtures`.
