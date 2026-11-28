import { httpsCallable } from 'firebase/functions'
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore'
import { auth, db, functions } from './firebase.js'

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
  const getPage = httpsCallable(functions, 'getCustomerDirectoryPage')
  const result = await getPage({ cursor })
  return result.data
}

export async function updateCustomerProfile(customerUid, profile) {
  requireBankingServices()
  const updateProfile = httpsCallable(functions, 'updateCustomerProfile')
  const result = await updateProfile({ customerUid, profile })
  return result.data
}
