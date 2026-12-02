# Split navigator review reproductions

These fixtures check PR #907 after the follow-up commit `d5f29028`. The [original fixtures](https://github.com/margelo/nitro-ui/tree/7a28ab973915ad9e4a0d4a29ede6c8d7daab12bb/repros/split-navigation) capture the behavior before that commit.

## Android Back with a discard-confirmation route

This branch starts the example app on Edit with Sidebar and Document underneath. Build the example for a running Android emulator. From a fresh checkout with the Android toolchain configured, run:

```sh
git submodule update --init --recursive
bun install --frozen-lockfile
cd apps/example
bun run android --device <adb-serial> --release
```

Open a second terminal and run `adb -s <adb-serial> logcat -s NitroUI:I` to see which route React focuses. Android’s toolbar and the text beginning with `BODY -` show the native screen.

1. Press system Back. Edit prevents removal and stays visible.
2. Press Back again. This time Edit prevents removal and pushes ConfirmDiscard.
3. Press Back to dismiss ConfirmDiscard. The native screen reads **Document**. React logs **PR907 React focused: Edit**.

The device check used a Pixel 8 emulator on API 35. The relevant screen and listener are in [SplitBackReview.tsx](../../apps/example/src/SplitBackReview.tsx).

## React and router checks

Run these from the repository root. The React fixture uses the installed reconciler and React Navigation with a stub native host. The router fixture calls the PR’s SplitRouter directly.

```sh
bun install --frozen-lockfile --ignore-scripts
bun repros/split-navigation/react.mjs
bun repros/split-navigation/router.mjs
```

- A plain cancelled pop now calls `restoreScreens()`. A cancellation that pushes a confirmation route makes zero restore calls.
- A directly supplied inspector with hooks now mounts. Switching an already-mounted inspector to a component with an additional hook via `setOptions` throws “Rendered more hooks than during the previous render.”
- Changing declarations from Home, Inbox to Inbox, Home now retains a single Inbox with its original key.
- With the routes Home(A), Thread, Home(B), Edit, navigating to Home(A) produces Home(B), Edit, Home(A). Home(B) takes the sidebar. On `b9719483` this action returned to Home(A) alone.

## UIKit Back and sidebar overlay

Use a Mac with Xcode and a booted iOS 26 or newer simulator. The script builds a temporary app from the Swift split host and delegates in this checkout, runs it, prints its observations, and removes it. It uses stand-ins for the bridge types.

```sh
xcrun simctl list devices booted
repros/split-navigation/run-ios.sh <simulator-udid>
```

On an iPhone 17 simulator running iOS 27.0, calling `restoreScreens()` from the native pop callback brought Edit back. Selecting a new detail while the sidebar covered it also hid the overlay, matching UIKit’s `showDetailViewController`.
