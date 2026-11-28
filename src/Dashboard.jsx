import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import './Dashboard.css'
import { logoutCustomer } from './auth/customer.js'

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
            <div>            <span className="dash-date">SECURE ACCOUNT OVERVIEW</span><h1>{title}</h1><p>{subtitle}</p></div>
              <span className="dash-sample-notice">Financial services are not connected</span>
          </div>
            {logoutError && <p className="auth-error" role="alert">{logoutError}</p>}
          {children}
          <footer className="dash-footer">Pioneer profile access <span>·</span> Banking services are not connected</footer>
        </main>
      </div>
    </div>
  )
}

function UserDashboard({ user, profile, theme, onToggleTheme, onLogout, logoutError }) {
  const unavailableSections = [
    { id: 'deposit', title: 'Deposits', description: 'Deposit options are not connected. No money can be added through this prototype.' },
    { id: 'transfer', title: 'Transfers', description: 'Transfers are not available. No money movement is enabled in this prototype.' },
    { id: 'cards', title: 'Cards', description: 'Card issuing and card controls are not connected.' },
    { id: 'loans', title: 'Loans', description: 'Loan applications, decisions, and servicing are not connected.' },
    { id: 'history', title: 'History', description: 'No account or transaction history is available because banking services are not connected.' },
    { id: 'settings', title: 'Settings', description: 'Account settings and profile changes are not connected yet. Contact support for assistance.' },
  ]

  return (
    <DashboardShell mode="user" user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={onLogout} logoutError={logoutError} title={`Welcome, ${profile.fullName.split(' ')[0]}`} subtitle="Your verified sign-in and customer profile.">
      <section className="customer-overview" id="overview">
        <article className="dash-panel customer-account-summary">
          <div className="customer-account-summary__details">
            <span className="panel-kicker">ACCOUNT OVERVIEW</span>
            <h2>Available balance</h2>
            <strong className="customer-account-summary__balance">Unavailable</strong>
            <p>Banking accounts are not connected in this prototype, so no balance is available.</p>
            <div className="customer-account-number"><span>Account number</span><strong>Not issued</strong></div>
          </div>
          <nav className="customer-overview-actions" aria-label="Banking actions">
            <Link to="/dashboard#deposit"><Icon name="plus" /> Deposit</Link>
            <Link to="/dashboard#transfer"><Icon name="arrows" /> Transfer</Link>
            <Link to="/dashboard#cards"><Icon name="card" /> Cards</Link>
            <Link to="/dashboard#loans"><Icon name="shield" /> Apply for loan</Link>
          </nav>
        </article>
        <section className="customer-profile-grid">
          <article className="dash-panel customer-profile-panel" id="profile">
            <div className="panel-heading"><div><span className="panel-kicker">YOUR PROFILE</span><h2>Customer details</h2></div><span className="profile-status profile-status--verified"><i /> Email verified</span></div>
            <dl className="profile-details">
              <div><dt>Full name</dt><dd>{profile.fullName}</dd></div>
              <div><dt>Email address</dt><dd>{user.email}</dd></div>
              <div><dt>Phone number</dt><dd>{profile.phoneNumber}</dd></div>
              <div><dt>Date of birth</dt><dd>{profile.dateOfBirth}</dd></div>
              <div><dt>Residential address</dt><dd>{profile.residentialAddress}</dd></div>
              <div><dt>Customer ID</dt><dd className="customer-id">{profile.customerId}</dd></div>
            </dl>
          </article>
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
          <p className="admin-empty-state">Transactions will appear here when secure banking services are connected. No activity is available yet.</p>
        </section>
      </section>
      <section className="customer-services-grid" aria-label="Banking services">
        {unavailableSections.map(({ id, title, description }) => (
          <article className="dash-panel customer-service-unavailable" id={id} key={id}>
            <span className="banking-unavailable__icon"><Icon name={id === 'transfer' ? 'arrows' : id === 'deposit' ? 'plus' : id === 'cards' ? 'card' : id === 'history' ? 'chart' : id === 'settings' ? 'settings' : 'shield'} /></span>
            <span className="panel-kicker">NOT CONNECTED</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </article>
        ))}
      </section>
    </DashboardShell>
  )
}

function AdminDashboard({ user, profile, theme, onToggleTheme, onLogout, logoutError }) {
  return (
    <DashboardShell mode="admin" user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} onLogout={onLogout} logoutError={logoutError} title="Operations overview" subtitle="Authorized administrator access. Banking operations are not connected.">
      <section className="admin-stats" aria-label="Platform metrics">
        <article className="admin-stat"><span className="admin-stat__top">CUSTOMER RECORDS</span><strong>—</strong><small>Connect a trusted admin service</small></article>
        <article className="admin-stat"><span className="admin-stat__top">ACTIVE ACCOUNTS</span><strong>—</strong><small>Not available in this build</small></article>
        <article className="admin-stat"><span className="admin-stat__top">PENDING REVIEWS</span><strong>—</strong><small>Not available in this build</small></article>
        <article className="admin-stat"><span className="admin-stat__top">PLATFORM STATUS</span><strong>—</strong><small>No operational service connected</small></article>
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
        <div className="panel-heading customer-heading"><div><span className="panel-kicker">PEOPLE AT PIONEER</span><h2>Customer records</h2></div></div>
        <div className="customer-table-wrap">
          <p className="admin-empty-state">Customer records are not loaded. This view will read records through a backend-authorized admin workflow only.</p>
        </div>
        <p className="panel-disclaimer">This admin dashboard does not display customer data until secure backend authorization and access rules are configured.</p>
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
