# Split navigator review reproductions

These fixtures exercise [PR #907 at 2071c4e7](https://github.com/margelo/nitro-ui/commit/2071c4e7eaf1b0a66abd92d68927f718042585d8). The [previous fixtures](https://github.com/margelo/nitro-ui/tree/ab865eb5880fd20b3883a774474237d819352e75/repros/split-navigation) record the results on `0c1d8cfc`.

## Android example

From a fresh checkout with the Android toolchain configured, build the fixture for a running emulator.

```sh
git submodule update --init --recursive
bun install --frozen-lockfile
cd apps/example
bun run android --device <adb-serial> --release
```

The example starts on Edit with Sidebar and Document underneath. These checks ran on a Pixel 8 emulator with API 35. The screen and its guard are in [SplitBackReview.tsx](../../apps/example/src/SplitBackReview.tsx).

### Guarded Back with a discard confirmation

1. Press system Back. The guard keeps Edit visible.
2. Press Back again. The guard opens ConfirmDiscard.
3. Press Back to dismiss ConfirmDiscard. The body reads **BODY - Edit**. The React state change logs **PR907 React focused: Edit**, which you can see with `adb -s <adb-serial> logcat -s NitroUI:I`.

### Conditional inspector

1. On Edit, tap **Open inspector**. A sheet titled **Inspector details** opens.
2. Tap **Disable inspector** inside the sheet. This sets `enabled` to false for an option written as `inspector: enabled && <Action … />`.
3. The sheet closes and **BODY - Edit** is visible again.

### Inspector requested on a screen without one

1. Relaunch the app to start on Edit with the inspector enabled and closed.
2. Press Back twice to reach ConfirmDiscard. This screen has no inspector.
3. Tap **Request inspector and go back**. The tap calls `showInspector()` and then `navigation.goBack()` in the same handler.
4. Edit returns with its inspector closed.

### Inspector requested on a screen that has one

1. Relaunch the app, press Back twice, and tap **Use confirmation with an inspector**. Both this screen and the Edit screen underneath define an inspector.
2. Tap **Request inspector and go back**. The tap calls `showInspector()` on the confirmation screen before calling `navigation.goBack()`.
3. Edit returns with its inspector closed. The [API contract](https://github.com/margelo/nitro-ui/blob/2071c4e7eaf1b0a66abd92d68927f718042585d8/packages/nitro-ui-navigation/src/useSplitView.ts#L19) says it should stay shown on subsequently focused screens. The React fixture checks that the same request succeeds when the confirmation screen stays mounted.

## React and router checks

Run these from the repository root. The React fixture uses React Navigation and the reconciler with a stub native host. The router fixture calls the PR's SplitRouter directly. The assertions capture the observed behavior, including the inspector request lost during a pop.

```sh
bun install --frozen-lockfile --ignore-scripts
bun repros/split-navigation/react.mjs
bun repros/split-navigation/router.mjs
```

- A cancelled pop requests a restore even when its guard pushes a confirmation route. An allowed pop focuses Document with zero restore calls.
- Swapping two inspector elements with different hooks via `setOptions` mounts the second inspector successfully.
- With an open inspector, changing the option to `false` clears both the native visibility prop and `useSplitView().isInspectorVisible`.
- Reordering the screen declarations to promote Inbox retains its original key. Navigating to Home(A) from Home(A), Thread, Home(B), Edit returns to the original Home(A) alone.
- With adjacent Home(A) and Home(B) routes, navigating to Home(A) also returns to the original A alone.
- With those same two routes, explicitly resetting to `[Home(B), Home(A)]` with their existing keys preserves both existing keys in the requested order.
- Calling `showInspector()` and `goBack()` in one handler leaves the native visibility prop false on Edit in both cases above. On the preceding commit, the same request from a screen that defined an inspector left the prop true.

## UIKit Back and sidebar overlay

Use a Mac with Xcode and a booted iOS 26 or newer simulator. The script builds a temporary app from this checkout's Swift split host and delegates, runs it, and removes it. It uses stand-ins for the bridge types.

```sh
xcrun simctl list devices booted
repros/split-navigation/run-ios.sh <simulator-udid>
```

On an iPhone 17 simulator running iOS 27.0, calling `restoreScreens()` from the native pop callback brought Edit back. Selecting a detail while the sidebar covered it also hid the overlay, matching UIKit's `showDetailViewController`.
