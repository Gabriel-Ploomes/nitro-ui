# Split navigator review reproductions

These fixtures exercise [PR #907 at 36a93a43](https://github.com/margelo/nitro-ui/pull/907/commits/36a93a433cf6dda3dca43a9b6d6e53a85591d9c4). Earlier versions record the [first review](https://github.com/margelo/nitro-ui/tree/7a28ab973915ad9e4a0d4a29ede6c8d7daab12bb/repros/split-navigation) and the [first round of fixes](https://github.com/margelo/nitro-ui/tree/9bd2b35c90fb200c9a2577cce660503d7993aa12/repros/split-navigation).

## Android example

From a fresh checkout with the Android toolchain configured, build the fixture for a running emulator.

```sh
git submodule update --init --recursive
bun install --frozen-lockfile
cd apps/example
bun run android --device <adb-serial> --release
```

The example starts on Edit with Sidebar and Document underneath. Both checks below ran on a Pixel 8 emulator with API 35. The screen and its guard are in [SplitBackReview.tsx](../../apps/example/src/SplitBackReview.tsx).

### Guarded Back with a discard confirmation

1. Press system Back. The guard keeps Edit visible.
2. Press Back again. The guard opens ConfirmDiscard.
3. Press Back to dismiss ConfirmDiscard. The body reads **BODY - Edit**. The React state change logs **PR907 React focused: Edit**, which you can see with `adb -s <adb-serial> logcat -s NitroUI:I`.

### Conditional inspector

1. On Edit, tap **Open inspector**. A sheet titled **Inspector details** opens.
2. Tap **Disable inspector** inside the sheet. This sets `enabled` to false for an option written as `inspector: enabled && <Action … />`.
3. The action disappears. The empty sheet stays on screen with its title and drag handle.

## React and router checks

Run these from the repository root. The React fixture uses React Navigation and the reconciler with a stub native host. The router fixture calls the PR's SplitRouter directly. The assertions capture the observed behavior, including the two remaining issues.

```sh
bun install --frozen-lockfile --ignore-scripts
bun repros/split-navigation/react.mjs
bun repros/split-navigation/router.mjs
```

- A cancelled pop requests a restore even when its guard pushes a confirmation route. An allowed pop focuses Document with zero restore calls.
- Swapping two inspector elements with different hooks via `setOptions` mounts the second inspector successfully.
- With an open inspector, changing the option to `false` keeps both the native visibility prop and `useSplitView().isInspectorVisible` true. Changing it to `null` clears the native visibility prop.
- Reordering the screen declarations to promote Inbox retains its original key. Navigating to Home(A) from Home(A), Thread, Home(B), Edit returns to the original Home(A) alone.
- With just Home(A) and Home(B), navigating to Home(A) leaves Home(B) in the sidebar and the original Home(A) in detail. Both Home instances use a `getId` derived from their route params.

## UIKit Back and sidebar overlay

Use a Mac with Xcode and a booted iOS 26 or newer simulator. The script builds a temporary app from this checkout's Swift split host and delegates, runs it, and removes it. It uses stand-ins for the bridge types.

```sh
xcrun simctl list devices booted
repros/split-navigation/run-ios.sh <simulator-udid>
```

On an iPhone 17 simulator running iOS 27.0, calling `restoreScreens()` from the native pop callback brought Edit back. Selecting a detail while the sidebar covered it also hid the overlay, matching UIKit's `showDetailViewController`.
