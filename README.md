# Pioneer Bank

Pioneer Bank is a React/Vite prototype. Firebase is the planned backend. The current implementation provides customer authentication and profile setup; it does not provide banking services, account balances, cards, or transaction processing.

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
5. Deploy the Firestore rules with `npx firebase-tools deploy --only firestore:rules --project YOUR_FIREBASE_PROJECT_ID`.
6. Start the app using `npm run dev` (or `npm.cmd run dev` in PowerShell).

The application sends email verification and password-reset links using Firebase Authentication’s configured email templates. Customer registration creates a Firebase Auth user, then creates `users/{uid}` with the customer role and `pendingVerification` status. Passwords are handled only by Firebase Authentication.

## Emulator and rules tests

Install a supported Java runtime for the Firebase emulators, then run:

```sh
npx firebase-tools emulators:exec --project demo-pioneerbank --only firestore "node --test tests/firestore.rules.test.js"
```

For emulator-backed app use, set `VITE_USE_FIREBASE_EMULATORS=true` in `.env.local` and start the Auth and Firestore emulators using `npx firebase-tools emulators:start --project demo-pioneerbank --only auth,firestore`.

The rules tests cover owner-only profile reads, constrained customer profile creation, role-escalation denial, profile update/delete denial, administrator profile reads, and client-denied account/ledger writes.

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

- `users/{uid}` stores the customer profile fields validated by `firestore.rules`. Customers can create only their own profile with `role: customer`; client updates and deletes are denied.
- `accounts`, `ledgerTransactions`, `ledgerEntries`, and `auditLogs` are reserved rule paths. Client writes are denied, including administrator writes.
- Account opening, verification decisions, balance changes, transfers, and ledger posting are not implemented. Future financial operations must run in a trusted backend, use an auditable double-entry ledger, and must never let administrators directly edit balances.
- The terms page is a prototype notice, not approved legal terms. Replace it with jurisdiction-appropriate terms, privacy, retention, and regulatory disclosures before public onboarding.
- Do not enter real financial credentials or other sensitive banking information into this prototype.

## Validation commands

```sh
npm run lint
npm run build
```
