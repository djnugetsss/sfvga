# Firebase setup

Use [Partner-Firebase-Handoff.md](Partner-Firebase-Handoff.md) for the complete migration and acceptance checklist. This branch uses server-authorized registration, manual Zelle payment review and current-generation QR validation. There is no Stripe payment provider, payment bypass flag, or client-side fallback that mints valid tickets.

## Project configuration

Use Node 22 and the pinned pnpm version. Install with `pnpm install --frozen-lockfile`. Register the required Firebase Web/native apps in the intended project. Keep environment files uncommitted. Set the member's `EXPO_PUBLIC_FIREBASE_*`, VAPID and admin URL values, and the admin's `NEXT_PUBLIC_FIREBASE_*` and member-origin values. These public client identifiers do not replace Firebase security rules or server authorization. Never use public variables for privileged credentials.

Enable Phone Auth, intended SMS countries/quotas, Firestore, required Storage, Functions, Scheduler and Messaging. Real SMS and deployed backend services require a billing-enabled project. Add the actual authorized domains. Production test-mode/emulator flags must be absent/false. Do not weaken reCAPTCHA or rules for testing.

## Backend packaging and deploy

The `firebase.json` predeploy invokes `scripts/prepare-functions-deploy.mjs`. It builds/vendored workspace packages and produces the npm lockfile/overrides required by Cloud Build. Use the checked-in patches and lockfile; do not deploy raw workspace TypeScript or an older partner branch.

Create a new `QR_SIGNING_KEY` in the target project's Secret Manager and bind it to consuming ticket functions. Provision the first president through an owner-controlled audited procedure. Review/disable the development bootstrap endpoint; do not expose it as production onboarding. Optional SMTP values remain server-side.

Deploy rules/indexes and functions explicitly to the intended project, preserving unrelated existing functions. When a backend is shared, update all public event queries before restricting draft reads. Wait for the event status/start-time index to be ready. Current gallery/document placeholder functions are deliberately not exported; do not describe those unavailable uploads as implemented features.

## Backups and notifications

Create a private, uniform-access backup bucket with public access prevention. Use `FIRESTORE_BACKUP_BUCKET` or the default `<project-id>-firestore-backups`; lifecycle only the intended backup prefixes after 30 days. Give the backup runtime export/operation-read permissions, configure the Firestore service agent's bucket access and verify the scheduled runtime's completed status. Complete a restore drill on fictional data in an isolated database. Old/manual exports outside this bucket require a separate inventory.

Configure the target project's own Web Push VAPID and Apple APNs credentials. Generate the web messaging configuration using `scripts/write-firebase-messaging-config.mjs`. Native bundle ID, Apple team, Firebase configuration, entitlements, trusted origins and distribution environment must agree; never reuse the preview team's private credentials. Test actual installed-app delivery and notification tap routing. TestFlight is optional; verify whichever distribution method is used.

## Verification

Run typechecks, lint, production web/admin/iOS JS builds, dependency audits, member/admin/Functions tests, rules tests and isolated Auth/Firestore/Storage integrations. Do not treat skipped tests as passed. Test real devices for camera/torch, push, SMS, keyboard and safe areas. Use only fictional data for destructive tests. The current Zelle flow has no payment URL and makes no automatic refund claim.

Leadership must review the interim deleted-account name retention, backup lifecycle, refund policy and published privacy/terms. A passing technical review is not a legal-compliance certification.
