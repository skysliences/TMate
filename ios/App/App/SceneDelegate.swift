import UIKit
import WebKit
import Capacitor

private final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    weak var delegate: WKScriptMessageHandler?

    init(delegate: WKScriptMessageHandler) {
        self.delegate = delegate
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        delegate?.userContentController(userContentController, didReceive: message)
    }
}

final class TMateBridgeViewController: CAPBridgeViewController {
    weak var nativeNavHandler: WKScriptMessageHandler?
    private var nativeNavInstalled = false

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        installNativeNavBridge()
    }

    func installNativeNavBridge() {
        guard !nativeNavInstalled,
              let contentController = webView?.configuration.userContentController else {
            return
        }
        nativeNavInstalled = true
        let bootstrapScript = WKUserScript(
            source: "window.__TMATE_NATIVE_TAB_BAR__ = true;",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        contentController.addUserScript(bootstrapScript)
        if let handler = nativeNavHandler {
            contentController.add(WeakScriptMessageHandler(delegate: handler), name: "tmateNativeNav")
        }
    }
}

private final class TMateTabSlotViewController: UIViewController {
    let tabId: String
    private let tabTitle: String
    private let symbol: String
    private let selectedSymbol: String
    private let fallbackSymbol: String

    init(tabId: String, title: String, symbol: String, selectedSymbol: String, fallbackSymbol: String) {
        self.tabId = tabId
        self.tabTitle = title
        self.symbol = symbol
        self.selectedSymbol = selectedSymbol
        self.fallbackSymbol = fallbackSymbol
        super.init(nibName: nil, bundle: nil)
        self.tabBarItem = makeTabBarItem(isEnabled: true)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    func applyEnabled(_ enabled: Bool) {
        self.tabBarItem = makeTabBarItem(isEnabled: enabled)
    }

    private func makeTabBarItem(isEnabled: Bool) -> UITabBarItem {
        let normalImage = UIImage(systemName: symbol) ?? UIImage(systemName: fallbackSymbol)
        let selectedImage = UIImage(systemName: selectedSymbol) ?? normalImage
        let item = UITabBarItem(title: tabTitle, image: normalImage, selectedImage: selectedImage)
        item.accessibilityLabel = tabTitle
        item.isEnabled = isEnabled
        return item
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 238.0 / 255.0, green: 243.0 / 255.0, blue: 250.0 / 255.0, alpha: 1.0)
    }
}

final class TMateTabBarController: UITabBarController, UITabBarControllerDelegate, WKScriptMessageHandler {
    private static let tabOrder = ["overview", "drives", "charges", "battery", "settings"]

    let bridgeVC = TMateBridgeViewController()
    private var slots: [TMateTabSlotViewController] = []
    private var navLocked = false

    override func viewDidLoad() {
        super.viewDidLoad()
        delegate = self
        view.backgroundColor = UIColor(red: 238.0 / 255.0, green: 243.0 / 255.0, blue: 250.0 / 255.0, alpha: 1.0)
        tabBar.tintColor = UIColor(red: 0.0, green: 107.0 / 255.0, blue: 214.0 / 255.0, alpha: 1.0)

        if #available(iOS 18.0, *) {
            mode = .tabBar
        }

        bridgeVC.nativeNavHandler = self

        slots = [
            TMateTabSlotViewController(
                tabId: "overview",
                title: "概览",
                symbol: "house",
                selectedSymbol: "house.fill",
                fallbackSymbol: "house"
            ),
            TMateTabSlotViewController(
                tabId: "drives",
                title: "行程",
                symbol: "point.topleft.down.curvedto.point.bottomright.up",
                selectedSymbol: "point.topleft.down.curvedto.point.bottomright.up.fill",
                fallbackSymbol: "map"
            ),
            TMateTabSlotViewController(
                tabId: "charges",
                title: "充电",
                symbol: "bolt",
                selectedSymbol: "bolt.fill",
                fallbackSymbol: "bolt"
            ),
            TMateTabSlotViewController(
                tabId: "battery",
                title: "电池",
                symbol: "battery.75",
                selectedSymbol: "battery.100",
                fallbackSymbol: "battery.100"
            ),
            TMateTabSlotViewController(
                tabId: "settings",
                title: "设置",
                symbol: "slider.horizontal.3",
                selectedSymbol: "slider.horizontal.3",
                fallbackSymbol: "gearshape"
            ),
        ]

        viewControllers = slots
        selectedIndex = 0
        attachBridge(to: slots[0])
    }

    private func attachBridge(to host: UIViewController) {
        if bridgeVC.parent === host {
            return
        }
        if bridgeVC.parent != nil {
            bridgeVC.willMove(toParent: nil)
            bridgeVC.view.removeFromSuperview()
            bridgeVC.removeFromParent()
        }
        host.addChild(bridgeVC)
        bridgeVC.view.frame = host.view.bounds
        bridgeVC.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        host.view.addSubview(bridgeVC.view)
        bridgeVC.didMove(toParent: host)
    }

    func tabBarController(_ tabBarController: UITabBarController, shouldSelect viewController: UIViewController) -> Bool {
        guard let slot = viewController as? TMateTabSlotViewController else { return true }
        if navLocked && slot.tabId != "settings" {
            return false
        }
        return true
    }

    func tabBarController(_ tabBarController: UITabBarController, didSelect viewController: UIViewController) {
        guard let slot = viewController as? TMateTabSlotViewController else { return }
        attachBridge(to: slot)
        let js = "window.dispatchEvent(new CustomEvent('tmate:native-tab-select', { detail: { tab: '\(slot.tabId)' } }));"
        bridgeVC.webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "tmateNativeNav",
              let payload = message.body as? [String: Any] else {
            return
        }

        let locked = payload["locked"] as? Bool
        let targetIdx: Int? = (payload["tab"] as? String)
            .flatMap { Self.tabOrder.firstIndex(of: $0) }
            .flatMap { $0 < slots.count ? $0 : nil }

        // Unlock before selecting a previously disabled tab; lock after leaving it.
        if let locked, !locked, locked != navLocked {
            updateLockedState(false)
        }

        if let idx = targetIdx {
            if selectedIndex != idx {
                selectedIndex = idx
            }
            attachBridge(to: slots[idx])
        }

        if let locked, locked, locked != navLocked {
            updateLockedState(true)
        }
    }

    private func updateLockedState(_ locked: Bool) {
        navLocked = locked
        for slot in slots where slot.tabId != "settings" {
            slot.applyEnabled(!locked)
        }
        tabBar.setNeedsLayout()
        tabBar.layoutIfNeeded()
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var rootTabController: TMateTabBarController?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        let tabController = TMateTabBarController()
        rootTabController = tabController
        window = UIWindow(windowScene: windowScene)
        window?.backgroundColor = UIColor(red: 238.0 / 255.0, green: 243.0 / 255.0, blue: 250.0 / 255.0, alpha: 1.0)
        window?.rootViewController = tabController
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        if let windowScene = scene as? UIWindowScene {
            notifyWebViewGeometry(for: windowScene)
        }
    }

    func windowScene(
        _ windowScene: UIWindowScene,
        didUpdate previousCoordinateSpace: UICoordinateSpace,
        interfaceOrientation previousInterfaceOrientation: UIInterfaceOrientation,
        traitCollection previousTraitCollection: UITraitCollection
    ) {
        let sizeChanged = windowScene.coordinateSpace.bounds.size != previousCoordinateSpace.bounds.size
        let orientationChanged = windowScene.interfaceOrientation != previousInterfaceOrientation
        let sizeClassChanged =
            windowScene.traitCollection.horizontalSizeClass != previousTraitCollection.horizontalSizeClass ||
            windowScene.traitCollection.verticalSizeClass != previousTraitCollection.verticalSizeClass

        guard sizeChanged || orientationChanged || sizeClassChanged else { return }

        window?.rootViewController?.view.setNeedsLayout()
        window?.rootViewController?.view.layoutIfNeeded()
        notifyWebViewGeometry(for: windowScene)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }

    private func notifyWebViewGeometry(for windowScene: UIWindowScene) {
        guard let webView = rootTabController?.bridgeVC.webView else {
            return
        }

        let bounds = windowScene.coordinateSpace.bounds
        let hClass = sizeClassName(windowScene.traitCollection.horizontalSizeClass)
        let vClass = sizeClassName(windowScene.traitCollection.verticalSizeClass)
        let isLandscape = bounds.width > bounds.height
        let width = Int(round(bounds.width))
        let height = Int(round(bounds.height))

        let js = """
        (function(){
          var detail = {
            width: \(width),
            height: \(height),
            horizontalSizeClass: '\(hClass)',
            verticalSizeClass: '\(vClass)',
            isLandscape: \(isLandscape ? "true" : "false")
          };
          window.__TMATE_SCENE_GEOMETRY__ = detail;
          window.dispatchEvent(new CustomEvent('tmate:scene-geometry', { detail: detail }));
        })();
        """

        DispatchQueue.main.async {
            webView.evaluateJavaScript(js, completionHandler: nil)
        }
    }

    private func sizeClassName(_ sizeClass: UIUserInterfaceSizeClass) -> String {
        switch sizeClass {
        case .compact:
            return "compact"
        case .regular:
            return "regular"
        default:
            return "unspecified"
        }
    }
}
