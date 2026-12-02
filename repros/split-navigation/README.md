# Split navigator review reproductions

These fixtures exercise four findings on PR #907 at `b9719483`. Run the commands from the repository root.

```sh
bun install --frozen-lockfile --ignore-scripts
bun repros/split-navigation/react.mjs
bun repros/split-navigation/router.mjs
```

For the UIKit observations, use a Mac with Xcode and a booted iOS 26 or newer simulator. The script builds a temporary app from the Swift split host and delegates in this checkout, runs it, prints the observations, and removes it. The original run used an iPhone 17 simulator on iOS 27.0.

```sh
xcrun simctl list devices booted
repros/split-navigation/run-ios.sh <simulator-udid>
```

## P1 · Cancelled native Back

The React and UIKit fixtures exercise the two sides of the pop callback separately. Both start with Sidebar, Document, and Edit.

- The React fixture delivers the native pop callback to the split navigator. Edit cancels the action in `beforeRemove`. React keeps the same Edit route key.
- The UIKit fixture pops the compact navigation controller and leaves the route children as they were, matching a cancelled React action. The host reports one pop and displays Document.

To check the whole flow in an app, add a `beforeRemove` listener that calls `event.preventDefault()` on Edit, push Edit above Document in a collapsed split, and use the native Back button. Read the navigation state and compare the visible title with `state.routes[state.index].name`.

## P2 · Selecting a detail under an overlay

The UIKit fixture switches to regular width, opens an overlay sidebar, and replaces the detail children. The secondary controller displays New Document, while the primary column stays visible. On the same split controller, UIKit’s `showDetailViewController` hides the primary column.

## P2 · Inspector component using a hook

The React fixture passes a component directly as `options.inspector`. Its first render calls `useSplitView()` and throws “useSplitView must be used inside a split navigator.” This happens as soon as Edit becomes focused, before the inspector is opened.

## P2 · Promoting an existing route to sidebar

The router fixture opens Inbox from Home, then changes the declaration order to Inbox, Home. Inbox has a constant `getId`. The resulting stack is `[Inbox, Home, Inbox]`, with different route keys for the two Inbox entries.

The React fixture uses the installed React reconciler and React Navigation with a stub native host. The UIKit fixture uses stand-ins for the Nitro bridge types. The router fixture calls the PR’s SplitRouter directly.
