import { httpsCallable } from 'firebase/functions'
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore'
import { getCountryName, getCurrencyForCountry } from './countries.js'
import { auth, db, functions } from './firebase.js'

const customerPageSize = 40

function isFunctionUnavailableError(error) {
  const code = error?.code || ''
  return code === 'functions/not-found'
    || code === 'functions/unavailable'
    || code === 'functions/internal'
    || !code
}

function requireBankingServices() {
  if (!auth || !db || !functions) throw new Error('Firebase banking services are not configured.')
}

export async function ensureCustomerAccount() {
  requireBankingServices()
  const ensureAccount = httpsCallable(functions, 'ensureCustomerAccount')
  const result = await ensureAccount()
  return result.data
}

export function subscribeToBankingData(uid, { onAccount, onTransactions, onError }) {
  requireBankingServices()
  const unsubscribeAccount = onSnapshot(
    doc(db, 'accounts', uid),
    (snapshot) => onAccount(snapshot.exists() ? snapshot.data() : null),
    onError,
  )
  const transactionsQuery = query(
    collection(db, 'ledgerTransactions'),
    where('ownerUids', 'array-contains', uid),
    orderBy('createdAt', 'desc'),
    limit(50),
  )
  const unsubscribeTransactions = onSnapshot(
    transactionsQuery,
    (snapshot) => {
      const transactions = snapshot.docs
        .map((transaction) => ({ id: transaction.id, ...transaction.data() }))
        .sort((left, right) => (right.createdAt?.toMillis?.() || 0) - (left.createdAt?.toMillis?.() || 0))
      onTransactions(transactions)
    },
    onError,
  )
  return () => {
    unsubscribeAccount()
    unsubscribeTransactions()
  }
}

export async function creditDemoAccount(accountNumber, amountCents, reason, idempotencyKey) {
  requireBankingServices()
  const credit = httpsCallable(functions, 'creditCustomerAccount')
  const result = await credit({ accountNumber, amountCents, reason, idempotencyKey })
  return result.data
}

export async function transferDemoFunds(accountNumber, amountCents, idempotencyKey) {
  requireBankingServices()
  const transfer = httpsCallable(functions, 'transferFunds')
  const result = await transfer({ accountNumber, amountCents, idempotencyKey })
  return result.data
}

export async function getCustomerDirectoryPage(cursor = null) {
  requireBankingServices()
  try {
    const getPage = httpsCallable(functions, 'getCustomerDirectoryPage')
    const result = await getPage({ cursor })
    return result.data
  } catch (error) {
    if (!isFunctionUnavailableError(error)) throw error
    const constraints = [orderBy(documentId(), 'asc'), limit(customerPageSize)]
    if (cursor?.uid) constraints.splice(1, 0, startAfter(cursor.uid))
    const snapshot = await getDocs(query(collection(db, 'users'), ...constraints))
    const customerDocs = snapshot.docs.filter((customerDoc) => customerDoc.data().role === 'customer')
    const accounts = await Promise.all(customerDocs.map(async (customerDoc) => {
      const accountSnapshot = await getDoc(doc(db, 'accounts', customerDoc.id))
      return accountSnapshot.exists() ? accountSnapshot.data() : null
    }))
    const customers = customerDocs.map((customerDoc, index) => {
      const profileData = customerDoc.data()
      const account = accounts[index]
      return {
        uid: customerDoc.id,
        fullName: profileData.fullName || '',
        email: profileData.email || '',
        phoneNumber: profileData.phoneNumber || '',
        dateOfBirth: profileData.dateOfBirth || '',
        residentialAddress: profileData.residentialAddress || '',
        stateProvince: profileData.stateProvince || '',
        postalCode: profileData.postalCode || '',
        countryCode: profileData.countryCode || '',
        countryOfResidence: profileData.countryOfResidence || getCountryName(profileData.countryCode) || '',
        accountStatus: profileData.accountStatus || '',
        createdAtMillis: profileData.createdAt?.toMillis?.() || null,
        accountNumber: account?.accountNumber || profileData.accountNumber || '',
        currency: account?.currency || '',
        balanceCents: account?.balanceCents ?? null,
        accountSetupRequired: !account,
      }
    })
    const lastDoc = snapshot.docs.at(-1)
    const nextCursor = snapshot.docs.length === customerPageSize && lastDoc ? { uid: lastDoc.id } : null
    return { customers, nextCursor }
  }
}

export async function updateCustomerProfile(customerUid, profile) {
  requireBankingServices()
  try {
    const updateProfile = httpsCallable(functions, 'updateCustomerProfile')
    const result = await updateProfile({ customerUid, profile })
    return result.data
  } catch (error) {
    if (!isFunctionUnavailableError(error)) throw error
    const fullName = typeof profile?.fullName === 'string' ? profile.fullName.trim() : ''
    const phoneNumber = typeof profile?.phoneNumber === 'string' ? profile.phoneNumber.trim() : ''
    const dateOfBirth = profile?.dateOfBirth
    const residentialAddress = typeof profile?.residentialAddress === 'string' ? profile.residentialAddress.trim() : ''
    const stateProvince = typeof profile?.stateProvince === 'string' ? profile.stateProvince.trim() : ''
    const postalCode = typeof profile?.postalCode === 'string' ? profile.postalCode.trim() : ''
    const countryCode = profile?.countryCode
    const countryOfResidence = getCountryName(countryCode)

    if (!customerUid
      || fullName.length < 2 || fullName.length > 100
      || phoneNumber.length < 7 || phoneNumber.length > 30
      || typeof dateOfBirth !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateOfBirth)
      || residentialAddress.length < 5 || residentialAddress.length > 250
      || stateProvince.length < 2 || stateProvince.length > 100
      || postalCode.length < 2 || postalCode.length > 20
      || !getCurrencyForCountry(countryCode)
      || !countryOfResidence) {
      throw new Error('One or more customer profile fields are invalid.')
    }

    await updateDoc(doc(db, 'users', customerUid), {
      fullName,
      phoneNumber,
      dateOfBirth,
      residentialAddress,
      stateProvince,
      postalCode,
      countryCode,
      countryOfResidence,
      updatedAt: serverTimestamp(),
    })
    return { customerUid }
  }
}
