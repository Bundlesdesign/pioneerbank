import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../firebase.js'
import { ensureCustomerAccount } from '../banking.js'
import { getCountryName } from '../countries.js'

export const TERMS_VERSION = 'pioneer-preview-terms-v1'

function makeAccountNumber() {
  const secureCrypto = globalThis.crypto
  if (!secureCrypto || typeof secureCrypto.getRandomValues !== 'function') {
    throw new Error('Secure account number generation is unavailable in this browser.')
  }
  const digits = secureCrypto.getRandomValues(new Uint32Array(10))
  return `${digits[0] % 9 + 1}${Array.from(digits.slice(1), (digit) => digit % 10).join('')}`
}

export class RegistrationProfileError extends Error {
  constructor(cause) {
    super('Your sign-in account was created, but the customer profile could not be saved.')
    this.name = 'RegistrationProfileError'
    this.cause = cause
  }
}

function requireFirebase() {
  if (!auth || !db) throw new Error('Firebase is not configured for this application.')
}

export async function registerCustomer({ fullName, email, phoneNumber, password, dateOfBirth, residentialAddress, stateProvince, postalCode, countryCode }) {
  requireFirebase()
  const accountNumber = makeAccountNumber()
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password)
  const { user } = credential

  try {
    await saveCustomerProfile(user, { fullName, phoneNumber, dateOfBirth, residentialAddress, stateProvince, postalCode, countryCode, accountNumber })
  } catch (error) {
    throw new RegistrationProfileError(error)
  }

  let account = null
  let accountProvisioningError = null
  try {
    account = await ensureCustomerAccount()
  } catch (error) {
    accountProvisioningError = error
  }

  try {
    await sendEmailVerification(user)
    return { user, verificationEmailSent: true, accountProvisioned: !accountProvisioningError, account, accountProvisioningError }
  } catch (error) {
    return { user, verificationEmailSent: false, verificationEmailError: error, accountProvisioned: !accountProvisioningError, account, accountProvisioningError }
  }
}

export async function completeCustomerProfile({ fullName, phoneNumber, dateOfBirth, residentialAddress, stateProvince, postalCode, countryCode }) {
  requireFirebase()
  if (!auth.currentUser) throw new Error('Sign in before completing your customer profile.')
  try {
    await saveCustomerProfile(auth.currentUser, { fullName, phoneNumber, dateOfBirth, residentialAddress, stateProvince, postalCode, countryCode, accountNumber: makeAccountNumber() })
  } catch (error) {
    throw new RegistrationProfileError(error)
  }
  let account = null
  let accountProvisioningError = null
  try {
    account = await ensureCustomerAccount()
  } catch (error) {
    accountProvisioningError = error
  }
  if (auth.currentUser.emailVerified) return { verificationEmailSent: true, accountProvisioned: !accountProvisioningError, account, accountProvisioningError }
  try {
    await sendEmailVerification(auth.currentUser)
    return { verificationEmailSent: true, accountProvisioned: !accountProvisioningError, account, accountProvisioningError }
  } catch (error) {
    return { verificationEmailSent: false, verificationEmailError: error, accountProvisioned: !accountProvisioningError, account, accountProvisioningError }
  }
}

async function saveCustomerProfile(user, { fullName, phoneNumber, dateOfBirth, residentialAddress, stateProvince, postalCode, countryCode, accountNumber }) {
  await updateProfile(user, { displayName: fullName.trim() })
  await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    customerId: user.uid,
    fullName: fullName.trim(),
    email: user.email,
    phoneNumber: phoneNumber.trim(),
    dateOfBirth,
    accountBalance: 0, 
    residentialAddress: residentialAddress.trim(),
    stateProvince: stateProvince.trim(),
    postalCode: postalCode.trim(),
    countryCode,
    countryOfResidence: getCountryName(countryCode),
    accountNumber,
    role: 'customer',
    accountStatus: 'pendingVerification',
    termsVersion: TERMS_VERSION,
    termsAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  })
}

export async function loginCustomer(email, password) {
  requireFirebase()
  return signInWithEmailAndPassword(auth, email.trim(), password)
}

export async function logoutCustomer() {
  requireFirebase()
  return signOut(auth)
}
