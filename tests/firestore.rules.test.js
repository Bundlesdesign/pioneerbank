import { after, before, beforeEach, describe, it } from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'

const projectId = 'demo-pioneerbank'
const rules = readFileSync(fileURLToPath(new URL('../firestore.rules', import.meta.url)), 'utf8')
let testEnvironment

before(async () => {
  testEnvironment = await initializeTestEnvironment({
    projectId,
    firestore: { rules },
  })
})

beforeEach(async () => {
  await testEnvironment.clearFirestore()
})

after(async () => {
  await testEnvironment.cleanup()
})

function customerProfile(uid, email = `${uid}@example.com`) {
  return {
    uid,
    customerId: uid,
    fullName: 'Sample Customer',
    email,
    phoneNumber: '+1 555 010 1234',
    dateOfBirth: '1990-01-15',
    residentialAddress: '123 Example Street, Example City',
    role: 'customer',
    accountStatus: 'pendingVerification',
    termsVersion: 'pioneer-preview-terms-v1',
    termsAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
  }
}

describe('customer profile rules', () => {
  it('allows a customer to create and read their own constrained profile', async () => {
    const uid = 'customer-1'
    const db = testEnvironment.authenticatedContext(uid, { email: `${uid}@example.com` }).firestore()
    const profileRef = doc(db, 'users', uid)

    await assertSucceeds(setDoc(profileRef, customerProfile(uid)))
    await assertSucceeds(getDoc(profileRef))
  })

  it('prevents a customer from reading another customer profile', async () => {
    await testEnvironment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users', 'customer-1'), customerProfile('customer-1'))
    })
    const db = testEnvironment.authenticatedContext('customer-2', { email: 'customer-2@example.com' }).firestore()

    await assertFails(getDoc(doc(db, 'users', 'customer-1')))
  })

  it('rejects customer role escalation during profile creation', async () => {
    const uid = 'customer-1'
    const db = testEnvironment.authenticatedContext(uid, { email: `${uid}@example.com` }).firestore()

    await assertFails(setDoc(doc(db, 'users', uid), { ...customerProfile(uid), role: 'admin' }))
  })

  it('prevents customers from modifying or deleting an existing profile', async () => {
    await testEnvironment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users', 'customer-1'), customerProfile('customer-1'))
    })
    const db = testEnvironment.authenticatedContext('customer-1', { email: 'customer-1@example.com' }).firestore()

    await assertFails(setDoc(doc(db, 'users', 'customer-1'), { ...customerProfile('customer-1'), fullName: 'Changed Name' }))
    await assertFails(deleteDoc(doc(testEnvironment.authenticatedContext('customer-1').firestore(), 'users/customer-1')))
  })
})

describe('banking data rules', () => {
  it('denies client writes to accounts and ledger records, including administrators', async () => {
    const customerDb = testEnvironment.authenticatedContext('customer-1').firestore()
    const adminDb = testEnvironment.authenticatedContext('admin-1', { role: 'admin' }).firestore()

    await assertFails(setDoc(doc(customerDb, 'accounts', 'account-1'), { ownerUid: 'customer-1', balance: 100 }))
    await assertFails(setDoc(doc(adminDb, 'accounts', 'account-1'), { ownerUid: 'customer-1', balance: 100 }))
    await assertFails(setDoc(doc(adminDb, 'ledgerTransactions', 'transaction-1'), { ownerUids: ['customer-1'] }))
    await assertFails(setDoc(doc(adminDb, 'ledgerEntries', 'entry-1'), { accountId: 'account-1', amount: 100 }))
  })

  it('allows a trusted administrator claim to read customer profiles', async () => {
    await testEnvironment.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'users', 'customer-1'), customerProfile('customer-1'))
    })
    const db = testEnvironment.authenticatedContext('admin-1', { role: 'admin' }).firestore()

    await assertSucceeds(getDoc(doc(db, 'users', 'customer-1')))
  })
})
