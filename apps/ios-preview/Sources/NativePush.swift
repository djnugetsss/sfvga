import UIKit
import WebKit
import UserNotifications
import FirebaseCore
import FirebaseMessaging

final class PushDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        FirebaseApp.configure()
        UNUserNotificationCenter.current().delegate = self
        return true
    }
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Messaging.messaging().apnsToken = token
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completion: @escaping () -> Void) {
        let info = response.notification.request.content.userInfo
        var data: [String: String] = [:]
        for key in ["type", "eventId", "registrationId", "announcementId"] { if let value = info[key] as? String { data[key] = value } }
        Task { @MainActor in NativePushRouting.open(data); completion() }
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completion: @escaping (UNNotificationPresentationOptions) -> Void) {
        completion([.banner, .sound, .list])
    }
}

final class PushBridge: NSObject, WKScriptMessageHandler {
    static let script = """
    (() => {
      const waiting = new Map();
      window.SFVGAPushReply = (id, value, error) => {
        const job = waiting.get(id); if (!job) return;
        waiting.delete(id); clearTimeout(job.timer);
        error ? job.reject(new Error(error)) : job.resolve(value);
      };
      const call = action => new Promise((resolve, reject) => {
        const id = String(Date.now()) + Math.random();
        const timer = setTimeout(() => { waiting.delete(id); reject(new Error('Notification setup timed out. Try again.')); }, 25000);
        waiting.set(id, {resolve, reject, timer});
        window.webkit.messageHandlers.sfvgaPush.postMessage({id, action});
      });
      window.SFVGAPush = { permission: () => call('permission'), request: () => call('request'), token: () => call('token') };
    })();
    """

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.protocol == "https",
              message.frameInfo.securityOrigin.host == "sfvga-cabe6-merged-preview.web.app",
              let body = message.body as? [String: String],
              let id = body["id"], let action = body["action"], let view = message.webView else { return }
        Task { @MainActor in
            do {
                let value: Any
                switch action {
                case "permission":
                    let settings = await UNUserNotificationCenter.current().notificationSettings()
                    value = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
                        ? "granted" : settings.authorizationStatus == .denied ? "denied" : "undetermined"
                case "request":
                    let granted = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
                    if granted { UIApplication.shared.registerForRemoteNotifications() }
                    value = granted
                case "token":
                    UIApplication.shared.registerForRemoteNotifications()
                    for _ in 0..<100 {
                        if Messaging.messaging().apnsToken != nil { break }
                        try await Task.sleep(nanoseconds: 150_000_000)
                    }
                    guard Messaging.messaging().apnsToken != nil else {
                        throw NSError(domain: "SFVGA", code: 1, userInfo: [NSLocalizedDescriptionKey: "Apple notification registration did not finish. Try again."])
                    }
                    value = try await Messaging.messaging().token()
                default: return
                }
                reply(view, id: id, value: value, error: NSNull())
            } catch {
                reply(view, id: id, value: NSNull(), error: error.localizedDescription)
            }
        }
    }
    @MainActor private func reply(_ view: WKWebView, id: String, value: Any, error: Any) {
        guard let data = try? JSONSerialization.data(withJSONObject: [id, value, error]),
              let json = String(data: data, encoding: .utf8) else { return }
        view.evaluateJavaScript("window.SFVGAPushReply(...\(json))", completionHandler: nil)
    }
}

/** Queue cold-start taps until the authenticated web app has mounted its navigation. */
@MainActor final class NativePushRouting {
    static weak var view: WKWebView?
    static var ready = false
    static var pending: [String: String]?
    static func prepare(_ webView: WKWebView) { view = webView; ready = false }
    static func attach(_ webView: WKWebView) { view = webView; ready = true; flush() }
    static func open(_ data: [String: String]) { pending = data; flush() }
    private static func flush() {
        guard ready, let view, view.url?.host == "sfvga-cabe6-merged-preview.web.app", let data = pending,
              let encoded = try? JSONSerialization.data(withJSONObject: data), let json = String(data: encoded, encoding: .utf8) else { return }
        pending = nil
        view.evaluateJavaScript("window.dispatchEvent(new CustomEvent('sfvga-push-open', {detail:\(json)}))", completionHandler: nil)
    }
}
