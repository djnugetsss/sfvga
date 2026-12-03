# SFVGA backend and release handoff

Copy the instructions below into Claude in the SFVGA repository. Use the final Rahil-Work commit supplied with this handoff. This is a setup and acceptance checklist, not a claim that a newly configured Firebase project is already verified.

---

Set up the SFVGA merged app from Rahil-Work in **my own Firebase/Google Cloud project and my own deployment accounts**. Preserve the merged app's features and design. Do not connect to Rahil's project, request his secrets, copy his private keys, or deploy over his sites. Inspect the actual repository before making changes; report any mismatch between this checklist and the code. Implement and independently test the setup rather than only recommending settings. TestFlight is optional; use the existing app's actual distribution method and verify the resulting installed app.

## 1. Establish project and deployment boundaries

- Confirm the exact Git commit, my Firebase project ID, billing account, Firestore location, Storage bucket, member domain, admin domain, Apple team, and existing App Store bundle identifier. Do not guess or reuse the preview bundle ID/team. Preserve the existing published app's identity if this is an update to that app.
- Use separate development/test and production environments. Never run destructive tests or send test pushes to real members. Keep production unchanged until the new environment passes acceptance checks.
- Replacing an existing Firebase configuration does not migrate users or records. Existing Auth UIDs must remain linked to their own profiles and registrations. Inventory both projects, make a private backup, and prepare an explicit mapping/migration plan if data must move. Do not import Rahil's personal-project member data without separate authorization.
- Use Node 22 for Functions and the repository's pinned pnpm/lockfile. Keep `patches/` and pnpm patchedDependencies: they adapt security-patched dependencies to the current Expo tooling. Do not casually remove overrides or upgrade the Expo/React Native SDK during migration.

## 2. Public client configuration and origins

Register the needed Firebase Web apps. Set only my project's public client values in the deployment environment:

Member (`apps/mobile`): `EXPO_PUBLIC_FIREBASE_API_KEY`, `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`, `EXPO_PUBLIC_FIREBASE_PROJECT_ID`, `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`, `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `EXPO_PUBLIC_FIREBASE_APP_ID`, `EXPO_PUBLIC_FIREBASE_VAPID_KEY`, and `EXPO_PUBLIC_ADMIN_WEB_URL`.

Admin (`apps/admin-web`): `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, and `NEXT_PUBLIC_MEMBER_WEB_ORIGIN`.

- Public Firebase client configuration is embedded in browser/app code. It is not an Admin SDK credential. Moving it into an environment variable does not make the compiled value secret. Protect data through Auth, server authorization and rules.
- Never expose service-account JSON, APNs private keys, SMTP passwords, QR secrets, refresh tokens or signing credentials in source, public variables, logs, chat or build artifacts. Use platform-managed credentials and Secret Manager. Scan without printing secret values.
- Review every old domain/project reference, including `.firebaserc`, hosting configs, service-worker generated configuration, iframe CSP, trusted origin/message checks, notification click URLs and native WebView allowed origins. Replace deployment references deliberately; do not replace historical documentation strings blindly.
- Set Auth authorized domains to the actual member/admin/auth domains. Set matching reCAPTCHA/API-key domain restrictions without breaking Firebase SMS. Use separate platform keys where necessary; restrict APIs to services actually required by the Firebase SDK. Test sign-in and refresh after restricting. Do not disable Firebase verification or SMS abuse protection.
- Production must have `EXPO_PUBLIC_PAYMENT_TEST_MODE` and `NEXT_PUBLIC_PAYMENT_TEST_MODE` absent/false, and no emulator environment variables. `*_FIRESTORE_EMULATOR_PORT` is local QA configuration only.

## 3. Firebase services, rules and indexes

- Enable billing as required for Functions, real SMS, Storage and managed Firestore exports. Configure budget alerts and appropriate quotas. A budget alert does not cap or stop spending.
- Enable Phone Authentication; enable Email/Password only where the admin flows require it. Configure SMS country policy and quotas. Use Firebase fictional test phone numbers in development. Verify first sign-in, resend, back/retry, throttling, expired code and recent reauthentication. Never bypass reCAPTCHA to make testing pass.
- Create the `(default)` Firestore database with a deliberate permanent location. Create the actual default Storage bucket in production mode if supported features need it.
- Deploy the repository's `firestore.rules`, `firestore.indexes.json`, and `storage.rules`; do not open the database/bucket in test mode. Wait for indexes to be READY. Do not deploy rules from an older partner branch.
- Draft events must be private: public/member lists query only published/ended events. Presidents and authorized organization roles can read/manage permitted drafts. Event-scoped staff read only assigned events. Roll out compatible queries to every client using this backend before tightening shared rules.
- Verify rules in real emulators for cross-member records/messages, role escalation, client registration/payment writes, uploads, notices, audit logs, drafts and scoped staff. Server Admin SDK operations bypass rules, so separately test callable authorization.
- Core collections and subcollections must be generated by current application code, not invented manually: users/familyMembers/notifications/adminNotifications; events/registrations/messages/tickets/roles/roleDefinitions/announcements; organization role definitions/grants/audit logs; account-deletion jobs; notification delivery/lease records; and backupJobs. Inspect source for exact names and fields.

## 4. Deploy the actual backend

- Deploy the exports in `functions/src/index.ts` using the repository's `scripts/prepare-functions-deploy.mjs` predeploy. It compiles shared workspace packages, builds Functions, vendors local packages, carries audited npm overrides, and generates the Cloud Build npm lockfile. Do not deploy raw TypeScript/workspace links without this packaging step.
- Enable the required Cloud Functions, Cloud Run, Cloud Build, Artifact Registry, Eventarc, Pub/Sub, Scheduler, Secret Manager and Firestore APIs through the Firebase deployment process. Preserve intended regions and do not add minimum instances or billing settings without approval.
- Create a new strong `QR_SIGNING_KEY` in **my project's Secret Manager** and grant only consuming runtime functions access. Bind it exactly as source requires. Do not reuse Rahil's secret; existing QR tickets from another project/secret need an explicit reissue plan.
- Review `DEV_BOOTSTRAP_SECRET` and the development bootstrap callable. It must not provide public production admin provisioning. Bootstrap the first president only through an audited owner-controlled procedure; disable/delete bootstrap access afterward. Never grant every authenticated user admin access.
- Optional SMTP requires my own `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` and provider authorization. Keep the password server-side. Verify no configured email integration is required for core ticket display; do not claim email delivery without testing it.
- Deploy and verify event lifecycle, registration/payment/correction/messaging, ticket validation/revocation, roles, account deletion/name purge, notification delivery/retries/reminders and backups. Compare actual deployed exports/schedules to source. A successful deploy alone does not establish working behavior.
- Legacy gallery/document upload/moderation placeholders are intentionally not exported. The UI already marks unsupported features unavailable. Do not restore throwing stubs or describe these as working uploads. Preserve unrelated functions in an existing project until audited; do not use a blanket deletion command.

## 5. Roles, payment and tickets

- Seed role definitions with the current authenticated, authorized flow. President is the protected system role with full access; only presidents may manage president access. Enforce last-president protection. Vice president and other roles receive only the source-defined capabilities; ordinary members cannot create/edit roles or grant themselves access.
- Keep event roles separate, scoped to the event and activation/expiration period. Verify assignment/revocation on both server and client, including loss of access while a page is open. Role notifications must name the relevant role/event.
- Payments use **manual Zelle confirmation**, not Stripe, a payment URL or a webhook. Confirm the receiving email with SFVGA leadership before launch (current app shows `sfvgabod@gmail.com`). Show the exact amount and receiving email; require the payer's first/last name to match the payment. The user returns and finishes registration; an admin verifies paid registrations.
- Never trust client prices or an “I've paid” tap as proof of payment. Verify server pricing/capacity, paid/free transitions, corrections and retries. Free registration must not create an unnecessary payment-review alert.
- Cancellation revokes tickets/releases capacity and preserves payment history. It does not automatically refund a Zelle transfer. If money was paid, report that an organizer must handle any refund.
- Ticket scanning must validate signatures, event, eligibility, current ticket generation/revision, revocation and check-in state on the server. Test old screenshots after correction/replacement/cancellation/deletion and duplicate scans. Do not replace this with client-only QR decoding.

## 6. Push and device configuration

- Configure Firebase Cloud Messaging for my project. Generate my Web Push VAPID configuration; build the messaging service worker from my public config with `scripts/write-firebase-messaging-config.mjs`. Serve it on the correct member origin and verify notification tap behavior.
- For the existing iOS app, register its real bundle ID in my Firebase project. Use my own downloaded Firebase iOS configuration, Apple team signing/provisioning and APNs authentication key with the correct Team ID, Key ID, topic and environment. Upload the private `.p8` directly to Firebase; never commit or share it. Verify production APNs for distributed builds and sandbox only when applicable.
- The repository includes both Expo mobile sources and `apps/ios-preview`, a Swift/WebView preview shell. Do not assume these are interchangeable. Choose the actual distribution target and update its Firebase configuration, bundle ID, team, hosted URL, trusted origins and native push/torch bridges together. Audit `project.yml`, entitlements, native configuration and App.swift; the preview values belong to Rahil's demo.
- Keep Push Notifications/background remote-notification capabilities and entitlements consistent with signing. Rebuild/install after native changes; a web deployment cannot change entitlements or private native configuration. TestFlight is not mandatory: independently test the actual install/distribution route selected for the final app.
- Ask for notifications with clear context during first-use onboarding and respect denial/opt-out. Request camera only when scanning, photos only when choosing a photo; do not request unused microphone/location permissions. Verify denial and Settings recovery without repeated prompts.
- Verify saved tokens belong to the correct signed-in account/project, refresh/removal/sign-out handling, preference checks, and authorized admin notice recipients even when the admin dashboard is closed. Tokens remain private member data.
- Test member/admin push foreground, background and cold-start taps. Tapping must open the exact event, registration, message, announcement or ticket destination inside the app, with safe authentication/permission handling. Do not mark provider acceptance as physical display verification.
- Test both three-day and day-before event reminders, late signup/retry, opt-out, cancellation/event changes and duplicate suppression. Verify the actual Pacific-time schedules. Do not send test alerts to real-user groups.
- Android is a separate follow-up: use my project's Android registration, package ID, signing SHA fingerprints, google-services.json and notification channel/runtime permission configuration; do not mark Android tested until independently verified.

## 7. Backups, deletion and organization policies

- Create a separate private backup bucket in my project, with uniform bucket-level access and public access prevention. Set `FIRESTORE_BACKUP_BUCKET` or use the source default `${projectId}-firestore-backups`. Scope the 30-day lifecycle to the backup prefixes, not unrelated organization uploads.
- The backup runtime needs `datastore.databases.export` and `datastore.operations.get`. Use an export-only role, not restore/delete permissions. Verify the Firestore service agent has the necessary access to the chosen bucket. Preserve existing IAM bindings and use etags; do not grant allUsers/public access.
- Deploy `backups_dailyExport`; verify its 2AM America/Los_Angeles scheduler, retries, stored operation and completed state. Test an actual export and restore a fictional fixture in an isolated database. Never run the restore drill over production records. Assign an SFVGA backup owner, alerts and recovery objectives. Inventory old/manual exports separately; a lifecycle on the new bucket does not delete old copies elsewhere.
- Preserve the in-app self-service deletion flow, confirmation and recent authentication. Test only fictional accounts. The current interim policy retains deleted-account attendee/payer names until six months after event end, then anonymizes them; unrelated profile/contact/family/private-message/token data is removed and tickets are invalidated. Verify the daily worker and retry paths. The president must review retention and any legal holds before this is treated as final organizational policy.
- Privacy/terms/deletion pages use San Fernando Valley Gujarati Association (SFVGA), contact `sfvgabod@gmail.com`; no developer's personal contact. Update disclosures to the actual services/data/retention and hosting organization. Keep required signup acceptance/version/timestamp recording. Obtain leadership/legal review as appropriate; do not claim legal compliance from a code audit alone.

## 8. Acceptance and delivery

- Run frozen-lockfile install, workspace builds, typechecks, lint, member/admin/Functions tests, real emulator integrations, rules tests, worker tests and audits. Record passed/skipped/TODO counts accurately. Scan for privileged secrets without printing them. Independently install/build native targets that will ship.
- Exercise member and admin sign-in/sign-out, direct links/back/tab reset, create/edit/publish/unpublish confirmation, staff and roles, paid/free signup and persistent success, corrections, tickets/scanner/torch, two-way messages on already-open screens, notification mark-all-read and tap destinations, profile/legal acceptance/deletion.
- Test 320/375/390/430px phones, tablet/desktop, long content/large text, keyboard/safe areas, picker scrolling, dialogs, denied permissions, slow/offline/retry and repeated actions. Preserve accessible sizes and matching skeletons. No real payments, notifications, account deletions or production test registrations.
- Measure cold/warm notification opening, admin opening/member directory, create/publish/role assignment and message acknowledgment. Separate emulator timings from production/device timings and show errors/rollback; do not claim speed based on loaders.
- There is no required organizer payment URL in the current Zelle flow. If a banking link is reintroduced later, test the exact organizer-supplied link on physical iOS/Android with the bank app installed, without sending money. A dummy HTTPS link proves only browser navigation.
- Deliver the deployed URLs, branch/commit, configuration inventory with secret names only, function/index/schedule status, test results, measured timings, backup restore proof, rollback instructions and remaining risks. Do not declare release-ready until the actual target environment and install pass these checks. Leave original sites and live member records untouched unless separately authorized.
