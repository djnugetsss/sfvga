import SwiftUI
import WebKit
import UserNotifications
import AVFoundation

@main
struct SFVGAPreviewApp: App {
    @UIApplicationDelegateAdaptor(PushDelegate.self) var pushDelegate
    @StateObject private var startup = StartupState()
    @State private var requestingNotificationPermission = false
    var body: some Scene {
        WindowGroup {
            ZStack {
                Browser(startup: startup)
                    .ignoresSafeArea(.container, edges: startup.scanning ? .bottom : [])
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
                // Keep the native edge painter behind both web content and the launch cover.
                .background(PreviewBoundary(startup: startup).ignoresSafeArea())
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
    @Published var scanning = false
    @Published var dimmed = false
    var boundaryColor: Color { dimmed ? Color(red: 174 / 255, green: 159 / 255, blue: 148 / 255) : Color(red: 250 / 255, green: 246 / 255, blue: 239 / 255) }
    @Published var loading = true
    @Published var failed = false
    weak var webView: WKWebView?
    weak var boundaryView: PreviewBoundaryView?
    func retry() {
        failed = false
        loading = true
        webView?.reload()
    }
}

final class PreviewBoundaryView: UIView {
    override class var layerClass: AnyClass { CAGradientLayer.self }
    func paint(top: UIColor, bottom: UIColor) {
        guard let gradient = layer as? CAGradientLayer else { return }
        gradient.colors = [top.cgColor, top.cgColor, bottom.cgColor, bottom.cgColor]
        gradient.locations = [0, 0.5, 0.5, 1]
    }
}

struct PreviewBoundary: UIViewRepresentable {
    @ObservedObject var startup: StartupState
    func makeUIView(context: Context) -> PreviewBoundaryView {
        let view = PreviewBoundaryView()
        view.isUserInteractionEnabled = false
        startup.boundaryView = view
        if let webView = startup.webView as? PreviewWebView {
            webView.boundaryView = view
            webView.refreshBoundary()
        }
        return view
    }
    func updateUIView(_ view: PreviewBoundaryView, context: Context) {
        (startup.webView as? PreviewWebView)?.refreshBoundary()
    }
}

/// Paint fallback surfaces without inserting layers above SwiftUI's rendered content.
final class PreviewWebView: WKWebView {
    weak var boundaryView: PreviewBoundaryView?
    private var topBoundary = UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)
    private var bottomBoundary = UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)

    private func boundaryColor(_ hex: String?) -> UIColor? {
        guard let hex, hex.count == 7, hex.first == "#", let value = UInt(hex.dropFirst(), radix: 16) else { return nil }
        return UIColor(red: CGFloat((value >> 16) & 255) / 255,
                       green: CGFloat((value >> 8) & 255) / 255,
                       blue: CGFloat(value & 255) / 255, alpha: 1)
    }

    func applyBoundary(dimmed: Bool, top: String? = nil, bottom: String? = nil) {
        let fallback = dimmed
            ? UIColor(red: 174 / 255, green: 159 / 255, blue: 148 / 255, alpha: 1)
            : UIColor(red: 250 / 255, green: 246 / 255, blue: 239 / 255, alpha: 1)
        topBoundary = boundaryColor(top) ?? fallback
        bottomBoundary = boundaryColor(bottom) ?? fallback
        refreshBoundary()
    }

    func refreshBoundary() {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        UIView.performWithoutAnimation {
            backgroundColor = topBoundary
            underPageBackgroundColor = bottomBoundary
            scrollView.backgroundColor = bottomBoundary
            window?.backgroundColor = topBoundary
            boundaryView?.paint(top: topBoundary, bottom: bottomBoundary)
        }
        CATransaction.commit()
    }

    override func didMoveToWindow() {
        super.didMoveToWindow()
        refreshBoundary()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        refreshBoundary()
    }
}

struct Browser: UIViewRepresentable {
    @ObservedObject var startup: StartupState
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.userContentController.add(context.coordinator, name: "sfvgaStartup")
        configuration.userContentController.add(context.coordinator, name: "sfvgaAppearance")
        configuration.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "sfvgaScanner")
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
        view.boundaryView = startup.boundaryView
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
        (view as? PreviewWebView)?.refreshBoundary()
    }

    class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, UIGestureRecognizerDelegate, WKScriptMessageHandler, WKScriptMessageHandlerWithReply {
        private var scannerActive = false
        private var torchDevice: AVCaptureDevice?
        private var backgroundObserver: NSObjectProtocol?

        override init() {
            super.init()
            backgroundObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main
            ) { [weak self] _ in self?.turnTorchOff() }
        }

        private func turnTorchOff() {
            guard let device = torchDevice, device.hasTorch else { return }
            do {
                try device.lockForConfiguration()
                defer { device.unlockForConfiguration() }
                device.torchMode = .off
            } catch { /* Camera shutdown also releases the torch. */ }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                                   replyHandler: @escaping (Any?, String?) -> Void) {
            guard message.name == "sfvgaScanner", message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.protocol == "https",
                  message.frameInfo.securityOrigin.host == "sfvga-cabe6-merged-preview.web.app",
                  let data = message.body as? [String: Any] else {
                replyHandler(nil, "Scanner request is not allowed."); return
            }
            if let active = data["active"] as? Bool {
                scannerActive = active
                startup?.scanning = active
                if !active { turnTorchOff() }
                replyHandler(["on": false], nil); return
            }
            guard let on = data["torch"] as? Bool, scannerActive,
                  UIApplication.shared.applicationState == .active,
                  AVCaptureDevice.authorizationStatus(for: .video) == .authorized,
                  let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
                  device.hasTorch, device.isTorchAvailable, device.isTorchModeSupported(on ? .on : .off) else {
                replyHandler(nil, "Flashlight is unavailable on this camera."); return
            }
            do {
                try device.lockForConfiguration()
                defer { device.unlockForConfiguration() }
                if on { try device.setTorchModeOn(level: AVCaptureDevice.maxAvailableTorchLevel) }
                else { device.torchMode = .off }
                torchDevice = device
                replyHandler(["on": device.torchMode == .on], nil)
            } catch { replyHandler(nil, "The camera could not switch the flashlight. Try again.") }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.host == "sfvga-cabe6-merged-preview.web.app" else { return }
            if message.name == "sfvgaAppearance", let data = message.body as? [String: Any], let dimmed = data["dimmed"] as? Bool {
                (message.webView as? PreviewWebView)?.applyBoundary(dimmed: dimmed, top: data["topColor"] as? String, bottom: data["bottomColor"] as? String)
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
            turnTorchOff()
            scannerActive = false
            startup?.scanning = false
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
            turnTorchOff()
            if let backgroundObserver { NotificationCenter.default.removeObserver(backgroundObserver) }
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
