# SFVGA Preview for iPhone

This SwiftUI/WKWebView demo loads the merged preview and bridges native notification permission and Firebase token registration to the signed-in web app. The native handler accepts messages only from the main frame at the merged preview HTTPS host.

Download the Firebase iOS configuration for app org.sfvga.app.dev to Sources/GoogleService-Info.plist. This file is ignored by Git. Generate the Xcode project with xcodegen generate, then build the SFVGAPreview scheme using signing team 9P73N4P82X. Apple development signing requires the account's certificate and provisioning access.

The push entitlement and FirebaseMessaging dependency are configured. Firebase Cloud Messaging also needs an APNs authentication key or certificate uploaded in the Firebase console for this iOS app. No APNs private key is included. Until that credential is supplied, enabling phone permission and saving a token does not establish notification delivery.

Validate delivery using only a dedicated test account and its device token. Opening a notification currently opens the app, and the member can view its Notifications inbox.
