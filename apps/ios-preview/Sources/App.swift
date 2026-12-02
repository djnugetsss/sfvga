import SwiftUI
import WebKit
import UserNotifications

@main
struct SFVGAPreviewApp: App {
    @UIApplicationDelegateAdaptor(PushDelegate.self) var pushDelegate
    @StateObject private var startup = StartupState()
    @State private var requestingNotificationPermission = false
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
                    .transition(.opacity)
                }
            }
                // UIKit owns the outer edges so popup colors do not wait for a SwiftUI render.
                .background(Color.clear.ignoresSafeArea())
                .ignoresSafeArea(.keyboard)
                .task(id: startup.loading) {
                    // Ask once the first screen is visible, never over the launch cover.
                    guard !startup.loading, !startup.failed, !requestingNotificationPermission else { return }
                    requestingNotificationPermission = true
                    defer { requestingNotificationPermission = false }
                    let center = UNUserNotificationCenter.current()
                    let settings = await center.notificationSettings()
                    if settings.authorizationStatus == .notDetermined {
                        let allowed = (try? await center.requestAuthorization(options: [.alert, .sound, .badge])) ?? false
                        if allowed { UIApplication.shared.registerForRemoteNotifications() }
                        NotificationCenter.default.post(name: .init("SFVGAPermissionChanged"), object: nil)
                    } else if settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional {
                        // Keep existing installations registered without showing another prompt.
                        UIApplication.shared.registerForRemoteNotifications()
                    }
                }
        }
    }
}

final class StartupState: ObservableObject {
    @Published var dimmed = false
    var boundaryColor: Color { dimmed ? Color(red: 174 / 255, green: 159 / 255, blue: 148 / 255) : Color(red: 250 / 255, green: 246 / 255, blue: 239 / 255) }
    @Published var loading = true
    @Published var failed = false
    weak var webView: WKWebView?
    func retry() {
        failed = false
        loading = true
        webView?.reload()
    }
}

/// Paint every native fallback surface together, without implicit color animations.
final class PreviewWebView: WKWebView {
    private var dimmedBoundary = false

    func applyBoundary(dimmed: Bool) {
        dimmedBoundary = dimmed
        let color = dimmed
            ? UIColor(red: 174 / 255, green: 159 / 255, blue: 148 / 255, alpha: 1)
            : UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        UIView.performWithoutAnimation {
            backgroundColor = color
            underPageBackgroundColor = color
            scrollView.backgroundColor = color
            window?.backgroundColor = color
            window?.rootViewController?.viewIfLoaded?.backgroundColor = color
        }
        CATransaction.commit()
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        applyBoundary(dimmed: dimmedBoundary)
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        applyBoundary(dimmed: dimmedBoundary)
    }
}

struct Browser: UIViewRepresentable {
    @ObservedObject var startup: StartupState
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(context.coordinator, name: "sfvgaStartup")
        configuration.userContentController.add(context.coordinator, name: "sfvgaAppearance")
        configuration.userContentController.add(context.coordinator.push, name: "sfvgaPush")
        configuration.userContentController.addUserScript(WKUserScript(source: PushBridge.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        configuration.allowsInlineMediaPlayback = true
        configuration.applicationNameForUserAgent = "SFVGAPreview/1.0"
        let view = PreviewWebView(frame: .zero, configuration: configuration)
        context.coordinator.permissionObserver = NotificationCenter.default.addObserver(
            forName: .init("SFVGAPermissionChanged"), object: nil, queue: .main
        ) { [weak view] _ in
            view?.evaluateJavaScript("window.dispatchEvent(new Event('sfvga-notification-permission'))", completionHandler: nil)
        }
        context.coordinator.keyboardObserver = NotificationCenter.default.addObserver(
            forName: UIResponder.keyboardWillChangeFrameNotification, object: nil, queue: .main
        ) { [weak view] note in
            guard let view, let frame = note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect,
                  let window = view.window else { return }
            let screenFrame = window.screen.coordinateSpace.convert(frame, to: window)
            let overlap = window.bounds.intersection(screenFrame)
            let visible = !overlap.isNull && overlap.height > 120
            let inView = window.screen.coordinateSpace.convert(frame, to: view)
            let covered = view.bounds.intersection(inView)
            let available = max(100, view.bounds.height - (covered.isNull ? 0 : covered.height))
            view.evaluateJavaScript("window.dispatchEvent(new CustomEvent('sfvga-native-keyboard', {detail:{visible:\(visible ? "true" : "false"),height:\(available)}}))", completionHandler: nil)
        }
        context.coordinator.keyboardHideObserver = NotificationCenter.default.addObserver(
            forName: UIResponder.keyboardWillHideNotification, object: nil, queue: .main
        ) { [weak view] _ in
            view?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('sfvga-native-keyboard', {detail:{visible:false}}))", completionHandler: nil)
        }
        startup.webView = view
        context.coordinator.startup = startup
        view.navigationDelegate = context.coordinator
        view.uiDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = false
        let backGesture = UIScreenEdgePanGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.swipeBack(_:)))
        backGesture.edges = .left
        backGesture.delegate = context.coordinator
        view.scrollView.panGestureRecognizer.require(toFail: backGesture)
        view.addGestureRecognizer(backGesture)
        view.isOpaque = true
        view.applyBoundary(dimmed: false)
        view.scrollView.alwaysBounceHorizontal = false
        view.scrollView.bounces = false
        view.scrollView.isDirectionalLockEnabled = true
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.load(URLRequest(url: URL(string: "https://sfvga-cabe6-merged-preview.web.app/?preview=phone-polish-20261201")!, cachePolicy: .useProtocolCachePolicy))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {
        (view as? PreviewWebView)?.applyBoundary(dimmed: startup.dimmed)
    }

    class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, UIGestureRecognizerDelegate, WKScriptMessageHandler {
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.host == "sfvga-cabe6-merged-preview.web.app" else { return }
            if message.name == "sfvgaAppearance", let data = message.body as? [String: Any], let dimmed = data["dimmed"] as? Bool {
                (message.webView as? PreviewWebView)?.applyBoundary(dimmed: dimmed)
                var transaction = Transaction()
                transaction.disablesAnimations = true
                withTransaction(transaction) { startup?.dimmed = dimmed }
                return
            }
            guard message.name == "sfvgaStartup", message.body as? String == "ready" else { return }
            if let view = message.webView { NativePushRouting.attach(view) }
            withAnimation(.easeOut(duration: 0.22)) {
                startup?.loading = false
                startup?.failed = false
            }
        }
        func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
            guard let gesture = gestureRecognizer as? UIScreenEdgePanGestureRecognizer else { return true }
            let speed = gesture.velocity(in: gesture.view)
            return speed.x > 0 && abs(speed.x) > abs(speed.y)
        }
        weak var startup: StartupState?
        @objc func swipeBack(_ gesture: UIScreenEdgePanGestureRecognizer) {
            guard gesture.state == .ended, let view = startup?.webView else { return }
            let movement = gesture.translation(in: view)
            let speed = gesture.velocity(in: view)
            guard movement.x > 60 || (movement.x > 20 && speed.x > 250),
                  movement.x > abs(movement.y),
                  view.url?.host == "sfvga-cabe6-merged-preview.web.app" else { return }
            view.evaluateJavaScript("window.dispatchEvent(new Event('sfvga-back'))", completionHandler: nil)
        }
        func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
            (webView as? PreviewWebView)?.applyBoundary(dimmed: false)
            startup?.dimmed = false
            NativePushRouting.prepare(webView)
            // Keep the cover until React reports that its first screen is ready.
        }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            startup?.loading = false
            startup?.failed = true
        }
        let push = PushBridge()
        var permissionObserver: NSObjectProtocol?
        var keyboardObserver: NSObjectProtocol?
        var keyboardHideObserver: NSObjectProtocol?
        deinit {
            if let permissionObserver { NotificationCenter.default.removeObserver(permissionObserver) }
            if let keyboardObserver { NotificationCenter.default.removeObserver(keyboardObserver) }
            if let keyboardHideObserver { NotificationCenter.default.removeObserver(keyboardHideObserver) }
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
