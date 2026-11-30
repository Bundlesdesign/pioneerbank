import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import './Dashboard.css'
import { logoutCustomer } from './auth/customer.js'
import { countries, getCurrencyForCountry } from './countries.js'
import { creditDemoAccount, ensureCustomerAccount, getCustomerDirectoryPage, subscribeToBankingData, transferDemoFunds, updateCustomerProfile } from './banking.js'

function formatMoney(amountCents, currency = 'USD') {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amountCents / 100)
}

function TransactionList({ transactions, uid, emptyMessage }) {
  if (!transactions.length) return <p className="admin-empty-state">{emptyMessage}</p>
  return (
    <ol className="banking-transaction-list">
      {transactions.map((transaction) => {
        const received = transaction.type === 'transfer' && transaction.toAccountId === uid
        const adminCredit = transaction.type === 'adminCredit'
        const legacyDemoCredit = transaction.type === 'demoDeposit'
        const title = adminCredit ? 'Admin credit' : legacyDemoCredit ? 'Legacy simulated deposit' : received ? 'Transfer received' : 'Transfer sent'
        const amountPrefix = adminCredit || legacyDemoCredit || received ? '+' : '−'
        const date = transaction.createdAt?.toDate?.()
        return (
          <li key={transaction.id}>
            <span className="banking-transaction-list__mark">{adminCredit || legacyDemoCredit ? '+' : received ? '↓' : '↑'}</span>
            <span className="banking-transaction-list__details"><strong>{title}</strong><small>{date ? date.toLocaleString() : 'Just now'}</small></span>
            <strong className={received || adminCredit || legacyDemoCredit ? 'banking-transaction-list__amount banking-transaction-list__amount--credit' : 'banking-transaction-list__amount'}>
              {amountPrefix}{formatMoney(transaction.amountCents, transaction.currency)}
            </strong>
          </li>
        )
      })}
    </ol>
  )
}

function AccountSnapshot({ account, profile, loading }) {
  return (
    <dl className="banking-account-snapshot">
      <div>
        <dt>Available Balance</dt>
        <dd>{account ? formatMoney(account.balanceCents, account.currency) : loading ? 'Setting up…' : profile.accountBalance ? formatMoney(profile.accountBalance, profile.currency) : 'Not available'}</dd>
      </div>
      <div>
        <dt>Account number</dt>
        <dd>{account?.accountNumber || profile?.accountNumber || (loading ? 'Setting up…' : 'Not available')}</dd>
      </div>
      <div>
        <dt>Demo account status</dt>
        <dd>{account?.status || (loading ? 'Setting up…' : 'Unavailable')}</dd>
      </div>
    </dl>
  )
}

function CustomerProfileDetails({ profile, user }) {
  return (
    <article className="dash-panel customer-profile-panel">
      <div className="panel-heading"><div><span className="panel-kicker">YOUR PROFILE</span><h2>Customer details</h2></div><span className="profile-status profile-status--verified"><i /> Email verified</span></div>
      <dl className="profile-details">
        <div><dt>Full name</dt><dd>{profile.fullName}</dd></div>
        <div><dt>Email address</dt><dd>{user.email}</dd></div>
        <div><dt>Phone number</dt><dd>{profile.phoneNumber}</dd></div>
        <div><dt>Date of birth</dt><dd>{profile.dateOfBirth}</dd></div>
        <div><dt>Residential address</dt><dd>{profile.residentialAddress}</dd></div>
        <div><dt>State or province</dt><dd>{profile.stateProvince || 'Not provided'}</dd></div>
        <div><dt>Post/ZIP code</dt><dd>{profile.postalCode || 'Not provided'}</dd></div>
        <div><dt>Country of residence</dt><dd>{profile.countryOfResidence || countries.find(({ code }) => code === profile.countryCode)?.name || 'Not provided'}</dd></div>
        <div><dt>Customer ID</dt><dd className="customer-id">{profile.customerId}</dd></div>
      </dl>
    </article>
  )
}

const customerTabs = [
  { id: 'overview', label: 'Overview', subtitle: 'Your balance, account details, and latest activity.' },
  { id: 'deposit', label: 'Deposit', subtitle: 'Account credits are posted by an authorized administrator.' },
  { id: 'transfer', label: 'Transfer', subtitle: 'Send funds internally to another Pioneer demo account.' },
  { id: 'cards', label: 'Cards', subtitle: 'Review card availability for your demo account.' },
  { id: 'loans', label: 'Loans', subtitle: 'Review loan service availability for your demo account.' },
  { id: 'history', label: 'History', subtitle: 'Review your demo account transaction history.' },
  { id: 'settings', label: 'Settings', subtitle: 'Review your account and profile settings.' },
  { id: 'profile', label: 'Profile', subtitle: 'Review the customer profile linked to your account.' },
]

const Icon = ({ name }) => {
  const paths = {
    grid: <><rect x="3" y="3" width="6" height="6" rx="1" /><rect x="15" y="3" width="6" height="6" rx="1" /><rect x="3" y="15" width="6" height="6" rx="1" /><rect x="15" y="15" width="6" height="6" rx="1" /></>,
    card: <><rect x="2.5" y="4.5" width="19" height="15" rx="2.5" /><path d="M3 9h18M7 15h3" /></>,
    arrows: <><path d="M7 7h13m0 0-4-4m4 4-4 4M17 17H4m0 0 4 4m-4-4 4-4" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m7 14 4-4 4 3 6-7" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.8 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.8-1l-1.7.7-1.4-2.4 1.4-1.1A8 8 0 0 1 7 13l-1.8-.3V9.9L7 9.6a8 8 0 0 1 .8-1.8L6.4 6.4 7.8 4l1.7.7a8 8 0 0 1 1.8-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.8 1L18.2 4l1.4 2.4-1.4 1.4a8 8 0 0 1 .8 1.8l1.8.3v2.8l-1.8.3a8 8 0 0 1-.8 2Z" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5m-5 5V3" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  }
  return <svg className="dash-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
}

function DashboardHeader({ mode, user, profile, theme, onToggleTheme, onLogout }) {
  const isAdmin = mode === 'admin'
  const name = profile?.fullName || user?.displayName || user?.email || 'Pioneer customer'
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
  return (
    <header className="dash-topbar">
      <Link to="/" className="dash-brand"><BrandMark /><span>pioneer</span></Link>
      <div className="dash-topbar__right">
        <span className="demo-badge"><span /> {isAdmin ? 'ADMIN ACCESS' : 'CUSTOMER PROFILE'}</span>
        <button className="dash-icon-button" type="button" aria-label="Notifications unavailable" title="Notifications aren't connected yet" disabled><Icon name="bell" /></button>
        <button className="theme-toggle" type="button" aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} aria-pressed={theme === 'dark'} onClick={onToggleTheme}>
          {theme === 'light' ? <span aria-hidden="true">☾</span> : <span aria-hidden="true">☼</span>}
        </button>
        <div className="dash-profile">
          <span className="profile-avatar">{initials}</span>
          <span className="dash-profile__text"><strong>{name}</strong><small>{isAdmin ? 'Authorized administrator' : user?.email}</small></span>
          <button className="dash-sign-out" type="button" onClick={onLogout}>Sign out</button>
        </div>
      </div>
    </header>
  )
}

function Sidebar({ mode }) {
  const isAdmin = mode === 'admin'
  const location = useLocation()
  const items = isAdmin
    ? [['Overview', 'grid', '/admin'], ['Customers', 'users', '/admin#customers'], ['Activity', 'chart', '/admin#activity'], ['Security', 'shield', '/admin#security']]
    : [
      ['Overview', 'grid', '/dashboard#overview'],
      ['Deposit', 'plus', '/dashboard#deposit'],
      ['Transfer', 'arrows', '/dashboard#transfer'],
      ['Cards', 'card', '/dashboard#cards'],
      ['Loans', 'shield', '/dashboard#loans'],
      ['History', 'chart', '/dashboard#history'],
      ['Settings', 'settings', '/dashboard#settings'],
      ['Profile', 'users', '/dashboard#profile'],
    ]

  return (
    <aside className="dash-sidebar">
      <span className="sidebar-label">WORKSPACE</span>
      <nav className="sidebar-nav" aria-label={`${isAdmin ? 'Admin' : 'User'} dashboard navigation`}>
        {items.map(([label, icon, to]) => (
          <Link className={location.pathname + location.hash === to || (!location.hash && to === (isAdmin ? '/admin' : '/dashboard#overview')) ? 'sidebar-link sidebar-link--active' : 'sidebar-link'} to={to} key={label}>
            <Icon name={icon} /><span>{label}</span>
          </Link>
        ))}
      </nav>
      <div className="sidebar-spacer" />
      <div className="sidebar-help"><span className="help-mark"><Icon name="shield" /></span><strong>{isAdmin ? 'Administrator access' : 'Profile security'}</strong><p>{isAdmin ? 'Access is granted through a trusted Firebase administrator claim.' : 'Your profile is private to your account and authorized administrators.'}</p></div>
      <Link to="/" className="sidebar-link sidebar-link--back"><span className="back-arrow">←</span><span>Back to Pioneer</span></Link>
      <div className="sidebar-mode"><span className={isAdmin ? 'mode-dot mode-dot--admin' : 'mode-dot'} /> {isAdmin ? 'Administrator' : 'Customer'}</div>
    </aside>
  )
}

function DashboardShell({ mode, user, profile, theme, onToggleTheme, onLogout, logoutError, title, subtitle, children }) {
  return (
    <div className="dashboard-page">
      <DashboardHeader mode={mode} user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={onLogout} />
      <div className="dashboard-layout">
        <Sidebar mode={mode} />
        <main className="dashboard-main">
          <div className="dash-page-heading">
            <div><span className="dash-date">{mode === 'user' ? title.toUpperCase() : 'SECURE ACCOUNT OVERVIEW'}</span><h1>{title}</h1><p>{subtitle}</p></div>
              <span className="dash-sample-notice">{mode === 'user' ? 'Demo ledger · no real money' : 'Financial services are not connected'}</span>
          </div>
            {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
          {children}
          <footer className="dash-footer">Pioneer profile access <span>·</span> {mode === 'user' ? 'Demo ledger only · no real money' : 'Banking services are not connected'}</footer>
        </main>
      </div>
    </div>
  )
}

function UserDashboard({ user, profile, theme, onToggleTheme, onLogout, logoutError }) {
  const location = useLocation()
  const activeTab = customerTabs.find(({ id }) => id === location.hash.slice(1)) || customerTabs[0]
  const unavailableSections = [
    { id: 'deposit', title: 'Account credits', description: 'Customers cannot add funds directly. An authorized administrator must credit the account.' },
    { id: 'transfer', title: 'Internal account transfer', description: 'Send simulated funds to another Pioneer demo account. This is not a real interbank transfer.' },
    { id: 'cards', title: 'Cards', description: 'Card issuing and card controls are not part of this demo ledger.' },
    { id: 'loans', title: 'Loans', description: 'Loan applications, decisions, and servicing are not part of this demo ledger.' },
    { id: 'history', title: 'History', description: 'Your latest demo-ledger transactions.' },
    { id: 'settings', title: 'Settings', description: 'Account settings and profile changes are not connected yet. Contact support for assistance.' },
  ]
  const [account, setAccount] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [bankingLoading, setBankingLoading] = useState(true)
  const [bankingError, setBankingError] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const operationKeys = useRef(new Map())

  useEffect(() => {
    let active = true
    let unsubscribe

    ensureCustomerAccount()
      .then((initialAccount) => {
        if (!active) return
        setAccount(initialAccount)
        unsubscribe = subscribeToBankingData(user.uid, {
          onAccount: (nextAccount) => setAccount(nextAccount),
          onTransactions: setTransactions,
          onError: (error) => setBankingError(error.message || 'Banking data could not be loaded.'),
        })
      })
      .catch((error) => {
        if (active) setBankingError(error.message || 'Your demo account could not be loaded.')
      })
      .finally(() => {
        if (active) setBankingLoading(false)
      })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [user.uid])

  const handleTransfer = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const amount = String(formData.get('amount') || '').trim()
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setActionError('Enter an amount with up to two decimal places.')
      setActionMessage('')
      return
    }

    const amountCents = Math.round(Number(amount) * 100)
    const accountNumber = String(formData.get('accountNumber') || '').trim()
    const operationFingerprint = `${accountNumber}:${amountCents}`
    const pendingOperation = operationKeys.current.get('transfer')
    const idempotencyKey = pendingOperation?.fingerprint === operationFingerprint
      ? pendingOperation.key
      : crypto.randomUUID()
    operationKeys.current.set('transfer', { fingerprint: operationFingerprint, key: idempotencyKey })
    setSubmitting(true)
    setActionError('')
    setActionMessage('')
    try {
      await transferDemoFunds(accountNumber, amountCents, idempotencyKey)
      setActionMessage(`Internal demo transfer of ${formatMoney(amountCents, account?.currency)} completed. No real money moved.`)
      operationKeys.current.delete('transfer')
      form.reset()
    } catch (error) {
      setActionError(error.message || 'The demo banking operation could not be completed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DashboardShell mode="user" user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={onLogout} logoutError={logoutError} title={activeTab.id === 'overview' ? `Welcome, ${profile.fullName.split(' ')[0]}` : activeTab.label} subtitle={activeTab.subtitle}>
      {bankingError && <p className="banking-message banking-message--error" role="alert">{bankingError}</p>}
      {activeTab.id === 'overview' && <section className="customer-overview" id="overview">
        <article className="dash-panel customer-account-summary">
          <div className="customer-account-summary__details">
            <span className="panel-kicker">ACCOUNT OVERVIEW</span>
            <h2>Available balance</h2>
            <strong className="customer-account-summary__balance">
              {account ? formatMoney(account.balanceCents, account.currency) : bankingLoading ? 'Setting up…' : profile.accountBalance ? formatMoney(profile.accountBalance, profile.currency) : 'Not available'}
            </strong>
            <p>Demo ledger only. The balance changes only through an admin credit or internal transfer.</p>
            <div className="customer-account-number"><span>Demo account number</span><strong>{account?.accountNumber || profile?.accountNumber || (bankingLoading ? 'Setting up…' : 'Not available')}</strong></div>
          </div>
          <nav className="customer-overview-actions" aria-label="Banking actions">
            <Link to="/dashboard#deposit"><Icon name="plus" /> Account credits</Link>
            <Link to="/dashboard#transfer"><Icon name="arrows" /> Transfer</Link>
            <Link to="/dashboard#cards"><Icon name="card" /> Cards</Link>
            <Link to="/dashboard#loans"><Icon name="shield" /> Apply for loan</Link>
          </nav>
        </article>
        <section className="customer-profile-grid">
          <CustomerProfileDetails profile={profile} user={user} />
          <article className="dash-panel verification-panel">
            <span className="verification-icon"><Icon name="shield" /></span>
            <span className="panel-kicker">ACCOUNT VERIFICATION</span>
            <h2>Profile review in progress</h2>
            <p>Your email is verified. Pioneer has your customer profile, and any additional identity checks will be handled through a secure verification process.</p>
            <div className="verification-status"><span><i /> Account status</span><strong>{profile.accountStatus === 'pendingVerification' ? 'Pending verification' : profile.accountStatus}</strong></div>
          </article>
        </section>
        <section className="dash-panel recent-activity" id="recent-activity">
          <div className="panel-heading">
            <div><span className="panel-kicker">ACCOUNT ACTIVITY</span><h2>Recent activity</h2></div>
            <Link className="recent-activity__history" to="/dashboard#history">View history</Link>
          </div>
          <TransactionList transactions={transactions.slice(0, 5)} uid={user.uid} emptyMessage={bankingLoading ? 'Loading your demo transactions…' : 'No account activity yet. Account credits are posted by an administrator.'} />
        </section>
      </section>}
      {activeTab.id === 'profile' && (
        <section className="customer-tab-content customer-profile-grid" id="profile">
          <CustomerProfileDetails profile={profile} user={user} />
          <article className="dash-panel verification-panel">
            <span className="verification-icon"><Icon name="shield" /></span>
            <span className="panel-kicker">ACCOUNT VERIFICATION</span>
            <h2>{profile.accountStatus === 'pendingVerification' ? 'Profile review in progress' : 'Account status'}</h2>
            <p>Your email is verified. Any additional identity checks will be handled through a secure verification process.</p>
            <div className="verification-status"><span><i /> Account status</span><strong>{profile.accountStatus === 'pendingVerification' ? 'Pending verification' : profile.accountStatus}</strong></div>
            <Link className="customer-tab-link" to="/dashboard#settings">Review account settings</Link>
          </article>
          <article className="dash-panel customer-tab-support">
            <span className="panel-kicker">ACCOUNT LINK</span>
            <h2>Demo account</h2>
            <AccountSnapshot account={account} profile={profile} loading={bankingLoading} />
            <p>Your customer profile is linked to this demo ledger account.</p>
          </article>
        </section>
      )}
      {activeTab.id !== 'overview' && activeTab.id !== 'profile' && (
        <section className="customer-tab-content customer-services-grid" aria-label={`${activeTab.label} details`} id={activeTab.id}>
        {unavailableSections.filter(({ id }) => id === activeTab.id).map(({ id, title, description }) => (
          <article className="dash-panel customer-service-unavailable" key={id}>
            <span className="banking-unavailable__icon"><Icon name={id === 'transfer' ? 'arrows' : id === 'deposit' ? 'plus' : id === 'cards' ? 'card' : id === 'history' ? 'chart' : id === 'settings' ? 'settings' : 'shield'} /></span>
            <span className="panel-kicker">{['deposit', 'transfer', 'history'].includes(id) ? 'DEMO LEDGER' : id === 'settings' ? 'ACCOUNT DETAILS' : 'SERVICE STATUS'}</span>
            <h2>{title}</h2>
            <p>{description}</p>
            {id !== 'settings' && <AccountSnapshot account={account} profile={profile} loading={bankingLoading} />}
            {id === 'deposit' && (
              <div className="customer-feature-list">
                <h3>Balance update policy</h3>
                <ul>
                  <li><span>Customer deposits</span><strong>Not available</strong></li>
                  <li><span>Admin credits</span><strong>Authorized admins only</strong></li>
                  <li><span>Internal transfers</span><strong>Available in the demo</strong></li>
                </ul>
                <p>No real bank deposits or payment rails are connected.</p>
              </div>
            )}
            {id === 'transfer' && (
              <form className="banking-operation-form" onSubmit={handleTransfer}>
                <label>Recipient account number<input name="accountNumber" inputMode="numeric" pattern="[0-9]{10}|[0-9]{12}" maxLength="12" required disabled={submitting || bankingLoading || !account} placeholder="10-digit account number" /></label>
                <label>Amount ({account?.currency || 'USD'})<input name="amount" type="number" min="0.01" max="1000" step="0.01" required disabled={submitting || bankingLoading || !account} placeholder="10.00" /></label>
                <button type="submit" disabled={submitting || bankingLoading || !account}>{submitting ? 'Processing…' : 'Send internal transfer'}</button>
              </form>
            )}
            {id === 'history' && <TransactionList transactions={transactions} uid={user.uid} emptyMessage={bankingLoading ? 'Loading your demo transactions…' : 'No demo transactions yet.'} />}
            {id === 'cards' && <p className="banking-unavailable-note">There are no issued cards or card controls in this demo. Your account above is a simulated ledger account only.</p>}
            {id === 'loans' && <p className="banking-unavailable-note">There are no loan applications or decisions in this demo. Your account balance above is not used for lending eligibility.</p>}
            {id === 'cards' && (
              <div className="customer-feature-list">
                <h3>Card services</h3>
                <ul>
                  <li><span>Virtual card</span><strong>Not issued</strong></li>
                  <li><span>Physical card</span><strong>Not issued</strong></li>
                  <li><span>Freeze and controls</span><strong>Unavailable</strong></li>
                </ul>
                <Link className="customer-tab-link" to="/dashboard#overview">Back to account overview</Link>
              </div>
            )}
            {id === 'loans' && (
              <div className="customer-feature-list">
                <h3>Loan services</h3>
                <ul>
                  <li><span>Applications</span><strong>Unavailable</strong></li>
                  <li><span>Eligibility checks</span><strong>Not performed</strong></li>
                  <li><span>Repayments</span><strong>Unavailable</strong></li>
                </ul>
                <p>No application has been submitted, and no credit decision has been made.</p>
              </div>
            )}
            {id === 'settings' && (
              <>
                <AccountSnapshot account={account} profile={profile} loading={bankingLoading} />
                <dl className="settings-profile-details">
                  <div><dt>Account holder</dt><dd>{profile.fullName}</dd></div>
                  <div><dt>Email address</dt><dd>{user.email}</dd></div>
                  <div><dt>Phone number</dt><dd>{profile.phoneNumber}</dd></div>
                  <div><dt>State or province</dt><dd>{profile.stateProvince || 'Not provided'}</dd></div>
                  <div><dt>Post/ZIP code</dt><dd>{profile.postalCode || 'Not provided'}</dd></div>
                  <div><dt>Country of residence</dt><dd>{profile.countryOfResidence || countries.find(({ code }) => code === profile.countryCode)?.name || 'Not provided'}</dd></div>
                  <div><dt>Customer ID</dt><dd>{profile.customerId}</dd></div>
                </dl>
                <div className="customer-feature-list">
                  <h3>Security and preferences</h3>
                  <ul>
                    <li><span>Email verification</span><strong>{user.emailVerified ? 'Verified' : 'Not verified'}</strong></li>
                    <li><span>Profile updates</span><strong>Read-only</strong></li>
                    <li><span>Theme</span><strong>{theme === 'dark' ? 'Dark' : 'Light'}</strong></li>
                  </ul>
                  <Link className="customer-tab-link" to="/forgot-password">Reset password</Link>
                  <button className="customer-tab-link customer-tab-link--button" type="button" onClick={onToggleTheme}>Switch to {theme === 'dark' ? 'light' : 'dark'} theme</button>
                </div>
                <p className="banking-unavailable-note">Profile data is read-only here. Contact support if any information is incorrect.</p>
              </>
            )}
          </article>
        ))}
        </section>
      )}
      {(actionError || actionMessage) && (
        <p className={actionError ? 'banking-message banking-message--error' : 'banking-message banking-message--success'} role={actionError ? 'alert' : 'status'}>
          {actionError || actionMessage}
        </p>
      )}
    </DashboardShell>
  )
}

function AdminDashboard({ user, profile, theme, onToggleTheme, onLogout, logoutError }) {
  const [crediting, setCrediting] = useState(false)
  const [creditError, setCreditError] = useState('')
  const [creditMessage, setCreditMessage] = useState('')
  const creditOperation = useRef(null)
  const [customers, setCustomers] = useState([])
  const [customerCursor, setCustomerCursor] = useState(null)
  const [customerPageNextCursor, setCustomerPageNextCursor] = useState(null)
  const [cursorHistory, setCursorHistory] = useState([])
  const [customerLoading, setCustomerLoading] = useState(true)
  const [customerError, setCustomerError] = useState('')
  const [customerEditUid, setCustomerEditUid] = useState('')
  const [customerEdit, setCustomerEdit] = useState(null)
  const [customerSaving, setCustomerSaving] = useState(false)
  const [customerSaveError, setCustomerSaveError] = useState('')
  const [customerSaveMessage, setCustomerSaveMessage] = useState('')
  const [customerReload, setCustomerReload] = useState(0)

  useEffect(() => {
    let active = true
    getCustomerDirectoryPage(customerCursor)
      .then((page) => {
        if (active) setCustomers(page.customers)
        if (active) setCustomerPageNextCursor(page.nextCursor)
      })
      .catch((error) => {
        if (active) setCustomerError(error.message || 'Customer records could not be loaded.')
      })
      .finally(() => {
        if (active) setCustomerLoading(false)
      })
    return () => { active = false }
  }, [customerCursor, customerReload])

  const startCustomerEdit = (customer) => {
    setCustomerEditUid(customer.uid)
    setCustomerEdit({
      fullName: customer.fullName || '',
      phoneNumber: customer.phoneNumber || '',
      dateOfBirth: customer.dateOfBirth || '',
      residentialAddress: customer.residentialAddress || '',
      stateProvince: customer.stateProvince || '',
      postalCode: customer.postalCode || '',
      countryCode: customer.countryCode || '',
    })
    setCustomerSaveError('')
    setCustomerSaveMessage('')
  }

  const handleRefreshCustomers = () => {
    setCustomerLoading(true)
    setCustomerError('')
    setCustomerReload((value) => value + 1)
  }

  const handleCustomerSave = async (event) => {
    event.preventDefault()
    setCustomerSaving(true)
    setCustomerSaveError('')
    setCustomerSaveMessage('')
    try {
      await updateCustomerProfile(customerEditUid, customerEdit)
      setCustomerSaveMessage('Customer profile updated. Existing account currency and balances were not changed.')
      setCustomerEditUid('')
      setCustomerEdit(null)
      setCustomerLoading(true)
      setCustomerError('')
      setCustomerReload((value) => value + 1)
    } catch (error) {
      setCustomerSaveError(error.message || 'The customer profile could not be updated.')
    } finally {
      setCustomerSaving(false)
    }
  }

  const handleNextCustomerPage = () => {
    if (!customerPageNextCursor) return
    setCursorHistory((history) => [...history, customerCursor])
    setCustomerCursor(customerPageNextCursor)
    setCustomerLoading(true)
    setCustomerError('')
    setCustomerEditUid('')
    setCustomerEdit(null)
  }

  const handlePreviousCustomerPage = () => {
    if (!cursorHistory.length) return
    setCustomerCursor(cursorHistory[cursorHistory.length - 1])
    setCursorHistory((history) => history.slice(0, -1))
    setCustomerLoading(true)
    setCustomerError('')
    setCustomerEditUid('')
    setCustomerEdit(null)
  }

  const handleCredit = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const accountNumber = String(formData.get('accountNumber') || '').trim()
    const amount = String(formData.get('amount') || '').trim()
    const reason = String(formData.get('reason') || '').trim()
    if (!/^(?:[0-9]{10}|[0-9]{12})$/.test(accountNumber)) {
      setCreditError('Enter the customer’s 10-digit account number.')
      setCreditMessage('')
      return
    }
    if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setCreditError('Enter an amount with up to two decimal places.')
      setCreditMessage('')
      return
    }
    if (reason.length < 5 || reason.length > 200) {
      setCreditError('Enter a credit reason between 5 and 200 characters.')
      setCreditMessage('')
      return
    }

    const amountCents = Math.round(Number(amount) * 100)
    const fingerprint = `${accountNumber}:${amountCents}:${reason}`
    const idempotencyKey = creditOperation.current?.fingerprint === fingerprint
      ? creditOperation.current.key
      : crypto.randomUUID()
    creditOperation.current = { fingerprint, key: idempotencyKey }
    setCrediting(true)
    setCreditError('')
    setCreditMessage('')
    try {
      const result = await creditDemoAccount(accountNumber, amountCents, reason, idempotencyKey)
      creditOperation.current = null
      form.reset()
      setCreditMessage(`Credit completed. New balance: ${formatMoney(result.balanceCents, result.currency)}. Audit record: ${result.transactionId}.`)
    } catch (error) {
      setCreditError(error.message || 'The account credit could not be completed.')
    } finally {
      setCrediting(false)
    }
  }

  return (
    <DashboardShell mode="admin" user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={onLogout} logoutError={logoutError} title="Operations overview" subtitle="Issue audited demo-account credits. Account transfers are processed by the trusted ledger.">
      <section className="dash-panel admin-credit-panel">
        <div className="panel-heading">
          <div><span className="panel-kicker">ADMIN-ONLY BALANCE UPDATE</span><h2>Credit a customer account</h2></div>
        </div>
        <p>Credits require a customer’s account number and a recorded reason. Use the currency shown in that customer’s account details. Every credit creates immutable ledger and audit entries. Maximum per credit: 1,000 currency units.</p>
        <form className="banking-operation-form admin-credit-form" onSubmit={handleCredit}>
          <label>Customer account number<input name="accountNumber" inputMode="numeric" pattern="[0-9]{10}|[0-9]{12}" maxLength="12" required disabled={crediting} placeholder="10-digit account number" /></label>
          <label>Credit amount (account currency)<input name="amount" type="number" min="0.01" max="1000" step="0.01" required disabled={crediting} placeholder="100.00" /></label>
          <label>Reason for credit<textarea name="reason" minLength="5" maxLength="200" required disabled={crediting} placeholder="Describe the authorized credit" /></label>
          <button type="submit" disabled={crediting}>{crediting ? 'Processing…' : 'Post admin credit'}</button>
        </form>
        {creditError && <p className="banking-message banking-message--error" role="alert">{creditError}</p>}
        {creditMessage && <p className="banking-message banking-message--success" role="status">{creditMessage}</p>}
        <p className="banking-unavailable-note">This updates simulated balances only. It does not send money from a bank or payment provider. Review existing balances and legacy demo deposits before issuing credits.</p>
      </section>
      <section className="admin-stats" aria-label="Balance policy">
        <article className="admin-stat"><span className="admin-stat__top">CUSTOMER DEPOSITS</span><strong>No</strong><small>Customers cannot credit themselves</small></article>
        <article className="admin-stat"><span className="admin-stat__top">ADMIN CREDITS</span><strong>Yes</strong><small>Reason and audit record required</small></article>
        <article className="admin-stat"><span className="admin-stat__top">ACCOUNT TRANSFERS</span><strong>Yes</strong><small>Processed atomically by the ledger</small></article>
        <article className="admin-stat"><span className="admin-stat__top">INTERBANK RAILS</span><strong>No</strong><small>Not connected in this demo</small></article>
      </section>

      <section className="admin-dashboard-grid">
        <article className="dash-panel admin-chart-panel" id="activity">
          <div className="panel-heading"><div><span className="panel-kicker">PLATFORM ACTIVITY</span><h2>Account growth</h2></div><span className="chart-period">Last 30 days⌄</span></div>
          <div className="admin-empty-state">Account growth data will appear when a trusted Firebase admin service is configured.</div>
          <p className="panel-disclaimer">No customer metrics are loaded or shown in this view.</p>
        </article>

        <article className="dash-panel review-panel" id="security">
          <div className="panel-heading"><div><span className="panel-kicker">ACTION REQUIRED</span><h2>Review queue</h2></div></div>
          <div className="review-queue">
            <p className="admin-empty-state">No review queue is connected. Identity checks and account decisions require a trusted backend workflow.</p>
          </div>
          <button type="button" className="review-all-button" disabled title="Review workflows require an authenticated admin backend">Review queue <span>↗</span></button>
        </article>
      </section>

      <section className="dash-panel customer-panel" id="customers">
        <div className="panel-heading customer-heading">
          <div><span className="panel-kicker">PEOPLE AT PIONEER</span><h2>Customer records</h2></div>
          <button type="button" className="customer-edit-button" disabled={customerLoading} onClick={handleRefreshCustomers}>{customerLoading ? 'Loading…' : 'Refresh'}</button>
        </div>
        <div className="customer-table-wrap">
          {customerLoading && <p className="admin-empty-state">Loading customer records…</p>}
          {customerError && <p className="banking-message banking-message--error" role="alert">{customerError}</p>}
          {!customerLoading && !customerError && !customers.length && <p className="admin-empty-state">No customer records were found.</p>}
          <div className="customer-directory">
            {customers.map((customer) => (
              <article className="customer-directory-card" key={customer.uid}>
                <header className="customer-directory-card__heading">
                  <div><h3>{customer.fullName || 'Customer profile'}</h3><p>{customer.email}</p></div>
                  <button type="button" className="customer-edit-button" onClick={() => startCustomerEdit(customer)}>Edit profile</button>
                </header>
                <dl className="customer-directory-card__details">
                  <div><dt>Account number</dt><dd>{customer.accountNumber || (customer.accountSetupRequired ? (getCurrencyForCountry(customer.countryCode) ? 'Pending account setup' : 'Country required to open account') : 'Not available')}</dd></div>
                  <div><dt>Account balance</dt><dd>{customer.balanceCents == null ? (customer.accountSetupRequired ? (getCurrencyForCountry(customer.countryCode) ? 'Pending account setup' : 'Country required to open account') : 'Not available') : formatMoney(customer.balanceCents, customer.currency)}</dd></div>
                  <div><dt>Account currency</dt><dd>{customer.currency || 'Not set'}</dd></div>
                  <div><dt>Account status</dt><dd>{customer.accountStatus === 'pendingVerification' ? 'Pending verification' : customer.accountStatus || 'Not set'}</dd></div>
                  <div><dt>Country of residence</dt><dd>{customer.countryOfResidence || countries.find(({ code }) => code === customer.countryCode)?.name || 'Not provided'}</dd></div>
                  <div><dt>Phone</dt><dd>{customer.phoneNumber}</dd></div>
                  <div><dt>Date of birth</dt><dd>{customer.dateOfBirth}</dd></div>
                  <div><dt>State or province</dt><dd>{customer.stateProvince || 'Not provided'}</dd></div>
                  <div><dt>Post/ZIP code</dt><dd>{customer.postalCode || 'Not provided'}</dd></div>
                  <div className="customer-directory-card__address"><dt>Residential address</dt><dd>{customer.residentialAddress}</dd></div>
                </dl>
                {customerEditUid === customer.uid && customerEdit && (
                  <form className="customer-profile-edit" onSubmit={handleCustomerSave}>
                    <h4>Edit customer profile</h4>
                    <div className="customer-profile-edit__fields">
                      <label>Full name<input required minLength="2" maxLength="100" value={customerEdit.fullName} onChange={(event) => setCustomerEdit({ ...customerEdit, fullName: event.target.value })} /></label>
                      <label>Phone number<input required minLength="7" maxLength="30" value={customerEdit.phoneNumber} onChange={(event) => setCustomerEdit({ ...customerEdit, phoneNumber: event.target.value })} /></label>
                      <label>Date of birth<input type="date" required value={customerEdit.dateOfBirth} onChange={(event) => setCustomerEdit({ ...customerEdit, dateOfBirth: event.target.value })} /></label>
                      <label>State or province<input required minLength="2" maxLength="100" value={customerEdit.stateProvince} onChange={(event) => setCustomerEdit({ ...customerEdit, stateProvince: event.target.value })} /></label>
                      <label>Post/ZIP code<input required minLength="2" maxLength="20" value={customerEdit.postalCode} onChange={(event) => setCustomerEdit({ ...customerEdit, postalCode: event.target.value })} /></label>
                      <label>Country of residence<select required value={customerEdit.countryCode} onChange={(event) => setCustomerEdit({ ...customerEdit, countryCode: event.target.value })}>
                        <option value="">Select a country</option>
                        {countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
                      </select></label>
                      <label className="customer-profile-edit__address">Residential address<textarea required minLength="5" maxLength="250" value={customerEdit.residentialAddress} onChange={(event) => setCustomerEdit({ ...customerEdit, residentialAddress: event.target.value })} /></label>
                    </div>
                    <p className="customer-profile-edit__note">{customer.accountSetupRequired ? (getCurrencyForCountry(customerEdit.countryCode) ? 'Saving a supported country allows account provisioning with a unique account number and zero starting balance.' : 'Select a supported country of residence so an account can be opened for this customer.') : 'Country changes do not change the currency, balance, account number, or ledger of an already-open account.'} {customerEdit.countryCode && `New accounts use ${getCurrencyForCountry(customerEdit.countryCode)}.`}</p>
                    {customerSaveError && <p className="banking-message banking-message--error" role="alert">{customerSaveError}</p>}
                    <div className="customer-profile-edit__actions">
                      <button type="submit" disabled={customerSaving}>{customerSaving ? 'Saving…' : 'Save profile'}</button>
                      <button type="button" className="customer-edit-cancel" disabled={customerSaving} onClick={() => { setCustomerEditUid(''); setCustomerEdit(null) }}>Cancel</button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>
          {customerSaveMessage && <p className="banking-message banking-message--success" role="status">{customerSaveMessage}</p>}
          {!customerLoading && !customerError && (cursorHistory.length > 0 || customerPageNextCursor) && (
            <nav className="customer-directory-pagination" aria-label="Customer records pages">
              <button type="button" disabled={!cursorHistory.length} onClick={handlePreviousCustomerPage}>Previous</button>
              <span>Customer records are shown 40 at a time</span>
              <button type="button" disabled={!customerPageNextCursor} onClick={handleNextCustomerPage}>Next</button>
            </nav>
          )}
        </div>
        <p className="panel-disclaimer">Email and access role are read-only. Account numbers, currencies, balances, and ledger records can only be changed by trusted banking functions. All profile edits are audited.</p>
      </section>
    </DashboardShell>
  )
}

function Dashboard({ mode, user, profile, theme, onToggleTheme }) {
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')

  const handleLogout = async () => {
    setLogoutError('')
    try {
      await logoutCustomer()
      navigate('/login', { replace: true })
    } catch {
      setLogoutError('We could not end your session. Please try again and close this browser if the problem continues.')
    }
  }

  return mode === 'admin'
    ? <AdminDashboard user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={handleLogout} logoutError={logoutError} />
    : <UserDashboard user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={handleLogout} logoutError={logoutError} />
}

export default Dashboard
