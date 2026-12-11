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
    private var tabTitle: String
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

    func applyTitle(_ title: String) {
        guard title != tabTitle else { return }
        tabTitle = title
        applyEnabled(tabBarItem.isEnabled)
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
    private var canGoBack = false
    private let sidebarBackButton = UIButton(type: .system)
    private var sidebarBackVisible = false
    private(set) var hingeStatus: String = "unknown"
    private(set) var hingeAngle: Double? = nil
    private var didSyncInitialGeometry = false
    var onGeometryChange: (() -> Void)?

    override func viewDidLoad() {
        super.viewDidLoad()
        delegate = self
        view.backgroundColor = UIColor(red: 238.0 / 255.0, green: 243.0 / 255.0, blue: 250.0 / 255.0, alpha: 1.0)
        tabBar.tintColor = UIColor(red: 0.0, green: 107.0 / 255.0, blue: 214.0 / 255.0, alpha: 1.0)
        NotificationCenter.default.addObserver(
            self, selector: #selector(updateKeyboardFrame(_:)),
            name: UIResponder.keyboardWillChangeFrameNotification, object: nil
        )
        NotificationCenter.default.addObserver(
            self, selector: #selector(showTabBar(_:)),
            name: UIResponder.keyboardWillHideNotification, object: nil
        )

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
        configureSidebarBackButton()
        configureHingeInteraction()
    }

    private func configureHingeInteraction() {
        if #available(iOS 27.1, *) {
            let interaction = UIHingeInteraction { [weak self] _, update in
                guard let self else { return }
                let nextStatus: String
                let nextAngle: Double?
                if let hinge = update.hinge {
                    nextAngle = Double(hinge.angle)
                    switch hinge.status {
                    case .closed:
                        nextStatus = "closed"
                    case .partiallyOpen:
                        nextStatus = "partiallyOpen"
                    case .fullyOpen:
                        nextStatus = "fullyOpen"
                    case .unknown:
                        nextStatus = "unknown"
                    @unknown default:
                        nextStatus = "unknown"
                    }
                } else {
                    nextStatus = "unknown"
                    nextAngle = nil
                }

                let changed = nextStatus != self.hingeStatus || nextAngle != self.hingeAngle
                self.hingeStatus = nextStatus
                self.hingeAngle = nextAngle
                if changed {
                    self.onGeometryChange?()
                }
            }
            view.addInteraction(interaction)
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        updateSidebarBackButtonLayout(animated: false)
    }

    private var isVerticalSidebarLayout: Bool {
        let frame = tabBar.frame
        return frame.height > frame.width && frame.width > 0
    }

    private func configureSidebarBackButton() {
        let symbolConfig = UIImage.SymbolConfiguration(pointSize: 19, weight: .semibold)
        let backImage = UIImage(systemName: "chevron.backward", withConfiguration: symbolConfig)

        if #available(iOS 26.0, *) {
            var config = UIButton.Configuration.glass()
            config.image = backImage
            config.baseForegroundColor = .label
            config.cornerStyle = .capsule
            config.contentInsets = .zero
            sidebarBackButton.configuration = config
        } else {
            var config = UIButton.Configuration.plain()
            config.image = backImage
            config.baseForegroundColor = .label
            config.background.visualEffect = UIBlurEffect(style: .systemUltraThinMaterial)
            config.background.cornerRadius = 25
            config.background.strokeColor = UIColor.white.withAlphaComponent(0.7)
            config.background.strokeWidth = 1
            sidebarBackButton.configuration = config
            sidebarBackButton.layer.shadowColor = UIColor.black.cgColor
            sidebarBackButton.layer.shadowOpacity = 0.12
            sidebarBackButton.layer.shadowRadius = 12
            sidebarBackButton.layer.shadowOffset = CGSize(width: 0, height: 4)
        }

        sidebarBackButton.accessibilityLabel = "返回"
        sidebarBackButton.accessibilityHint = "关闭详情并返回主页面"
        sidebarBackButton.isHidden = true
        sidebarBackButton.alpha = 0
        sidebarBackButton.transform = CGAffineTransform(scaleX: 0.86, y: 0.86)
        sidebarBackButton.addTarget(self, action: #selector(handleSidebarBackTap), for: .touchUpInside)
        view.addSubview(sidebarBackButton)
    }

    private func setCanGoBack(_ next: Bool) {
        guard next != canGoBack else { return }
        canGoBack = next
        updateSidebarBackButtonLayout(animated: true)
    }

    private func updateSidebarBackButtonLayout(animated: Bool) {
        let shouldShow = canGoBack && isVerticalSidebarLayout

        if shouldShow {
            let size: CGFloat = 50.0
            let centerX = round(view.bounds.width - 48.0)
            let isLandscape = view.bounds.width > view.bounds.height
            let top = round(max(view.safeAreaInsets.top + 16.0, isLandscape ? 124.0 : 176.0))
            sidebarBackButton.bounds = CGRect(x: 0, y: 0, width: size, height: size)
            sidebarBackButton.center = CGPoint(x: centerX, y: top + size / 2.0)
            view.bringSubviewToFront(sidebarBackButton)
        }

        guard shouldShow != sidebarBackVisible else { return }
        sidebarBackVisible = shouldShow

        if shouldShow {
            sidebarBackButton.isHidden = false
            let showBlock = {
                self.sidebarBackButton.alpha = 1.0
                self.sidebarBackButton.transform = .identity
            }
            if animated {
                UIView.animate(
                    withDuration: 0.24,
                    delay: 0,
                    usingSpringWithDamping: 0.84,
                    initialSpringVelocity: 0.4,
                    options: [.beginFromCurrentState, .allowUserInteraction],
                    animations: showBlock
                )
            } else {
                showBlock()
            }
        } else {
            let hideBlock = {
                self.sidebarBackButton.alpha = 0.0
                self.sidebarBackButton.transform = CGAffineTransform(scaleX: 0.86, y: 0.86)
            }
            let completion: (Bool) -> Void = { _ in
                if !self.sidebarBackVisible {
                    self.sidebarBackButton.isHidden = true
                }
            }
            if animated {
                UIView.animate(
                    withDuration: 0.18,
                    delay: 0,
                    options: [.beginFromCurrentState, .curveEaseIn],
                    animations: hideBlock,
                    completion: completion
                )
            } else {
                hideBlock()
                completion(true)
            }
        }
    }

    @objc private func handleSidebarBackTap() {
        let generator = UIImpactFeedbackGenerator(style: .light)
        generator.impactOccurred()
        let js = "window.dispatchEvent(new CustomEvent('tmate:native-back'));"
        bridgeVC.webView?.evaluateJavaScript(js, completionHandler: nil)
    }

    @objc private func updateKeyboardFrame(_ notification: Notification) {
        guard let frame = notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect,
              let window = view.window else { return }
        let frameInView = window.screen.coordinateSpace.convert(frame, to: view)
        tabBar.isHidden = frameInView.intersects(view.bounds) && frameInView.maxY >= view.bounds.maxY
    }

    @objc private func showTabBar(_ notification: Notification) {
        tabBar.isHidden = false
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
        if canGoBack && viewController === selectedViewController {
            handleSidebarBackTap()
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
        if let labels = payload["labels"] as? [String: String] {
            for slot in slots {
                if let title = labels[slot.tabId] { slot.applyTitle(title) }
            }
            sidebarBackButton.accessibilityLabel = labels["back"]
            sidebarBackButton.accessibilityHint = labels["backHint"]
        }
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

        if let nextCanGoBack = payload["canGoBack"] as? Bool {
            setCanGoBack(nextCanGoBack)
        }

        if !didSyncInitialGeometry {
            didSyncInitialGeometry = true
            onGeometryChange?()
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
        tabController.onGeometryChange = { [weak self, weak windowScene] in
            guard let self, let windowScene else { return }
            self.notifyWebViewGeometry(for: windowScene)
        }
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
        let hingeStatus = rootTabController?.hingeStatus ?? "unknown"
        let hingeAngleLiteral: String
        if let angle = rootTabController?.hingeAngle, angle.isFinite {
            hingeAngleLiteral = String(format: "%.4f", angle)
        } else {
            hingeAngleLiteral = "null"
        }

        let js = """
        (function(){
          var detail = {
            width: \(width),
            height: \(height),
            horizontalSizeClass: '\(hClass)',
            verticalSizeClass: '\(vClass)',
            isLandscape: \(isLandscape ? "true" : "false"),
            hingeStatus: '\(hingeStatus)',
            hingeAngle: \(hingeAngleLiteral)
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
