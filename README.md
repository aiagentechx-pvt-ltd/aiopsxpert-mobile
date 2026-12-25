# AIOpsXpert Mobile

Bare React Native (0.76) app for the AIOpsXpert maintenance management platform — the field
technician client for work orders, calibration, GPS travel tracking, offline sync, and evidence
capture.

This repository was extracted from `apps/MobileNew` in the
[AIOpsXpert backend monorepo](https://github.com/aiagentechx-pvt-ltd/AIOpsXpert) so that mobile CI
runs only when mobile code changes, instead of on every backend/web commit.

## Relationship to the backend repo

The app is **fully self-contained** — it has its own `package.json`, `package-lock.json`, and
TypeScript config, and imports nothing from the backend monorepo. It talks to the backend over HTTP
only.

The one coupling that remains is by convention, not by build: the API/domain types the app consumes
are hand-inlined under [src/types/](src/types/). See [src/types/README.md](src/types/README.md) for
the sync rule when backend contracts change.

## Prerequisites

Complete the [React Native environment setup](https://reactnative.dev/docs/environment-setup) for
the "React Native CLI Quickstart" path (not Expo). You need Node >= 18, JDK 17, and the Android SDK;
iOS additionally needs Xcode and CocoaPods (pinned via the [Gemfile](Gemfile)).

## Getting started

```bash
npm ci

# iOS only — install pods
bundle install
cd ios && bundle exec pod install && cd ..
```

Start Metro in one terminal, then run a platform in another:

```bash
npm start          # Metro bundler

npm run android    # build + install on emulator/device
npm run ios        # build + install on simulator
```

## Backend endpoints

[src/config/index.ts](src/config/index.ts) holds the runtime config. In dev builds it points at a
LAN address for the local API and IAM services — change those values to match your machine. Release
builds read `REACT_APP_API_URL`, `REACT_APP_IAM_URL`, and `REACT_APP_MMS_APP_ID` from the build
environment.

## Checks

```bash
npm run lint        # eslint — clean (warnings only)
npm test            # both test lanes, 29 tests
npm run typecheck   # tsc --noEmit — see caveat below
```

Tests run in two lanes because they need different environments:

| Lane | Runner | Scope |
|---|---|---|
| `npm run test:logic` | Vitest ([vitest.config.ts](vitest.config.ts)) | `src/**/*.spec.ts` — offline event store, sync engine, upload queue. Plain Node, native modules mocked. |
| `npm run test:rn` | Jest ([jest.config.js](jest.config.js)) | `__tests__/**` — React Native renderer smoke test. Needs the `react-native` preset and the native-module stubs in [jest.setup.js](jest.setup.js). |

> **`npm run typecheck` currently reports 20 pre-existing errors** — API modules
> missing exports the screens import (`fetchRecords`, `fetchSchedules`,
> `transitionTask`, `receiveTransfer`, …) plus a few arity mismatches. These predate
> the repository split; the app was never typechecked in CI. The script is wired up
> so the backlog is visible, but it is deliberately **not** a CI gate until the
> errors are cleared.

## Shared session settings

[.claude/settings.json](.claude/settings.json) applies to every Claude Code session that opens this
repository on a developer's machine. It switches on two plugins: superpowers (plan, test first,
verify before claiming done) and andrej-karpathy-skills (its karpathy-guidelines skill: small,
surgical changes), which comes from the marketplace declared in the same file. It sets high effort,
and opus as the advisor model, so a session can have its plan checked before it writes code. It also
turns off the commit trailer, the pull request footer and the session link, because commits and pull
requests here carry no attribution lines.

Cloud sessions (sessions in an Anthropic-hosted environment) read less of it. A cloud session does
not add the declared marketplace, so each person who runs cloud sessions adds the
andrej-karpathy-skills plugin to their own claude.ai account under Customize → Plugins. A cloud
session opened on several repositories reads only `enabledPlugins` and `extraKnownMarketplaces`, so
the effort, advisor and attribution settings do not apply there; the Claude Code docs do not say
whether a cloud session opened on this repository alone applies them. So in every cloud session,
read back each commit message, pull request and comment, and remove any attribution trailer or
footer before you push or post.

On a developer's machine, the marketplace is pinned with `ref` to a commit that was reviewed, so a
change upstream reaches no local session until someone reviews it. The pin does not reach a plugin
installed on a claude.ai account, and the superpowers plugin comes unpinned from the official
marketplace. To move to a newer version, review its commits and set `ref` to the new full commit
SHA. A SHA in `ref` needs Claude Code 2.1.324 or later (check with `claude --version`).

The backend repository, `AIOpsXpert`, has the same `.claude/settings.json`: keep the two the same,
and change both together.

## CI

| Workflow | Runs |
|---|---|
| [Mobile Android CI](.github/workflows/mobile-android.yml) | Lint + `assembleRelease`, uploads the APK as an artifact |
| [Mobile iOS CI](.github/workflows/mobile-ios.yml) | Unsigned iOS simulator build-check (pods resolve, native code compiles) |
| [Secret scan](.github/workflows/secret-scan.yml) | Scans the commits a pull request adds for keys, tokens and passwords |

The two build workflows run on pushes to `main`, on pull requests, and on manual dispatch. The
secret scan runs on pull requests; a manual run scans the whole history. A pull request merges
only when every check has passed, except Mobile iOS CI, which fails on every run until
[#6](https://github.com/aiagentechx-pvt-ltd/aiopsxpert-mobile/issues/6) is fixed.

**The Android release APK is debug-signed.** `android/app/build.gradle` defines only a `debug`
signing config and `release` reuses it, so the artifact is installable for testing but is not
Play-Store-uploadable until a real upload keystore is added as a repo secret and wired into the
Gradle config. The iOS workflow produces no distributable `.ipa` — a signed device build or
TestFlight upload needs Apple signing assets supplied as secrets.
