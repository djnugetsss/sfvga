# Merged preview release review

**Decision:** suitable for preview testing. Broad release still needs the security and device checks below.

- [x] Ran the member, admin and Functions Jest suites (220 passed, eight todo), then all 23 isolated Functions integration tests. Verified Firestore and Storage rules in emulators. Type checks and lint passed. The integration tests cover expired/full payment correction, saved QR rejection after replacement, cross-member messaging restrictions, event deletion and account deletion.
- [x] Exercised 11 member routes with member and organizer fixtures and 11 admin routes in Chromium. Checked document overflow at 320, 375, 390, 430, 768 and 1280 CSS pixels. Page width checks alone cannot detect every clipped child or covered control.
- [x] Replaced the 720px admin registrations table on phones with labeled rows and matching loading placeholders. A populated fixture with a 110-character name and 200% root text size exposed 10px of overflow at 320px. The header now wraps and the retest measured zero page overflow at all six widths.
- [x] A failed profile read or an unconfirmed cache miss now gives existing members a retry action. The local Firestore emulator exhausted its thread limit during a throttled-network test, exposing the previous incorrect routing to profile setup.
- [x] Updated member viewport handling and fixed the Family Members direct-link back fallback.
- [x] Ticket snapshots now supply admin ticket details directly. For a 25-registration fixture, the redundant 25-query pass took 15.57–23.53ms in four local runs. Mapping the changed snapshot took 0.012–0.209ms. These are operation measurements, excluding network delivery of the snapshot. Ticket export waits for complete data.
- [x] Measured one local callable sequence in milliseconds. Create 438, edit 202, publish 33, list roles 1081, assign staff 568, start registration 525, submit payment confirmation 509, send message 510. These are emulator round trips without real payments or push delivery. They do not establish production cold-start times.
- [ ] Security release blockers: the shared Firestore event read rule includes drafts. Restricting this requires a compatible query and rules rollout across clients. The production dependency audit returned 1 critical, 80 high, 57 moderate and 11 low findings, including a critical tar advisory through Expo CLI. Assess reachability and test tooling upgrades with native builds. The tracked private-key-header scan returned zero matches. That scan is limited to the current tree and that credential format.
- [ ] Device verification: physical iOS and Android safe areas, keyboard behavior, screen-reader navigation, real SMS, background push and camera scanning. Test the exact organizer-supplied payment link with the banking app installed, without sending money.
- [ ] Full manual coverage of every role, permission denial, offline/retry state and interrupted flow remains open. See SFVGA-Security-Privacy-Review.md for organizational decisions on retention, public media and backups.

## December 1, 2026 — phone registration and notification follow-up

- [x] Date/time fields now shrink inside their cards; checked field and page bounds at 320, 375, 390, 430, 768 and 1280 CSS pixels in isolated Chromium QA. WebKit intrinsic date-field sizing is explicitly constrained; physical Safari verification remains below.
- [x] Member selection uses a bounded dialog with independent scrolling, search at 16px, focus trapping/restoration, and background scroll locking. Verified the final option among 82 fixture members at all four phone widths, without changing viewport scale.
- [x] Keyboard state now hides the member dock as well as the admin dock before a direct field tap. Native keyboard geometry is relayed to the embedded admin picker. Browser simulations cover direct taps, switching fields, resizing and dismissal; these are not physical-keyboard tests.
- [x] Added space above the Zelle settings panel. Simplified member payment instructions and made the optional payment note expandable. Preserved payer-name validation and the paid-registration success screen. Admin rows retain attendee, total, phone, payer and payment review controls; tickets remain collapsed and messages stay accessible.
- [x] Draft staff pages retain a Draft badge and permission-checked Publish event action. Created/published an isolated draft from Staff and verified admin sign-out afterward.
- [x] Actual member notifications now sort newest first; synthetic upcoming-event reminders follow. Announcement taps open the exact announcement. Admin push destinations survive member-to-admin authentication and retain registration anchors. Service-worker tap simulations verify the merged installation's origin and reuse/focus existing clients.
- [x] Automated checks: admin 69 passing tests, member 103, Functions 90; a further 20 isolated payment integration tests passed. Some pre-existing skipped/todo tests remain. Member/admin type checks and all three lint commands passed. Native iPhone preview built successfully.
- [x] Safe-area regressions for admin deletion/duplication dialogs, member confirmation, and mobile/desktop notification overlays passed in isolated browser QA.
- [x] With explicit user authorization, created a Sandbox APNs key restricted to org.sfvga.app.dev and uploaded it as the development key for SFVGA Preview iOS. Firebase confirmed the configured key. The downloaded private key remains outside Git with owner-only file permissions; its contents were not printed. The installed app’s aps-environment entitlement is development.
- [x] After confirming Rahil’s account ending 6320, sent clearly labeled member/admin test alerts only to that account’s saved devices. FCM accepted each test for four valid tokens and reported eleven older tokens unregistered. No other members were notified. Rahil confirmed that both alerts arrived on the iPhone and that tapping the admin alert opened the dashboard inside SFVGA Preview. This is user-confirmed device behavior; killed-app launch and every individual notification destination have not all been exercised. A separate app-scoped Production APNs key was subsequently created and configured; see the production verification below. The Sandbox key remains limited to development.
- [x] With explicit user approval, deployed only notifications_deliverMemberNotice, notifications_deliverAdminNotice and notifications_retryMemberNotices to the shared backend. These changes preserve announcement IDs, honor global push opt-outs and log only aggregate FCM error codes, without tokens. Firebase reported all three updates successful.
- [ ] Physical iOS/Safari keyboard, picker zoom, safe areas and Android push checks remain required. Browser bounds and simulation checks do not guarantee device behavior.

The active payment flow now uses Zelle instructions rather than payment URLs. Banking-app link-launch testing is therefore not applicable to this flow; no money was sent during testing.

- Deployment verification: merged member HTML/JavaScript, keyboard script and service worker match the reviewed build. The deployed admin Staff chunk includes the bounded picker and Draft publishing action. Original and partner hosting were not deployed.
- SFVGA Preview was built and installed successfully on the paired iPhone. The app was subsequently reopened successfully on the paired iPhone after push setup. Rahil subsequently confirmed both member/admin push alerts and the in-app admin tap destination; other physical-device checks above remain open.

## December 1, 2026 — production iOS push and first-use permissions

- [x] Created a separate Production APNs key scoped only to org.sfvga.app.dev, uploaded it to the matching Firebase iOS app, and verified both development and production rows in Firebase. Private keys remain outside Git with owner-only permissions.
- [x] Moved the first-launch notification authorization request until the first screen is ready. Existing permission decisions are respected; already-authorized installs register without another popup. Camera access remains contextual to the ticket scanner.
- [x] Debug device build, simulator build, Release archive and release-testing export succeeded. Verified the exported app has aps-environment=production and get-task-allow=false, then installed and launched it on the paired iPhone. No TestFlight/public upload, original-site deployment, shared function deployment or Android change was made in this follow-up.
- [x] Sent the specifically labeled production member/admin push tests only to Rahil's confirmed account. FCM accepted four valid saved tokens per test; eleven older tokens were unregistered. Rahil subsequently confirmed that production push works. This follow-up did not send alerts to other members.
- [ ] The first-install permission dialog still needs visual confirmation on a fresh iOS installation. The isolated simulator app built and launched, but its graphical UI is unavailable to the current computer-control surface. Existing phone permissions were not reset.


## December 1, 2026 — notification speed, payment clarity and compact review

- [x] Native and foreground-web notification taps now navigate through the mounted authenticated navigator instead of reloading the entire member app. Cold taps wait for sign-in/profile readiness; queued taps are cleared when the signed-in account changes. Service-worker taps focus/message a same-origin app, with an acknowledged fallback for older tabs.
- [x] Fingerprinted launch scripts/logo, Expo bundles and imported assets use immutable caching on merged Hosting. HTML, root compatibility scripts, push worker and Firebase configuration still revalidate. The iPhone wrapper uses normal HTTP caching. Versioned asset URLs change whenever their contents change.
- [x] Admin opening sends a ready token immediately and prefetches destination code while authentication completes. Server authorization remains required. Event saves update their cache only after server acknowledgement, removing the extra blocking read; live snapshots reconcile later changes. Registration snapshots update the list directly rather than triggering another download, and payment updates no longer restart unchanged ticket listeners.
- [x] Both event-list and event-detail Unpublish actions require confirmation. Cancellation leaves the event published; failure allows retry.
- [x] Payment instructions label the Zelle recipient email and amount, remove bank-app wording, and ask for the name used for payment in separate first/last boxes. The existing backend payerName contract is preserved. Admin registration rows use compact metadata and inline payment decisions, shorter expandable notes, and tickets collapsed even when opened from a notification. A manually opened ticket drawer stays open during live updates.
- [x] Automated checks: 105 mobile tests, 73 admin tests and 3 worker-routing tests passed; three pre-existing TODO tests remain. Mobile/admin type checks and lint passed. Expo production export, Vercel production build, iOS Release archive and release-testing export succeeded. No new dependency was added.
- [x] Isolated browser checks at 320, 375, 390 and 430 pixels: payment fields, keyboard/dock behavior, registration submission and persistent confirmation, compact registration list, note/ticket expansion, notification destinations, unpublish cancellation/confirmation and repeated admin sign-out. No real registrations, payments, account deletion or user notifications were used.

Measured on this Mac, not a physical-phone latency guarantee:

| Check | Before | After | Scope |
| --- | --- | --- | --- |
| Warm member notification to visible announcements | 238 ms; document reloaded | 23 ms; document retained | Local emulator, same test script |
| Repeat public website startup | 3,537 ms | 2,017 ms | One browser-context sample per version |
| Main JS transferred on repeat startup | 681,150 bytes | 0 bytes | HTTP cache confirmed |
| Cold public startup | 3,983 ms | 5,014 ms in final sample | Network-sensitive; follow-up samples ranged 3.3–5.6 seconds |
| Admin notification opening | Not measured before | 968 / 955 ms | Final isolated detail/registration destinations |
| Event edit saved acknowledgement | Not measured before | 124 ms | Isolated emulator; no photo upload |

Cold remote startup is not proven faster. Shared-function cold starts and real cellular/physical-device interaction latency remain unmeasured; this change does not deploy shared backend settings or paid always-on instances. The production-signed SFVGA Preview update was installed and launched on Rahil's paired iPhone. First-install permissions and every physical notification destination still require device QA; prior user-confirmed push delivery is recorded above. Original/partner Hosting, shared backend functions/rules, and Android were not deployed.

- Deployment verification: live member JavaScript and fingerprinted launch assets matched the production build byte-for-byte, immutable headers were present, and the push worker still revalidated. Live admin routes contained the unpublish confirmation, Zelle wording and shorter inline notes. Both merged preview deployments completed successfully.


## December 1, 2026 — Admin access, members and role assignment follow-up

- [x] Start loading the organization directory only after verified admin authorization, and prefetch the Members page. Authorized organization managers can see existing contact data immediately in event staff pickers while a fresh event-scoped request runs. Event-view-only staff cannot borrow the full directory; tested explicitly.
- [x] Organization role changes now update the affected cached member only after all server writes succeed. Controls release without waiting for the full directory refresh. President confirmations and protections remain in place. Partial failures still refresh current server state and display an error.
- [x] Saved event-role definitions appear immediately after server acknowledgement; background refresh preserves freshness. Existing event-role assignment cache updates remain in place.
- [x] Overlapping admin authorization calls share only their pending request for the same UID. Completed permissions are never cached by this helper; another UID gets an independent check.
- [x] While an authorized member views Profile, prepare one admin session in memory. It expires after 30 seconds, is consumed once, is cleared on sign-out, and cannot be taken by another UID. Failures fall back to a fresh opening attempt. Dashboard authorization and all mutation permissions remain server-enforced.
- [x] Prepared and tested concurrent independent permission lookups. After explicit user approval, deployed only auth_createAdminSession, auth_getAdminAccess, adminMembers_list, adminRoles_assign and eventAdminRoles_assign. The server still reads current Auth claims and role records. No billing settings, always-on instances, security rules, other functions, original Hosting or partner Hosting were changed.
- [x] Checks: 108 mobile, 78 admin and 91 functions tests passed; existing TODO/skipped integration tests remain. Mobile/admin/functions type checks and lint passed. Member production export, admin production build and the five-function deployment succeeded.
- [x] Isolated browser exercises covered Profile preparation, single-use token consumption across repeated open/sign-out cycles, member-directory prefetching, organization role assignment with its directory refresh deliberately blocked, and event-role assignment while the fresh scoped directory request was deliberately blocked. No production accounts or roles were changed and no real-user alerts were sent.

Local development/emulator observations, without a before/after production benchmark: prepared Admin access reached the dashboard in 0.9–2.8 seconds across runs; prefetched Members took 202–236 ms and repeat Members took 47–86 ms. In the final role run, organization assignment was acknowledged in 211 ms while directory refresh was blocked, event member selection was usable in 466 ms while scoped refresh was blocked, and event assignment was acknowledged in 31 ms. These do not establish physical-phone or cold Cloud Functions latency.

The final merged member bundle matched the live production export byte-for-byte and fingerprinted launch assets retained immutable caching. The merged admin deployment completed and live chunks were checked for directory preloading, member-cache updates and scoped placeholders. SFVGA Preview was terminated/relaunched successfully on the paired iPhone to load the update. Its visual behavior and actual cellular/phone timings still need user confirmation.


## December 1, 2026 — missing member replies follow-up

- [x] Read-only metadata inspection confirmed the reported organizer replies and their notifications were saved to the same current-event registration. A fresh member browser view displayed them. No real message was sent or deleted during diagnosis.
- [x] Member conversations reconnect on screen focus, app foreground, browser focus, connection recovery and a matching native/web notification tap. Old listeners and queued callbacks are cleaned up; stale callbacks cannot overwrite a refreshed conversation. Empty cache snapshots do not erase an already-visible thread. Read failures offer an in-app Retry action.
- [x] Push, service-worker and in-app message links carry the exact registration ID. The member screen fetches owned registrations for the linked event directly rather than waiting on the full cross-event list, and refuses to substitute a different registration. Repeated notifications after returning to the inbox reopen the correct thread.
- [x] The newest saved reply is revealed on opening a conversation. New replies follow the bottom when the user is near it; scrolling through older messages retains position.
- [x] Member and admin views mark incoming messages read once per latest message, skipping their own outgoing replies and duplicate snapshots. Audience context and server permissions remain unchanged.
- [x] Checks passed: 115 mobile tests, 79 admin tests and 3 service-worker routing tests; three existing TODO tests remain. Mobile/admin type checks, lint, member production export and admin production build passed.
- [x] Final unmocked browser run used separate fictional member/admin accounts with real local Auth, Firestore and callable emulators. Admin reply appeared live on member; member reply appeared live on admin; a reply sent while member was offline appeared after reconnect plus a simulated push tap without reloading the document. Repeated taps reopened the exact conversation, the latest reply was inside the visible phone area, and 320/375/390/430-pixel layouts had no horizontal overflow. Initial invalid paid test fixtures caused unrelated ticket-trigger retries; the final run used a valid unpaid registration and required no transport or receipt stubs.
- [x] Deployed only merged member/admin previews. Live member JavaScript matched the tested export byte-for-byte, the worker preserved exact registration links, and the admin message chunk included incoming-only read receipts. No shared backend, security rules, original Hosting or partner Hosting deployment was made.

Physical iPhone verification remains pending because Rahil was unavailable to check the phone. No real-user push test or phone relaunch was performed in this follow-up. Fully closing/reopening SFVGA Preview loads the updated web build; the native wrapper itself did not change.

## December 2, 2026 — popup edge flash follow-up

- [x] Fixed the shared member/admin appearance observer to detect React Native modals from their first mounted `aria-modal` frame, before the animated dialog receives its role. Appearance changes now run before paint rather than waiting another animation frame. Fullscreen panels retain the cream canvas, white fullscreen modal shells are normalized, and stacked dialogs use the top visible dialog.
- [x] Admin appearance setup loads before hydration. Embedded admin appearance messages still require the matching visible frame, source and origin.
- [x] Native wrapper now paints the WebView, scroll surface, window and root background together immediately without implicit animations. Existing keyboard, safe-area layout, push and navigation behavior are preserved.
- [x] Six appearance tests and 194 member/admin regression tests passed; three existing TODO cases remain. Admin typecheck/lint and member production export passed. Local browser QA covered admin delete/duplicate confirmations, member sign-out, fullscreen/mobile and centered/desktop notifications, dismissals and untrusted messages. All 22 sampled opening/closing animation frames had the correct boundary, including the first frame before role=dialog existed. No destructive action was accepted.
- [x] iOS Release archive compiled successfully. Production export/install remains blocked: Xcode reports no signed-in account and no distribution certificate/private key. The existing production-push build was not replaced with a development build. Physical-device visual confirmation remains pending after signing is restored.

Only merged preview frontend deployments are included. No shared backend, rules, original site or partner site changes.

Deployment verification: both merged preview releases completed. The live member fingerprinted popup script and live admin popup script match the tested source byte-for-byte; admin HTML includes the pre-hydration script setup.

## December 2, 2026 — scanner camera and torch

- [x] Scanner uses fullscreen presentation while retaining its top back/header controls. The iPhone wrapper extends only the active scanner beneath the bottom safe area, leaving the rest of the app's layout unchanged. Flashlight remains a floating control over the camera, with no opaque footer added.
- [x] Installed Expo 52 web camera implementation does not consume enableTorch. Web scanner now applies torch constraints to its own live camera track, verifies reported hardware state, blocks overlapping toggles, and reports unsupported/failed requests instead of showing false success.
- [x] Added an iPhone native torch bridge for the trusted merged main-frame origin. It checks active scanning, foreground state, camera authorization and hardware availability, locks device configuration, and returns hardware mode or error. Torch turns off on scanner exit, navigation and background; web also clears its control state on background. No camera permission bypass or new capture session is used.
- [x] 120 mobile tests passed (one existing TODO), including five new torch tests. Typecheck, lint, web production export and native Release archive passed.
- [ ] Physical LED and edge-to-edge viewfinder checks remain pending: production export still fails because Xcode has no signed-in account and no distribution signing identity/private key. No development build was installed over the working production-push app. Browser/device support for torch varies and unsupported cameras receive clear feedback.

## December 2, 2026 — upcoming-event reminders

- [x] Read-only deployed-function inspection confirmed notifications_eventReminder is ACTIVE in us-central1. Its previous source sends only a day-before push at 9 AM Pacific, marks registration flags even without tokens, and does not separately check the global push opt-out.
- [x] Prepared a replacement with three-day and day-before reminders for confirmed paid/free registrations, named event/date/time/location and a ticket link. LA calendar calculations handle DST/year/month changes. At 9 AM Pacific reminders become eligible; hourly daytime checks through 7 PM handle late signups and temporary failures, with no duplicate scheduled success per member/start date/period. Separate registrations for one member share a delivery record. Legacy day-before sent flags are preserved.
- [x] Before claiming, recheck event publication/start date, registration ownership/eligibility, current user and notification preferences. Missing tokens do not consume the reminder. Failed sends release their transaction lease and remain retryable. Delivery is best-effort: a crash after provider acceptance but before saving success can still duplicate a push, and a success on one device does not guarantee display on every saved device.
- [x] 105 functions tests and 121 mobile tests passed, plus four notification-worker tests. Existing skipped/TODO cases remain. Functions build/lint/typecheck and mobile typecheck passed. Tests cover both reminder days, repeat jobs, multi-registration deduplication, preferences, no-token recovery, failed sends, lease ownership, stale event/registration state, legacy flags, calendar boundaries and ticket routing. These are automated mocked-delivery tests; no real-user alert was sent.
- [ ] Shared reminder-function deployment requires the user's separate approval under the existing backend restriction. The original app shares this job, so no backend deployment has been made as part of this change yet. Only the merged frontend ticket routing can be deployed independently.

## December 2, 2026 — iPhone signing follow-up

Xcode's GUI confirms the Apple account is signed in even though xcodebuild export reports No Accounts. Organizer Release Testing successfully used the existing Cloud Managed Apple Distribution certificate to prepare the current scanner/popup archive. The signed IPA was preserved at /private/tmp/sfvga-scanner-signed/SFVGAPreview.ipa and its extracted app at /private/tmp/sfvga-scanner-signed/Payload/SFVGAPreview.app. Signature verification passed, aps-environment is production, get-task-allow is false, and the provisioning profile includes Rahil's paired iPhone. No new credential was created and no TestFlight upload was performed.

Installation remains pending: the iPhone was initially available, then became unavailable before installation. Two install attempts failed with CoreDevice usage-assertion/connectivity errors. The existing installed app was not replaced. Resume with the saved verified package once the phone is unlocked and reliably connected; physical flashlight and scanner-bottom checks are still pending.
