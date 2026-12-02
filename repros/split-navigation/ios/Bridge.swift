import UIKit

// Only the bridge types the split host needs. UIKit supplies the actual controllers and transitions.
protocol HybridViewSpec: AnyObject {
  var parentReference: (any HybridViewSpec)? { get set }
}
protocol HybridViewControllerSpec { var viewController: UIViewController { get } }
protocol HybridGestureRecognizerSpec {}
final class LayoutNode {}

class NativeBase { init() throws {} }
typealias HybridNavigationSplitSpec = NativeBase & HybridViewSpec

struct Host: HybridViewControllerSpec { let viewController: UIViewController }
final class HybridNavigationScreen: HybridViewSpec {
  weak var parentReference: (any HybridViewSpec)?
  let viewController: Host
  var headerShown = true
  var headerTint: UIColor?

  init(_ title: String) {
    let controller = UIViewController()
    controller.title = title
    controller.view.backgroundColor = .systemBackground
    viewController = Host(viewController: controller)
  }
}

struct RuntimeError: Error {
  let message: String
  init(_ message: String) { self.message = message }
}
enum UIErrorHandler { static func report(_ error: Error) { print(error) } }
enum SplitBehavior { case automatic, tile, overlay, displace }
enum SplitDisplayMode { case automatic, detailonly, sidebarbesidedetail, sidebaroverdetail }

protocol Callback<Argument, Result> {
  associatedtype Argument
  associatedtype Result
  func callSync(_ value: Argument) throws -> Result
}
struct NativeCallback<A, R>: Callback {
  let body: (A) throws -> R
  func callSync(_ value: A) throws -> R { try body(value) }
}
extension Callback where Argument == Void {
  func callSync() throws -> Result { try callSync(()) }
}
extension Callback where Self == NativeCallback<Void, Void> {
  static func native(_ body: @escaping () -> Void) -> Self {
    Self { _ in body() }
  }
}
struct ListenerSubscription { let remove: any Callback<Void, Void> }
