#!/bin/bash
set -euo pipefail

device=${1:?Pass the UDID of a booted iOS simulator}
here=$(cd "$(dirname "$0")" && pwd)
source_dir="$here/../../packages/nitro-ui-navigation/Sources/NitroUINavigation"
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
app="$build/Review.app"
mkdir "$app"
cp "$here/ios/Info.plist" "$app/Info.plist"

# The fixture supplies the bridge interfaces. Keep the controller and delegate implementations from this checkout.
for name in HybridNavigationSplit SplitViewControllerDelegate ModalPresentationDelegate NavigationControllerDelegate UINavigationController+HeaderTint; do
  sed -e '/^internal import NitroModules$/d' -e '/^internal import NitroUIRenderer$/d' "$source_dir/$name.swift" > "$build/$name.swift"
done
sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
arch=$(uname -m)
xcrun --sdk iphonesimulator swiftc -swift-version 5 -enable-upcoming-feature InternalImportsByDefault \
  -target "$arch-apple-ios26.0-simulator" -sdk "$sdk" -module-name Review \
  "$here"/ios/*.swift "$build"/*.swift -o "$app/Review"

# A distinct bundle ID per run gives this fixture its own empty data container.
bundle="local.nitro.review.pr907.run$$"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier $bundle" "$app/Info.plist"
codesign --force --sign - "$app"
xcrun simctl install "$device" "$app"
trap 'xcrun simctl uninstall "$device" "$bundle"; rm -rf "$build"' EXIT
xcrun simctl launch "$device" "$bundle"
data=$(xcrun simctl get_app_container "$device" "$bundle" data)
for ((i = 0; i < 60; i++)); do
  if [[ -f "$data/Documents/observations.txt" ]]; then
    cat "$data/Documents/observations.txt"
    exit 0
  fi
  sleep 1
done
echo "Timed out waiting for the fixture to write its observations." >&2
exit 1
