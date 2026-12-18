# Audipro

**A prompt-to-audiobook production prototype.**

Audipro explores the product path from a narrative prompt in the native Fablet iOS client to a queued, worker-driven audio pipeline and private playback. The value proposition is coordinated production: submit one prompt, track progress, inspect the resulting record, and—after a configured live deployment—access privately stored media without exposing storage credentials to the app.

The current client accepts a narrative prompt, not a manuscript file upload. The repository demonstrates the production contract and local interface; it does not claim a verified end-to-end production service.

## Validation status

- **Backend and worker tests:** checked-in unit/type checks cover the queue contract, lease handling, validation, and worker behavior with local mocks.
- **iOS coverage:** XCTest/XCUITest targets are included, but full package resolution, compilation, signing, and test execution require a Mac with full Xcode and were not verified during repository assembly.
- **Demo mode:** creates local, queued-only records and does **not** process jobs or provide generated playback.
- **Not verified here:** real provider calls, a deployed Convex/Auth0 environment, object storage, signed playback, end-to-end worker publication, or physical-device audio behavior.

## System flow

```mermaid
flowchart LR
    Fablet[Fablet iOS app] -->|submit narrative prompt + authenticated identity| Convex[Convex queue]
    Convex -->|lease one job + heartbeat| Worker[Python production worker]
    Worker -->|progress + completion manifest| Convex
    Worker -->|MP3 + cover| Storage[(Private object storage)]
    Convex -->|verify completion + issue signed URLs| Fablet
    Storage -->|signed GET playback| Fablet
```

1. Fablet submits a narrative prompt and creates a production record through Convex in live mode.
2. Convex owns the queue and leases one job at a time to the worker.
3. The worker generates narration, assembles MP3 audio, creates a cover, and uploads private objects.
4. Convex checks the completion manifest and object presence before publishing a completed record.
5. Fablet requests short-lived playback URLs; credentials and URLs remain outside the source bundle.

## Repository components

- **[Fablet iOS client](Fablet.xcodeproj):** SwiftUI interface with local Demo mode and an Auth0-backed Convex live mode.
- **[Convex backend](convex/README.md):** production lifecycle, validation, authenticated access, worker leases, completion checks, and signed playback.
- **[Python worker](worker/README.md):** research/writing/narration pipeline, FFmpeg assembly, progress reporting, and private storage uploads.
- **[Architecture notes](docs/architecture.md):** component boundaries, data flow, reliability constraints, and validation map.

## Production boundaries

The worker retrieves short Wikipedia extracts, asks an OpenAI-compatible model to draft narration, synthesizes speech, and assembles audio. It does **not** perform independent fact checking, editorial review, rights review, listening review, music, or sound effects. Generated content and titles can be inaccurate and require review before sharing.

Private storage is part of the design, but the current fixed-key storage contract does not guarantee immutable audio against a stale or compromised worker. Review the backend's [storage limitation](convex/README.md#important-storage-limitation) before any adversarial or multi-worker use.

## Run the validations

Backend:

```sh
cd convex
npm ci
npm run typecheck
npm test
```

Worker (requires Python 3.10+):

```sh
cd worker
python3 -m pip install -r requirements.txt
python3 -m unittest -v test_worker
```

The worker's FFmpeg test skips when FFmpeg or ffprobe is unavailable. These tests do not call external providers, deploy services, or validate storage credentials. CI runs the backend and worker checks on Linux with Node 22 and Python 3.11; see [the workflow](.github/workflows/ci.yml).

## Build the iOS app

Open [Fablet.xcodeproj](Fablet.xcodeproj) in **Xcode 16 or later**, select the shared **Fablet** scheme, and choose an iOS 17+ iPhone simulator on Apple silicon or a signed iPhone. Resolve Swift packages when prompted, then use Product → Build or Product → Test. The project uses Swift 5 language mode and filesystem-synchronized groups.

For a command-line test on a Mac with full Xcode:

```sh
xcodebuild -project Fablet.xcodeproj -scheme Fablet \
  -destination 'platform=iOS Simulator,name=iPhone 16' test
```

Use Demo mode with a blank deployment URL for local UI behavior. Demo creations are persisted locally and remain queued; do not treat them as proof of backend processing. A simulator cannot validate background playback, lock-screen controls, audio interruptions, device routing, signing, or device-lock behavior.

## Configuration and signing

Public app settings are entered in the **Fablet target → Build Settings**:

| Build setting               | Meaning                                                          |
| --------------------------- | ---------------------------------------------------------------- |
| `CONVEX_DEPLOYMENT_URL`     | HTTPS Convex deployment URL; leave blank for local Demo mode     |
| `AUTH0_DOMAIN`              | Auth0 tenant domain without a scheme, for live mode              |
| `AUTH0_CLIENT_ID`           | Auth0 native application client ID, for live mode                |
| `PRODUCT_BUNDLE_IDENTIFIER` | Replace the example identifier, especially for device builds     |
| `DEVELOPMENT_TEAM`          | Select the signing team for physical-device builds                |

Set these separately for Debug and Release as needed. The build generates bundled configuration resources; an empty deployment intentionally selects Demo mode. A nonempty invalid URL or incomplete Auth0 configuration fails rather than silently falling back to Demo.

See [the app integration notes](Fablet/App/README.md) for callback URLs and package compatibility, [the backend setup](convex/README.md) for Auth0/worker/R2 deployment, and [the worker setup](worker/README.md) for provider and storage environment variables. Keep worker API keys, provider keys, storage credentials, client secrets, tokens, and signed URLs out of the app bundle and repository.

The project declares no verified live production deployment. Treat any generated audio, provider output, and externally served media as unvalidated until the relevant credentials, deployment, and device-specific tests are completed.
