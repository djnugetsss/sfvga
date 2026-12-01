import SwiftUI
import WebKit
import UserNotifications

@main
struct SFVGAPreviewApp: App {
    @UIApplicationDelegateAdaptor(PushDelegate.self) var pushDelegate
    var body: some Scene {
        WindowGroup {
            Browser()
                .background(Color(red: 250 / 255, green: 246 / 255, blue: 239 / 255))
                .ignoresSafeArea(.keyboard)
                .task {
                    let center = UNUserNotificationCenter.current()
                    let settings = await center.notificationSettings()
                    if settings.authorizationStatus == .notDetermined {
                        let allowed = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
                        if allowed { UIApplication.shared.registerForRemoteNotifications() }
                        NotificationCenter.default.post(name: .init("SFVGAPermissionChanged"), object: nil)
                    }
                }
        }
    }
}

struct Browser: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(context.coordinator.push, name: "sfvgaPush")
        configuration.userContentController.addUserScript(WKUserScript(source: PushBridge.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        configuration.allowsInlineMediaPlayback = true
        configuration.applicationNameForUserAgent = "SFVGAPreview/1.0"
        let view = WKWebView(frame: .zero, configuration: configuration)
        context.coordinator.permissionObserver = NotificationCenter.default.addObserver(
            forName: .init("SFVGAPermissionChanged"), object: nil, queue: .main
        ) { [weak view] _ in
            view?.evaluateJavaScript("window.dispatchEvent(new Event('sfvga-notification-permission'))", completionHandler: nil)
        }
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.isOpaque = true
        view.underPageBackgroundColor = UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)
        view.backgroundColor = UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)
        view.scrollView.backgroundColor = UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)
        view.scrollView.alwaysBounceHorizontal = false
        view.scrollView.bounces = false
        view.scrollView.isDirectionalLockEnabled = true
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.load(URLRequest(url: URL(string: "https://sfvga-cabe6-merged-preview.web.app/?preview=ff76043")!, cachePolicy: .reloadIgnoringLocalCacheData))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        let push = PushBridge()
        var permissionObserver: NSObjectProtocol?
        deinit {
            if let permissionObserver { NotificationCenter.default.removeObserver(permissionObserver) }
        }
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url {
                UIApplication.shared.open(url)
            }
            return nil
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
            if ["tel", "mailto", "sms"].contains(url.scheme ?? "") {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
        }
    }
}
