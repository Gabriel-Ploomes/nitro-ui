internal import Foundation
internal import NitroModules
internal import UIKit

final class HybridClipboard: HybridClipboardSpec {
  static func getString() throws -> any Promise<String?> {
    // Reading text another app copied can show the paste prompt. Read on the main thread, as UIKit's own paste does.
    let pasteboard = UIPasteboard.general
    // A copied link may only be on the pasteboard as a URL.
    return .resolved(with: pasteboard.string ?? pasteboard.url?.absoluteString)
  }

  static func setString(text: String) throws {
    UIPasteboard.general.string = text
  }

  static func hasString() throws -> Bool {
    // These checks read only the types on the pasteboard, so they don't show the paste prompt.
    let pasteboard = UIPasteboard.general
    return pasteboard.hasStrings || pasteboard.hasURLs
  }
}
