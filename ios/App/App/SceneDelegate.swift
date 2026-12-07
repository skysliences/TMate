import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        let rootViewController = CAPBridgeViewController()
        window = UIWindow(windowScene: windowScene)
        window?.backgroundColor = UIColor(red: 238.0 / 255.0, green: 243.0 / 255.0, blue: 250.0 / 255.0, alpha: 1.0)
        window?.rootViewController = rootViewController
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
        guard let bridgeVC = window?.rootViewController as? CAPBridgeViewController,
              let webView = bridgeVC.webView else {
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
