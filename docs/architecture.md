# Audipro technical architecture

This repository is a demo/prototype system with three executable components:

1. **Native iOS app (`Fablet/`)**
   - SwiftUI app with two runtime modes:
     - **Demo mode**: local repository, no cloud calls, queued-only creations.
     - **Live mode**: Convex subscriptions/mutations with Auth0-backed identity.
   - Reads public runtime config from bundled `FabletConfig.plist` and `Auth0.plist`.
   - Never embeds worker or storage secrets.

2. **Convex backend (`convex/`)**
   - Owns the production record lifecycle and lease-based worker queue.
   - Worker HTTP API at `/worker/*` validates auth, payload shape, and lease state.
   - Worker completion is accepted only after:
     - key-prefix/path checks
     - object existence/non-empty HEAD checks via private R2 credentials
     - transactionally rechecked lease + state mutation
   - `recoverExpired` cron requeues once, then fails timed-out jobs.

3. **Python worker (`worker/`)**
   - Polls backend queue, renews lease, performs scripted generation pipeline, uploads outputs.
   - Stops publication when lease cannot be confirmed.
   - Keeps provider/storage details internal and reports safe failure messages.

## Data flow summary

1. App creates production (`queued`).
2. Worker claims queued job and receives lease token.
3. Worker reports progress milestones and heartbeats.
4. Worker uploads `productions/<id>/master.mp3` and `productions/<id>/cover.webp`.
5. Backend verifies assets and atomically marks production `completed`.
6. App requests signed playback URLs from backend.

## Reliability boundaries

- Queue ownership is enforced by lease hash and expiry.
- Completion is idempotent only for identical manifest + completing lease.
- R2 object immutability is **not guaranteed** by this contract; see backend README for constraints.
- Worker and backend both enforce request-size and input validation, including UTF-16 prompt limits.

## Validation and reproducibility

- Backend: `npm ci && npm run typecheck && npm test` in `convex/`.
- Worker: `python -m pip install -r requirements.txt && python -m unittest -v test_worker` in `worker/`.
- CI (`.github/workflows/ci.yml`) runs those checks on Linux with Node 22 + Python 3.11.
- iOS build/test remains a manual Xcode validation step due signing/simulator constraints.
