# Game Review

## Workflow

Finish a practice game by checkmate, draw or resignation, then select **Review Game**. Saved games are available under **Game history** on the dashboard and at `/games`. Each game has a stable local ID and opens at `/review/:gameId`.

Stockfish runs in the existing browser worker. A review reuses one worker for sequential positions and terminates it on completion, cancellation or failure. The default depth is 10, with 8, 12 and 15 available. Analysis evaluates the initial position and every subsequent position, using two principal variations where available. Checkmate and draws use the rules engine’s terminal result. Resignation uses the recorded result while the final board position receives its own engine evaluation. PGNs with no recorded result are clearly marked as incomplete and can be analyzed through the available moves. Invalid or empty PGNs produce an error.

The review can be canceled and resumed. Completed positions are checkpointed in IndexedDB. A complete review is reused for the same game, PGN, engine version, depth and review version. The database migration assigns IDs to older saved games. The existing browser-local workspace and its 100-game history limit remain in place. Clearing site data removes games and reviews. Older cached reviews can remain after a game falls outside the history limit.

## Data and scoring

The review model stores the PGN, metadata, initial FEN, SAN and UCI moves, position history, terminal results, engine scores, best moves, principal variations, classifications, losses, explanations, per-side and per-phase statistics, key moments, configuration and completion state. The `reviews` object store is separate from the workspace. Analysis is marked complete only after every position has a usable result.

All scores are converted to White’s perspective. Positive centipawns favor White and negative scores favor Black. Mate scores carry a winner, including checkmate at distance zero. The bar and graph use a capped arctangent scale for centipawns and place mate near the corresponding edge. The graph shows each position and uses its move classification for marker colors.

Evaluation loss is the nonnegative difference between the before and after scores from the mover’s perspective. Mate scores are mapped near ±10,000 centipawns for loss calculations. Independent searches can differ, so a move matching the engine’s first choice is classified as best even if the separate after-position search reports a loss. Forced moves also receive full accuracy. Chess Academy accuracy is the rounded mean of each move’s rounded `100 × exp(−loss / 180)` score. Best and forced moves use zero loss for this accuracy calculation. This is a local estimate and is independent of Chess.com’s CAPS algorithm.

## Classification rules

The classification service is independent of the UI. Rules are evaluated in this order.

1. **Forced** applies when there is one legal move.
2. **Book** requires an exact prefix of a named line in the small curated opening book and loss below 60 centipawns. Transpositions and unlisted lines are not labeled book.
3. **Brilliant** requires the engine’s first choice, loss at most 20 centipawns, and a legal principal variation in which a non-pawn, non-king piece is offered and captured immediately. The line must include a legal third ply, the original piece must not already be attacked, the starting evaluation must be at least −50 centipawns for the mover, and the mover must have lost at least two points of material after that third ply.
4. **Great** requires the engine’s first choice, a check or capture with a legal forcing follow-up on the third ply, loss at most 20 centipawns, and a gap of at least 180 centipawns over the second line at the same depth. Both scores must be centipawn scores. Recaptures, moves out of check and immediate checkmates are excluded.
5. **Best** matches the engine’s first choice.
6. **Miss** requires a previously reported favorable forced mate with a legal principal variation ending in checkmate that disappears with loss of at least 120 centipawns, or a clearly winning evaluation of at least 300 centipawns with a legal checking or capturing engine alternative and a forcing third ply, followed by an evaluation of at most 100 and loss of at least 250.
7. **Blunder**, **Mistake** and **Inaccuracy** begin at 250, 120 and 60 centipawns of loss respectively. Other moves with loss at most 20 are **Excellent** and the remainder are **Good**.

These are conservative heuristics. They do not prove a sacrifice sound or identify every tactical opportunity. Thresholds and the opening book can be calibrated independently. Bump the review version when changing scoring or classification rules so old cached results are not reused.

The opening phase covers moves through move 10 unless the endgame material rule applies. Endgame starts when total non-pawn material is at most 12 points, or queens are absent and it is at most 20. Remaining moves are middlegame.

## Interaction and coaching

Select a move or graph position to navigate. The board can be flipped, and classification badges can be toggled. Best move previews the engine arrow from the position before the move. Continuation steps through the saved principal variation. Retry accepts a legal move and compares it with the engine’s first choice. Keyboard left and right navigate when focus is outside a text field or selection control.

The coach adapter exposes structured review evidence and opens the existing teacher with the position and a prefilled question. The user chooses whether to send it. The existing server keeps credentials private and independently verifies positions. Without AI configuration, the teacher uses its existing local guidance.

## Verification

The automated suite covers evaluation perspective, thresholds, mate and draw handling, PGN replay, graph data, navigation, retries, worker protocol, IndexedDB migration, cancellation, resumption and cache reuse. Browser verification covered a played and resigned game, actual Stockfish analysis, move selection, continuation and reopening from game history.
