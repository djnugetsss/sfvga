import SwiftUI
import WebKit
import UserNotifications

@main
struct SFVGAPreviewApp: App {
    @UIApplicationDelegateAdaptor(PushDelegate.self) var pushDelegate
    @StateObject private var startup = StartupState()
    var body: some Scene {
        WindowGroup {
            ZStack {
                Browser(startup: startup)
                if startup.loading || startup.failed {
                    VStack(spacing: 0) {
                        Image("LaunchLogo").resizable().scaledToFit().frame(width: 144, height: 144)
                        Text("SFVGA").font(.custom("Georgia-Bold", size: 40))
                            .foregroundStyle(Color(red: 110 / 255, green: 74 / 255, blue: 52 / 255)).padding(.top, 24)
                        Text("San Fernando Valley\nGujarati Association")
                            .font(.system(size: 16)).multilineTextAlignment(.center)
                            .foregroundStyle(Color(red: 90 / 255, green: 81 / 255, blue: 71 / 255)).padding(.top, 8)
                        Rectangle().fill(Color(red: 192 / 255, green: 145 / 255, blue: 47 / 255))
                            .frame(width: 40, height: 2).padding(.top, 24)
                        if startup.failed {
                            Text("Couldn’t connect to SFVGA.").padding(.top, 24)
                            Button("Try again") { startup.retry() }.padding()
                        }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(red: 250 / 255, green: 246 / 255, blue: 239 / 255))
                }
            }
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

final class StartupState: ObservableObject {
    @Published var loading = true
    @Published var failed = false
    weak var webView: WKWebView?
    func retry() {
        failed = false
        loading = true
        webView?.reload()
    }
}

struct Browser: UIViewRepresentable {
    @ObservedObject var startup: StartupState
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
        startup.webView = view
        context.coordinator.startup = startup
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
        weak var startup: StartupState?
        func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
            startup?.loading = false
            startup?.failed = false
        }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            startup?.loading = false
            startup?.failed = true
        }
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
