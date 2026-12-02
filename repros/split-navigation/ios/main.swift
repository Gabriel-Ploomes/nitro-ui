import UIKit

class App: UIResponder, UIApplicationDelegate {}

class Scene: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  private let split = try! HybridNavigationSplit()
  private let parent = UIViewController()
  private var screens: [HybridNavigationScreen] = []
  private var observations: [String] = []

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
    guard let windowScene = scene as? UIWindowScene else { return }
    let window = UIWindow(windowScene: windowScene)
    self.window = window
    window.rootViewController = parent
    window.makeKeyAndVisible()
    split.view.frame = parent.view.bounds
    parent.view.addSubview(split.view)
    split.prefersCollapsed = true
    let host = Host(viewController: parent)
    try! split.attachTo(parent: host)

    for title in ["Placeholder", "Inspector", "Sidebar", "Document", "Edit"] {
      let screen = HybridNavigationScreen(title)
      screens.append(screen)
      try! split.appendChild(child: screen)
    }
    let observer = NativeCallback<Double, Void> { count in
      self.observations.append("Native pop callback count = \(count)")
      // A prevented React action makes no changes to the host's route children.
    }
    _ = try! split.addOnPopListener(listener: observer)
    Task { @MainActor in
      try! await checkBackAndOverlay()
    }
  }

  private func checkBackAndOverlay() async throws {
    let controller = parent.children[0] as! UISplitViewController
    try await Task.sleep(for: .seconds(1.5))
    let compact = controller.viewController(for: .compact) as! UINavigationController
    let before = compact.topViewController?.title ?? "nil"
    observations.append("Before Back: \(before)")
    compact.popViewController(animated: true)
    try await Task.sleep(for: .seconds(1))
    let after = compact.topViewController?.title ?? "nil"
    observations.append("After Back with unchanged route children: \(after)")

    split.prefersCollapsed = false
    controller.traitOverrides.horizontalSizeClass = .regular
    split.preferredSplitBehavior = .overlay
    split.preferredDisplayMode = .automatic
    try await Task.sleep(for: .seconds(1))
    try split.showSidebar()
    try await Task.sleep(for: .seconds(1))
    observations.append("Before selecting a detail: \(split.displayMode)")

    let oldDetails = screens.suffix(2)
    for screen in oldDetails { try split.removeChild(child: screen) }
    let newDetail = HybridNavigationScreen("New Document")
    try split.appendChild(child: newDetail)
    try await Task.sleep(for: .seconds(1))
    let secondary = controller.viewController(for: .secondary) as! UINavigationController
    let detail = secondary.topViewController?.title ?? "nil"
    let primaryVisible = controller.isShowing(.primary)
    observations.append("After selecting \(detail): \(split.displayMode), primary visible = \(primaryVisible)")

    let otherDetail = UIViewController()
    let navigation = UINavigationController(rootViewController: otherDetail)
    controller.showDetailViewController(navigation, sender: nil)
    try await Task.sleep(for: .seconds(1))
    let controlVisible = controller.isShowing(.primary)
    observations.append("After UIKit showDetailViewController: \(split.displayMode), primary visible = \(controlVisible)")

    let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let output = documents.appendingPathComponent("observations.txt")
    let report = observations.joined(separator: "\n") + "\n"
    try report.write(to: output, atomically: true, encoding: .utf8)
  }
}

let appClass = NSStringFromClass(App.self)
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, appClass)
