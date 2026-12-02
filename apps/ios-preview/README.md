# SFVGA Preview for iPhone

This SwiftUI/WKWebView demo loads the merged preview and bridges native notification permission and Firebase token registration to the signed-in web app. The native handler accepts messages only from the main frame at the merged preview HTTPS host.

Download the Firebase iOS configuration for app org.sfvga.app.dev to Sources/GoogleService-Info.plist. This file is ignored by Git. Generate the Xcode project with xcodegen generate, then build the SFVGAPreview scheme using signing team 9P73N4P82X. Apple development signing requires the account's certificate and provisioning access.

The push entitlement and FirebaseMessaging dependency are configured. Firebase also has the app-scoped APNs authentication keys configured. No APNs private key is included in this repository.

Validate delivery using only a confirmed test account and its saved devices. Member and admin notification taps are routed to the appropriate in-app destination.

## First-use permissions

The iPhone shell asks for notification permission once the first web screen is ready. iOS remembers the decision: updates and ordinary reopens do not show the permission dialog again. Already-authorized installations register with APNs on launch, and the signed-in member app synchronizes the FCM token. The permission result is relayed back to the web app, including when permission is granted before sign-in.

Camera permission is requested by the scanner when an authorized staff member uses it. Event-photo selection uses the system picker. There is no first-launch request for contacts, microphone, tracking or location because these are not required for the app's current features.

## Production push

Separate app-scoped Sandbox and Production APNs keys are configured in Firebase for org.sfvga.app.dev. Private key files must stay outside this repository. A Release build alone does not establish production push signing: archive and export with a distribution method, then verify the exported app's aps-environment is production. The December 1 release-testing export passed this entitlement check and was installed locally on Rahil's paired iPhone. No TestFlight upload or public release was performed.

The native notification handler opens member and admin destinations inside SFVGA. Test delivery only to an explicitly confirmed account; FCM acceptance by itself does not prove that an alert appeared on the phone.
