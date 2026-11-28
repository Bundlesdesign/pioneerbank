# Pioneer Bank

Pioneer Bank is a React/Vite prototype using Firebase Authentication, Cloud Firestore, and Cloud Functions. It includes a simulated ledger for customer accounts, admin credits, internal account transfers, and transaction history. It does not connect to real money or provide card issuing or loan services.

## Local setup

1. Install dependencies with `npm install`.
2. Create a Firebase project and register a Firebase Web app.
3. Copy `.env.example` to `.env.local` and add the Web app values:

   ```dotenv
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_APP_ID=
   VITE_FIREBASE_STORAGE_BUCKET=
   VITE_FIREBASE_MESSAGING_SENDER_ID=
   VITE_USE_FIREBASE_EMULATORS=false
   ```

   The Web app configuration is client-side Firebase configuration, not an Admin SDK credential. Never put service-account keys or other server secrets in a `VITE_` variable.

4. In Firebase Console, enable **Authentication → Sign-in method → Email/Password** and add the local/deployed hostnames under **Authorized domains**.
5. In Firebase Console, confirm that **Cloud Firestore** is enabled. Deploy the Firestore rules, indexes, and Cloud Functions with `npx firebase-tools deploy --only firestore,functions --project YOUR_FIREBASE_PROJECT_ID`. Cloud Functions deployment may require the Firebase Blaze billing plan. Confirm the deployment removes the obsolete `simulateDeposit` function if it existed from an earlier version.
6. Start the app using `npm run dev` (or `npm.cmd run dev` in PowerShell).

The application sends email verification and password-reset links using Firebase Authentication’s configured email templates. Customer registration creates a Firebase Auth user, creates `users/{uid}` with the customer role, residential address, state/province, postal code, country code, country name, and `pendingVerification` status, then calls a trusted idempotent function to create a zero-balance account denominated in that country’s mapped currency and a unique 10-digit number. The generated account number is stored in both the trusted `accounts/{uid}` record and the server-maintained `users/{uid}.accountNumber` profile field, then shown after provisioning. It is never supplied by the browser or editable by customers. A Firestore trigger retries account creation if the direct call fails. Existing customer profiles can be provisioned when they next sign in after a supported country of residence has been recorded. Passwords are handled only by Firebase Authentication.

## Local emulators

Install a supported Java runtime for the Firebase emulators, then run:

```sh
npx firebase-tools emulators:start --project demo-pioneerbank --only auth,firestore,functions
```

In another terminal, run `npm run dev`. For emulator-backed app use, set `VITE_USE_FIREBASE_EMULATORS=true` in `.env.local`. The Firebase Functions emulator uses the code in `functions/`; the app connects to Auth, Firestore, and Functions at the local ports configured in `firebase.json`.

The banking functions enforce these balance rules:

- Accounts start with a zero balance and are created by trusted Cloud Functions.
- New accounts use the default currency mapped to the country of residence selected at registration. Account currency is fixed when the account is opened; changing the profile’s country later does not convert or otherwise change the existing account.
- Customers cannot deposit funds or write balances. Only verified admins can issue a credit, with a reason; the server writes paired immutable ledger entries and an audit log.
- Verified customers can transfer up to 1,000 account currency units per operation to another Pioneer demo account with the same currency. Newly provisioned accounts have 10-digit numbers. Existing 12-digit demo numbers remain supported so previously issued accounts continue to work. These are internal demo-ledger transfers, not real interbank transfers.
- Credits and transfers run as atomic, idempotent server transactions. Balances are capped at 1,000,000 account currency units.
- No payment provider or bank rails are connected; no operation moves real money.
- Deploying this change does not reset existing account balances or remove historical simulated-deposit transactions. Review and reconcile any accounts used for earlier testing before relying on their opening balances.

## Role-based administrator access

The app uses Firebase Authentication custom claims for authorization. The current roles are:

- `customer`: assigned in the customer's Firestore profile when they register; public registration always sets this role.
- `admin`: assigned only as the trusted Firebase Auth custom claim `role: "admin"`. It is not a user-editable profile field.

The `/admin/login` route and Firestore rules both check the verified `role: "admin"` claim. Do not authorize admin access based only on a Firestore profile field: users can never grant themselves Firebase custom claims, while Firestore role fields need to remain protected from client writes too.

To grant the admin role to your own verified account, a project owner must use a trusted environment with the Firebase Admin SDK and appropriate IAM permissions. For example, in Google Cloud Shell for the selected Firebase project:

```bash
mkdir pioneer-admin-setup
cd pioneer-admin-setup
npm init -y
npm install firebase-admin
```

Create `grant-admin.mjs` in that temporary folder:

```js
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

initializeApp({
  credential: applicationDefault(),
  projectId: process.env.GCLOUD_PROJECT,
});

const uid = process.argv[2];
if (!uid) throw new Error('Pass the Firebase Auth user UID.');

const auth = getAuth();
const user = await auth.getUser(uid);
await auth.setCustomUserClaims(uid, {
  ...user.customClaims,
  role: 'admin',
});

console.log(`Granted admin role to ${user.email} (${uid}).`);
```

Set `GCLOUD_PROJECT` to the Firebase project ID, then run `node grant-admin.mjs YOUR_USER_UID`. Find the UID in Firebase Console under **Authentication → Users**. After the command succeeds, sign out, then sign in at `/admin/login` so Firebase refreshes the ID token. Only grant this role to trusted administrators.

Never put an Admin SDK key or credentials in browser code, `.env.local`, or any `VITE_` variable. No admin provisioning backend is included in this project; the example must be run only by a project owner in a trusted, authorized environment.

## Current data and security boundaries

- `users/{uid}` stores the customer profile fields validated by `firestore.rules`, including residential address, state/province, postal code, and country code. Customers can create only their own profile with `role: customer`, and customer updates/deletes are denied. Verified admins can list and read customer profiles and update only approved profile fields (`fullName`, `phoneNumber`, `dateOfBirth`, `residentialAddress`, `stateProvince`, `postalCode`, `countryCode`, `countryOfResidence`).
- `accounts/{uid}` is created by a trusted Cloud Function with a unique random 10-digit demo account number and a zero balance in the currency mapped from the registration country. Customers can read only their own account. Previously issued 12-digit demo numbers remain valid, and existing account currencies are not changed.
- `ledgerTransactions` stores customer-visible admin credits and internal transfers. Both parties can read a transfer record, but clients cannot create or modify any transaction.
- `ledgerEntries` stores the two-sided accounting entries for each demo operation. Clients, including administrators, cannot write ledger entries or directly change account balances.
- `auditLogs` records admin account credits and customer-profile edits. The credit callable requires the verified `role: "admin"` custom claim, an account number, an amount, and a reason.
- Verified admins can view customer records in pages of 40 and edit name, phone, date of birth, residential address, state/province, postal code, and country through the `getCustomerDirectoryPage` and `updateCustomerProfile` callables (with Firestore rule-protected fallback if Cloud Functions are not deployed). Login email, role, account numbers, balances, currency, and ledger records are not editable there. Profile edits do not change account numbers, balances, ledger records, or the currency of an already-open account.
- `accountNumbers` maps demo account numbers to account IDs and is inaccessible to clients.
- Balance updates are restricted to the trusted Cloud Functions: admin credits and internal account transfers. The Firestore client rules deny direct balance edits even to admins.
- Cards, loans, and real deposits/withdrawals are not implemented. A production financial service requires a licensed provider, jurisdiction-specific compliance, fraud controls, and a production-grade ledger and reconciliation process.
- The terms page is a prototype notice, not approved legal terms. Replace it with jurisdiction-appropriate terms, privacy, retention, and regulatory disclosures before public onboarding.
- Do not enter real financial credentials or other sensitive banking information into this prototype.

## Validation commands

```sh
npm run lint
npm run build
```
