import { randomInt } from 'node:crypto'
import countryToCurrency from 'country-to-currency'
import { initializeApp } from 'firebase-admin/app'
import { FieldPath, FieldValue, getFirestore } from 'firebase-admin/firestore'
import { HttpsError, onCall } from 'firebase-functions/v2/https'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'

initializeApp()

const db = getFirestore()
const maxDemoAmountCents = 100_000
const accountNumberLength = 10
const legacyAccountNumberLength = 12
const customerPageSize = 40

function requireSignedIn(request) {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Sign in to use banking features.')
  }
  return request.auth
}

function requireCustomer(request) {
  const auth = requireSignedIn(request)
  if (auth.token.role === 'admin') {
    throw new HttpsError('permission-denied', 'Administrator accounts cannot use customer banking features.')
  }
  if (auth.token.email_verified !== true) {
    throw new HttpsError('failed-precondition', 'Verify your email before using banking features.')
  }
  return auth.uid
}

function requireAdmin(request) {
  const auth = requireSignedIn(request)
  if (auth.token.role !== 'admin' || auth.token.email_verified !== true) {
    throw new HttpsError('permission-denied', 'Verified administrator access is required.')
  }
  return auth.uid
}

function validateAmount(amountCents) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 1 || amountCents > maxDemoAmountCents) {
    throw new HttpsError('invalid-argument', 'Enter an amount between 0.01 and 1,000.00 account currency units.')
  }
}

function validateIdempotencyKey(key) {
  if (typeof key !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) {
    throw new HttpsError('invalid-argument', 'The operation could not be identified. Please try again.')
  }
  return key.toLowerCase()
}

function validateAccountNumber(accountNumber) {
  const validLength = typeof accountNumber === 'string'
    && [accountNumberLength, legacyAccountNumberLength].includes(accountNumber.length)
  if (!validLength || !/^[0-9]+$/.test(accountNumber)) {
    throw new HttpsError('invalid-argument', 'Enter a valid 10-digit Pioneer demo account number.')
  }
  return accountNumber
}

function makeAccountNumber() {
  return String(randomInt(10 ** (accountNumberLength - 1), 10 ** accountNumberLength))
}

function getCurrencyForCountry(countryCode) {
  if (typeof countryCode !== 'string' || !/^[A-Z]{2}$/.test(countryCode) || !Object.hasOwn(countryToCurrency, countryCode)) {
    return null
  }
  return countryToCurrency[countryCode]
}

function getCountryName(countryCode) {
  if (!getCurrencyForCountry(countryCode)) return null
  return new Intl.DisplayNames(['en'], { type: 'region' }).of(countryCode)
}

async function provisionAccount(uid) {
  const profileRef = db.doc(`users/${uid}`)
  const accountRef = db.doc(`accounts/${uid}`)
  const profileSnapshot = await profileRef.get()
  if (!profileSnapshot.exists || profileSnapshot.data().role !== 'customer') {
    throw new HttpsError('failed-precondition', 'A customer profile is required before opening an account.')
  }

  const preferredAccountNumber = typeof profileSnapshot.data().accountNumber === 'string'
    && /^[0-9]{10}$/.test(profileSnapshot.data().accountNumber)
    ? profileSnapshot.data().accountNumber
    : null
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const accountNumber = attempt === 0 && preferredAccountNumber
      ? preferredAccountNumber
      : makeAccountNumber()
    const provisioned = await db.runTransaction(async (transaction) => {
      const [currentProfile, existingAccount] = await Promise.all([
        transaction.get(profileRef),
        transaction.get(accountRef),
      ])
      if (!currentProfile.exists || currentProfile.data().role !== 'customer') {
        throw new HttpsError('failed-precondition', 'A customer profile is required before opening an account.')
      }
      if (existingAccount.exists) {
        const account = existingAccount.data()
        const storedAccountNumber = typeof account.accountNumber === 'string'
          && /^[0-9]{10}(?:[0-9]{2})?$/.test(account.accountNumber)
          ? account.accountNumber
          : null
        const profileAccountNumber = typeof currentProfile.data().accountNumber === 'string'
          && /^[0-9]{10}(?:[0-9]{2})?$/.test(currentProfile.data().accountNumber)
          ? currentProfile.data().accountNumber
          : null
        let resolvedAccountNumber = storedAccountNumber || profileAccountNumber || accountNumber
        let numberRef = db.doc(`accountNumbers/${resolvedAccountNumber}`)
        let numberSnapshot = await transaction.get(numberRef)

        if (numberSnapshot.exists && numberSnapshot.data().accountId !== uid) {
          if (storedAccountNumber) {
            throw new HttpsError('failed-precondition', 'The account number is already assigned to another account.')
          }
          resolvedAccountNumber = accountNumber
          numberRef = db.doc(`accountNumbers/${resolvedAccountNumber}`)
          numberSnapshot = await transaction.get(numberRef)
          if (numberSnapshot.exists) return null
        }

        if (!numberSnapshot.exists) {
          transaction.create(numberRef, { accountId: uid, createdAt: FieldValue.serverTimestamp() })
        }

        const balanceCents = Number.isSafeInteger(account.balanceCents) && account.balanceCents >= 0
          ? account.balanceCents
          : 0
        const accountUpdates = {}
        if (account.accountNumber !== resolvedAccountNumber) accountUpdates.accountNumber = resolvedAccountNumber
        if (account.balanceCents !== balanceCents) accountUpdates.balanceCents = balanceCents
        if (Object.keys(accountUpdates).length) transaction.update(accountRef, accountUpdates)
        const profileUpdates = {}
        if (currentProfile.data().accountNumber !== resolvedAccountNumber) profileUpdates.accountNumber = resolvedAccountNumber
        if (currentProfile.data().balanceCents !== balanceCents) profileUpdates.balanceCents = balanceCents
        if (Object.keys(profileUpdates).length) {
          transaction.update(profileRef, profileUpdates)
        }
        return { ...account, ...accountUpdates, accountNumber: resolvedAccountNumber, balanceCents }
      }

      const numberRef = db.doc(`accountNumbers/${accountNumber}`)
      const existingNumber = await transaction.get(numberRef)
      if (existingNumber.exists) return null

      const currency = getCurrencyForCountry(currentProfile.data().countryCode)
      if (!currency) {
        throw new HttpsError('failed-precondition', 'A supported country of residence is required before opening an account.')
      }
      const account = {
        ownerUid: uid,
        accountNumber,
        currency,
        balanceCents: 0,
        status: 'open',
        createdAt: FieldValue.serverTimestamp(),
      }
      transaction.create(accountRef, account)
      transaction.create(numberRef, { accountId: uid, createdAt: FieldValue.serverTimestamp() })
      transaction.update(profileRef, { accountNumber, balanceCents: 0 })
      return account
    })
    if (provisioned) return provisioned
  }

  throw new HttpsError('internal', 'A unique account number could not be generated. Please retry.')
}

function accountResponse(account) {
  return {
    accountNumber: account.accountNumber,
    currency: account.currency,
    balanceCents: account.balanceCents,
    status: account.status,
  }
}

export const createCustomerAccount = onDocumentCreated({ document: 'users/{uid}', retry: true }, async (event) => {
  const profile = event.data?.data()
  if (profile?.role !== 'customer') return
  await provisionAccount(event.params.uid)
})

export const ensureCustomerAccount = onCall(async (request) => {
  const auth = requireSignedIn(request)
  if (auth.token.role === 'admin') {
    throw new HttpsError('permission-denied', 'Administrator accounts do not have customer accounts.')
  }
  const uid = auth.uid
  const account = await provisionAccount(uid)
  return accountResponse(account)
})

export const getCustomerDirectoryPage = onCall(async (request) => {
  requireAdmin(request)
  const cursor = request.data?.cursor
  let customersQuery = db.collection('users')
    .orderBy(FieldPath.documentId(), 'asc')
    .limit(customerPageSize)

  if (cursor != null) {
    if (typeof cursor.uid !== 'string' || !cursor.uid) {
      throw new HttpsError('invalid-argument', 'The customer directory page cursor is invalid.')
    }
    customersQuery = customersQuery.startAfter(cursor.uid)
  }

  const snapshot = await customersQuery.get()
  const customerDocs = snapshot.docs.filter((customerDoc) => customerDoc.data().role === 'customer')
  const accounts = await Promise.all(customerDocs.map(async (customerDoc) => {
    try {
      return await provisionAccount(customerDoc.id)
    } catch {
      return null
    }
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
  const nextCursor = snapshot.size === customerPageSize && lastDoc
    ? { uid: lastDoc.id }
    : null

  return { customers, nextCursor }
})

export const updateCustomerProfile = onCall(async (request) => {
  const adminUid = requireAdmin(request)
  const { customerUid, profile } = request.data || {}
  if (typeof customerUid !== 'string' || !customerUid || !profile || typeof profile !== 'object' || Array.isArray(profile)) {
    throw new HttpsError('invalid-argument', 'Select a customer and provide valid profile details.')
  }

  const editableProfileFields = ['fullName', 'phoneNumber', 'dateOfBirth', 'residentialAddress', 'stateProvince', 'postalCode', 'countryCode']
  if (Object.keys(profile).length !== editableProfileFields.length || editableProfileFields.some((field) => !Object.hasOwn(profile, field))) {
    throw new HttpsError('invalid-argument', 'Only customer name, phone, birth date, address, and country can be edited.')
  }
  const updatedProfile = {
    fullName: typeof profile.fullName === 'string' ? profile.fullName.trim() : '',
    phoneNumber: typeof profile.phoneNumber === 'string' ? profile.phoneNumber.trim() : '',
    dateOfBirth: profile.dateOfBirth,
    residentialAddress: typeof profile.residentialAddress === 'string' ? profile.residentialAddress.trim() : '',
    stateProvince: typeof profile.stateProvince === 'string' ? profile.stateProvince.trim() : '',
    postalCode: typeof profile.postalCode === 'string' ? profile.postalCode.trim() : '',
    countryCode: profile.countryCode,
    countryOfResidence: getCountryName(profile.countryCode),
  }
  if (updatedProfile.fullName.length < 2 || updatedProfile.fullName.length > 100
    || updatedProfile.phoneNumber.length < 7 || updatedProfile.phoneNumber.length > 30
    || typeof updatedProfile.dateOfBirth !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(updatedProfile.dateOfBirth)
    || updatedProfile.residentialAddress.length < 5 || updatedProfile.residentialAddress.length > 250
    || updatedProfile.stateProvince.length < 2 || updatedProfile.stateProvince.length > 100
    || updatedProfile.postalCode.length < 2 || updatedProfile.postalCode.length > 20
    || !getCurrencyForCountry(updatedProfile.countryCode)) {
    throw new HttpsError('invalid-argument', 'One or more customer profile fields are invalid.')
  }

  const profileRef = db.doc(`users/${customerUid}`)
  const auditRef = db.collection('auditLogs').doc()
  const changedFields = await db.runTransaction(async (transaction) => {
    const profileSnapshot = await transaction.get(profileRef)
    if (!profileSnapshot.exists || profileSnapshot.data().role !== 'customer') {
      throw new HttpsError('not-found', 'The selected customer profile could not be found.')
    }
    const changed = [...editableProfileFields, 'countryOfResidence']
      .filter((field) => profileSnapshot.data()[field] !== updatedProfile[field])
    if (!changed.length) return changed
    transaction.update(profileRef, {
      ...Object.fromEntries(changed.map((field) => [field, updatedProfile[field]])),
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.create(auditRef, {
      eventType: 'adminCustomerProfileUpdated',
      actorUid: adminUid,
      targetUid: customerUid,
      changedFields: changed,
      createdAt: FieldValue.serverTimestamp(),
    })
    return changed
  })
  const accountSnapshot = await db.doc(`accounts/${customerUid}`).get()
  if (!accountSnapshot.exists) {
    try {
      await provisionAccount(customerUid)
    } catch {
      // Profile update succeeded even if account provisioning must be retried later.
    }
  }
  return { customerUid, changedFields }
})

export const creditCustomerAccount = onCall(async (request) => {
  const adminUid = requireAdmin(request)
  const data = request.data || {}
  const amountCents = data.amountCents
  validateAmount(amountCents)
  const accountNumber = validateAccountNumber(data.accountNumber)
  const idempotencyKey = validateIdempotencyKey(data.idempotencyKey)
  const reason = typeof data.reason === 'string' ? data.reason.trim() : ''
  if (reason.length < 5 || reason.length > 200) {
    throw new HttpsError('invalid-argument', 'Enter a credit reason between 5 and 200 characters.')
  }

  const numberSnapshot = await db.doc(`accountNumbers/${accountNumber}`).get()
  if (!numberSnapshot.exists) {
    throw new HttpsError('not-found', 'No Pioneer demo account was found with that number.')
  }

  const customerUid = numberSnapshot.data().accountId
  const accountRef = db.doc(`accounts/${customerUid}`)
  const profileRef = db.doc(`users/${customerUid}`)
  const transactionRef = db.doc(`ledgerTransactions/admin_${adminUid}_${idempotencyKey}`)
  await provisionAccount(customerUid)
  const result = await db.runTransaction(async (transaction) => {
    const [accountSnapshot, profileSnapshot, existingTransaction] = await Promise.all([
      transaction.get(accountRef),
      transaction.get(profileRef),
      transaction.get(transactionRef),
    ])
    if (!accountSnapshot.exists || !profileSnapshot.exists || profileSnapshot.data().role !== 'customer') {
      throw new HttpsError('failed-precondition', 'The selected account is not an active customer account.')
    }

    if (existingTransaction.exists) {
      const prior = existingTransaction.data()
      if (prior.accountId !== customerUid || prior.amountCents !== amountCents || prior.reason !== reason) {
        throw new HttpsError('already-exists', 'This operation key was already used for a different credit.')
      }
      if (profileSnapshot.data().balanceCents !== accountSnapshot.data().balanceCents) {
        transaction.update(profileRef, { balanceCents: accountSnapshot.data().balanceCents })
      }
      return { transactionId: transactionRef.id, balanceCents: prior.balanceAfterCents, currency: prior.currency }
    }

    const account = accountSnapshot.data()
    const balanceCents = account.balanceCents + amountCents
    if (!Number.isSafeInteger(balanceCents) || balanceCents > 100_000_000) {
      throw new HttpsError('resource-exhausted', 'The customer account balance limit has been reached.')
    }

    transaction.update(accountRef, { balanceCents, updatedAt: FieldValue.serverTimestamp() })
    transaction.update(profileRef, { balanceCents })
    transaction.create(transactionRef, {
      type: 'adminCredit',
      amountCents,
      currency: account.currency,
      accountId: customerUid,
      accountNumber: account.accountNumber,
      ownerUids: [customerUid],
      creditedBy: adminUid,
      reason,
      balanceAfterCents: balanceCents,
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.create(db.doc(`ledgerEntries/${transactionRef.id}_account`), {
      transactionId: transactionRef.id,
      accountId: customerUid,
      direction: 'credit',
      amountCents,
      currency: account.currency,
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.create(db.doc(`ledgerEntries/${transactionRef.id}_admin_credit_source`), {
      transactionId: transactionRef.id,
      accountId: 'adminCreditSource',
      direction: 'debit',
      amountCents,
      currency: account.currency,
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.create(db.doc(`auditLogs/${transactionRef.id}`), {
      eventType: 'adminAccountCredit',
      actorUid: adminUid,
      targetUid: customerUid,
      transactionId: transactionRef.id,
      accountNumber: account.accountNumber,
      amountCents,
      currency: account.currency,
      reason,
      createdAt: FieldValue.serverTimestamp(),
    })
    return { transactionId: transactionRef.id, balanceCents, currency: account.currency }
  })

  return result
})

export const transferFunds = onCall(async (request) => {
  const uid = requireCustomer(request)
  const data = request.data || {}
  const { amountCents } = data
  validateAmount(amountCents)
  const recipientNumber = validateAccountNumber(data.accountNumber)
  const idempotencyKey = validateIdempotencyKey(data.idempotencyKey)
  const senderRef = db.doc(`accounts/${uid}`)
  const recipientNumberRef = db.doc(`accountNumbers/${recipientNumber}`)
  const transactionRef = db.doc(`ledgerTransactions/${uid}_${idempotencyKey}`)
  const recipientNumberSnapshot = await recipientNumberRef.get()

  if (!recipientNumberSnapshot.exists) {
    throw new HttpsError('not-found', 'No Pioneer demo account was found with that number.')
  }
  const recipientUid = recipientNumberSnapshot.data().accountId
  if (recipientUid === uid) {
    throw new HttpsError('invalid-argument', 'Choose a different account for this transfer.')
  }
  const recipientRef = db.doc(`accounts/${recipientUid}`)
  const senderProfileRef = db.doc(`users/${uid}`)
  const recipientProfileRef = db.doc(`users/${recipientUid}`)
  const [senderBeforeTransfer, recipientBeforeTransfer] = await Promise.all([
    senderRef.get(),
    recipientRef.get(),
  ])
  if (!senderBeforeTransfer.exists || !recipientBeforeTransfer.exists) {
    throw new HttpsError('failed-precondition', 'An account could not be found. Please retry.')
  }
  await Promise.all([provisionAccount(uid), provisionAccount(recipientUid)])

  const result = await db.runTransaction(async (transaction) => {
    const [senderSnapshot, recipientSnapshot, senderProfileSnapshot, recipientProfileSnapshot, existingTransaction] = await Promise.all([
      transaction.get(senderRef),
      transaction.get(recipientRef),
      transaction.get(senderProfileRef),
      transaction.get(recipientProfileRef),
      transaction.get(transactionRef),
    ])
    if (!senderSnapshot.exists || !recipientSnapshot.exists || !senderProfileSnapshot.exists || !recipientProfileSnapshot.exists) {
      throw new HttpsError('failed-precondition', 'An account could not be found. Please retry.')
    }
    if (existingTransaction.exists) {
      const prior = existingTransaction.data()
      if (prior.amountCents !== amountCents || prior.toAccountId !== recipientUid) {
        throw new HttpsError('already-exists', 'This operation key was already used for different transfer details.')
      }
      const currentSenderBalance = senderSnapshot.data().balanceCents
      const currentRecipientBalance = recipientSnapshot.data().balanceCents
      if (senderProfileSnapshot.data().balanceCents !== currentSenderBalance) {
        transaction.update(senderProfileRef, { balanceCents: currentSenderBalance })
      }
      if (recipientProfileSnapshot.data().balanceCents !== currentRecipientBalance) {
        transaction.update(recipientProfileRef, { balanceCents: currentRecipientBalance })
      }
      return { balanceCents: prior.fromBalanceAfterCents, transactionId: transactionRef.id }
    }

    const sender = senderSnapshot.data()
    const recipient = recipientSnapshot.data()
    if (sender.currency !== recipient.currency) {
      throw new HttpsError('failed-precondition', 'Transfers between different currencies are unavailable.')
    }
    if (sender.balanceCents < amountCents) {
      throw new HttpsError('failed-precondition', 'Your available balance is too low for this transfer.')
    }
    const senderBalanceCents = sender.balanceCents - amountCents
    const recipientBalanceCents = recipient.balanceCents + amountCents
    if (!Number.isSafeInteger(recipientBalanceCents) || recipientBalanceCents > 100_000_000) {
      throw new HttpsError('resource-exhausted', 'The receiving demo account balance limit has been reached.')
    }
    transaction.update(senderRef, { balanceCents: senderBalanceCents, updatedAt: FieldValue.serverTimestamp() })
    transaction.update(recipientRef, { balanceCents: recipientBalanceCents, updatedAt: FieldValue.serverTimestamp() })
    transaction.update(senderProfileRef, { balanceCents: senderBalanceCents })
    transaction.update(recipientProfileRef, { balanceCents: recipientBalanceCents })
    transaction.create(transactionRef, {
      type: 'transfer',
      amountCents,
      currency: sender.currency,
      fromAccountId: uid,
      toAccountId: recipientUid,
      fromAccountNumber: sender.accountNumber,
      toAccountNumber: recipient.accountNumber,
      fromBalanceAfterCents: senderBalanceCents,
      toBalanceAfterCents: recipientBalanceCents,
      ownerUids: [uid, recipientUid],
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.create(db.doc(`ledgerEntries/${transactionRef.id}_debit`), {
      transactionId: transactionRef.id,
      accountId: uid,
      direction: 'debit',
      amountCents,
      currency: sender.currency,
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.create(db.doc(`ledgerEntries/${transactionRef.id}_credit`), {
      transactionId: transactionRef.id,
      accountId: recipientUid,
      direction: 'credit',
      amountCents,
      currency: recipient.currency,
      createdAt: FieldValue.serverTimestamp(),
    })
    return { balanceCents: senderBalanceCents, transactionId: transactionRef.id }
  })

  return { transactionId: transactionRef.id, balanceCents: result.balanceCents }
})
