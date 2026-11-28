import { useRef, useState } from 'react'
import { getIdTokenResult, sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { auth, firebaseConfigured, missingFirebaseConfig } from '../firebase.js'
import { countries, getCurrencyForCountry } from '../countries.js'
import { completeCustomerProfile, logoutCustomer, loginCustomer, registerCustomer, RegistrationProfileError } from './customer.js'
import { useAuth } from './AuthContext.jsx'
import './AuthPage.css'

const errorMessages = {
  'auth/email-already-in-use': 'An account already exists for this email. Try signing in instead.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Choose a stronger password with at least 8 characters.',
  'auth/invalid-credential': 'That email and password combination was not recognized.',
  'auth/user-disabled': 'This account is disabled. Contact support for help.',
  'auth/too-many-requests': 'Too many attempts. Wait a little while and try again.',
  'auth/network-request-failed': 'We could not reach Firebase. Check your connection and try again.',
  'auth/operation-not-allowed': 'Email and password sign-in is disabled in Firebase Authentication settings.',
  'auth/admin-restricted-operation': 'Firebase is reachable, but public account creation is disabled for this project. Enable Email/Password sign-up in Firebase Authentication settings.',
  'auth/admin-only-operation': 'Firebase is reachable, but public account creation is disabled for this project. Enable Email/Password sign-up in Firebase Authentication settings.',
  'auth/unauthorized-domain': 'This domain is not authorized in Firebase Authentication settings.',
  'auth/expired-action-code': 'That verification or reset link has expired. Request a new one.',
  'auth/invalid-action-code': 'That verification or reset link is invalid or has already been used.',
  'auth/permission-denied': 'Firebase denied this profile operation. Confirm the deployed Firestore rules match firestore.rules.',
  'permission-denied': 'Firebase denied this profile operation. Confirm the deployed Firestore rules match firestore.rules.',
  'unavailable': 'Firebase is temporarily unavailable. Check your connection and try again.',
}

function getErrorMessage(error) {
  if (error instanceof RegistrationProfileError) {
    const causeMessage = errorMessages[error.cause?.code]
    return `Your Firebase sign-in account exists, but the customer profile could not be saved. ${causeMessage || 'Your sign-in remains active; complete the profile again to retry, or contact support if the problem continues.'}`
  }
  if (error?.code === 'admin/not-authorized') return 'This account does not have administrator access. Use an account provisioned by a Pioneer administrator.'
  if (error?.code && errorMessages[error.code]) return errorMessages[error.code]
  return 'We could not complete that request. Please try again. If it keeps happening, contact support.'
}

function AuthBrand({ theme, onToggleTheme }) {
  return (
    <header className="auth-topbar">
      <Link to="/" className="brand" aria-label="Pioneer home">
        <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
        <span>pioneer</span>
      </Link>
      <div>
        <button
          className="theme-toggle"
          type="button"
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-pressed={theme === 'dark'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? '☾' : '☼'}
        </button>
        <Link className="auth-topbar__link" to="/">Back to home</Link>
      </div>
    </header>
  )
}

function AuthLayout({ theme, onToggleTheme, eyebrow, title, description, children }) {
  return (
    <main className="auth-page">
      <AuthBrand theme={theme} onToggleTheme={onToggleTheme} />
      <div className="auth-layout">
        <aside className="auth-aside">
          <span className="auth-aside__kicker"><i /> BANKING, IN YOUR CORNER</span>
          <p>Good things grow<br />from a <span>strong start.</span></p>
          <div className="auth-aside__decoration" aria-hidden="true"><i /><i /><i /><i /><i /></div>
          <span className="auth-aside__foot">A little more clarity. A lot more confidence.</span>
        </aside>
        <section className="auth-card">
          <span className="auth-card__eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="auth-card__description">{description}</p>
          {children}
        </section>
      </div>
      <footer className="auth-footer"><span>© {new Date().getFullYear()} Pioneer</span><span>Secure account access</span></footer>
    </main>
  )
}

function FirebaseSetupMessage() {
  return (
    <div className="firebase-setup-message" role="status">
      <strong>Connect your Firebase project to continue</strong>
      <p>Copy <code>.env.example</code> to <code>.env.local</code>, add your Firebase web app settings, then enable Email/Password in Firebase Authentication.</p>
      <p className="setup-missing">Missing settings: {missingFirebaseConfig.join(', ')}</p>
      <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Open Firebase Console ↗</a>
    </div>
  )
}

function LoginPage({ theme, onToggleTheme, adminOnly = false }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, profile, isAdmin, loading, profileError, refreshSession } = useAuth()

  if (firebaseConfigured && !loading && user) {
    if (isAdmin) return <Navigate to="/admin" replace />
    if (!adminOnly) {
      if (profileError) return <Navigate to="/profile-setup-required" replace />
      if (!profile) return <Navigate to="/register" replace />
      if (!user.emailVerified) return <Navigate to="/verify-email" replace />
      if (profile?.role === 'customer') return <Navigate to="/dashboard" replace />
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const credential = await loginCustomer(email, password)
      if (adminOnly) {
        const token = await getIdTokenResult(credential.user, true)
        if (token.claims.role !== 'admin') {
          await logoutCustomer()
          throw Object.assign(new Error('Administrator access is not assigned.'), { code: 'admin/not-authorized' })
        }
        await refreshSession()
      }
      const target = location.state?.from?.pathname
      navigate(adminOnly ? '/admin' : target === '/admin' ? '/admin' : '/dashboard', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} eyebrow={adminOnly ? 'ADMINISTRATOR ACCESS' : 'WELCOME BACK'} title={adminOnly ? 'Administrator sign in.' : 'Good to see you.'} description={adminOnly ? 'Use an administrator account provisioned through a trusted backend.' : 'Sign in to pick up where you left off.'}>
      {!firebaseConfigured && <FirebaseSetupMessage />}
      {adminOnly && location.state?.adminRequired && <p className="auth-error" role="alert">This account is not authorized to access administrator tools.</p>}
      <form className="auth-form" onSubmit={submit}>
        <label>Email address<input type="email" name="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        <label><span className="auth-label-action">
          <span>Password</span>
          <Link to="/forgot-password">Forgot password?</Link></span>
        <input type="password" name="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={!firebaseConfigured || submitting}>{submitting ? 'Signing in…' : 'Sign in'} <span>↗</span></button>
      </form>
      {!adminOnly && <p className="auth-switch">New to Pioneer? <Link to="/register">Create an account</Link></p>}
    </AuthLayout>
  )
}

function RegisterPage({ theme, onToggleTheme }) {
  const [form, setForm] = useState({ fullName: '', email: '', phoneNumber: '', password: '', confirmPassword: '', dateOfBirth: '', residentialAddress: '', stateProvince: '', postalCode: '', countryCode: '' })
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [stepIndex, setStepIndex] = useState(0)
  const formRef = useRef(null)
  const navigate = useNavigate()
  const { user, profile, isAdmin, loading, refreshSession } = useAuth()
  const steps = user
    ? ['Personal information', 'Address', 'Review']
    : ['Personal information', 'Address', 'Security', 'Review']
  const activeStep = steps[stepIndex]

  if (firebaseConfigured && !loading && user && (profile || isAdmin)) {
    return <Navigate to={!user.emailVerified ? '/verify-email' : isAdmin ? '/admin' : '/dashboard'} replace />
  }

  const updateField = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (!formRef.current.checkValidity()) {
      formRef.current.reportValidity()
      return
    }

    if (activeStep === 'Security' && form.password !== form.confirmPassword) {
      setError('Your passwords do not match.')
      return
    }

    if (stepIndex < steps.length - 1) {
      setStepIndex((current) => current + 1)
      return
    }

    if (!user && form.password.length < 8) {
      setError('Choose a password with at least 8 characters.')
      return
    }
    if (!user && form.password !== form.confirmPassword) {
      setError('Your passwords do not match.')
      return
    }
    if (form.dateOfBirth > new Date().toISOString().slice(0, 10)) {
      setError('Date of birth cannot be in the future.')
      return
    }
    if (!termsAccepted) {
      setError('Please accept the terms to create an account.')
      return
    }
    setSubmitting(true)
    try {
      if (user) {
        const result = await completeCustomerProfile(form)
        const emailVerified = await refreshSession()
        navigate(emailVerified ? '/dashboard' : '/verify-email', { replace: true, state: { verificationEmailSent: result.verificationEmailSent, accountProvisioned: result.accountProvisioned, accountNumber: result.account?.accountNumber } })
      } else {
        const result = await registerCustomer(form)
        navigate('/verify-email', { replace: true, state: { verificationEmailSent: result.verificationEmailSent, accountProvisioned: result.accountProvisioned, accountNumber: result.account?.accountNumber } })
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  const goBack = () => {
    setError('')
    setStepIndex((current) => Math.max(0, current - 1))
  }

  const reviewRow = (label, value) => (
    <div className="registration-review__row" key={label}>
      <dt>{label}</dt>
      <dd>{value || 'Not provided'}</dd>
    </div>
  )

  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} eyebrow="YOUR NEXT CHAPTER" title="Let’s get started." description="A few details to create your Pioneer customer profile.">
      {!firebaseConfigured && <FirebaseSetupMessage />}
      {user && !profile && <div className="firebase-setup-message" role="status"><strong>Finish your existing customer profile</strong><p>Your Firebase sign-in account already exists. Complete the profile fields below; you do not need to choose a role or create another account.</p></div>}
      <ol className={`registration-steps${steps.length === 3 ? ' registration-steps--three' : ''}`} aria-label="Registration progress">
        {steps.map((step, index) => (
          <li className={index === stepIndex ? 'registration-steps__item is-current' : index < stepIndex ? 'registration-steps__item is-complete' : 'registration-steps__item'} aria-current={index === stepIndex ? 'step' : undefined} key={step}>
            <span className="registration-steps__number">{index < stepIndex ? '✓' : index + 1}</span>
            <span className="registration-steps__label">{step}</span>
          </li>
        ))}
      </ol>
      <p className="registration-step-count" aria-live="polite">Step {stepIndex + 1} of {steps.length}: {activeStep}</p>
      <form className="auth-form auth-form--register" onSubmit={submit} ref={formRef}>
        {activeStep === 'Personal information' && (
          <div className="registration-step-fields">
            <label>Full name<input name="fullName" autoComplete="name" required maxLength={100} value={form.fullName} onChange={updateField} placeholder="Your full name" /></label>
            <label>Email address<input type="email" name="email" autoComplete="email" autoCapitalize="none" required readOnly={Boolean(user)} value={user?.email || form.email} onChange={updateField} placeholder="you@example.com" /></label>
            <label>Phone number<input type="tel" name="phoneNumber" autoComplete="tel" required maxLength={30} value={form.phoneNumber} onChange={updateField} placeholder="+1 555 010 1234" /></label>
            <label>Date of birth<input type="date" name="dateOfBirth" autoComplete="bday" required max={new Date().toISOString().slice(0, 10)} value={form.dateOfBirth} onChange={updateField} /></label>
          </div>
        )}
        {activeStep === 'Address' && (
          <div className="registration-step-fields">
            <label>Street address<input name="residentialAddress" autoComplete="street-address" required minLength={5} maxLength={250} value={form.residentialAddress} onChange={updateField} placeholder="Street address" /></label>
            <label>State or province<input name="stateProvince" autoComplete="address-level1" required minLength={2} maxLength={100} value={form.stateProvince} onChange={updateField} placeholder="State or province" /></label>
            <label>Post/ZIP code<input name="postalCode" autoComplete="postal-code" required minLength={2} maxLength={20} value={form.postalCode} onChange={updateField} placeholder="Postcode or ZIP code" /></label>
            <label>Country of residence<select name="countryCode" autoComplete="country" required value={form.countryCode} onChange={updateField}>
              <option value="">Select your country</option>
              {countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
            </select></label>
            {form.countryCode && <p className="auth-privacy-note">Your new account will use {getCurrencyForCountry(form.countryCode)}. Account currency stays fixed after opening.</p>}
          </div>
        )}
        {activeStep === 'Security' && (
          <div className="registration-step-fields">
            <label>Password<input type="password" name="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={updateField} placeholder="At least 8 characters" /></label>
            <label>Confirm password<input type="password" name="confirmPassword" autoComplete="new-password" minLength={8} required value={form.confirmPassword} onChange={updateField} placeholder="Enter it again" /></label>
            <p className="auth-privacy-note">Your password is securely handled by Firebase Authentication and is never written to your profile.</p>
          </div>
        )}
        {activeStep === 'Review' && (
          <div className="registration-review">
            <p className="registration-review__intro">Review your details before submitting. Use Back to make changes.</p>
            <dl className="registration-review__list">
              {reviewRow('Full name', form.fullName)}
              {reviewRow('Email address', user?.email || form.email)}
              {reviewRow('Phone number', form.phoneNumber)}
              {reviewRow('Date of birth', form.dateOfBirth)}
              {reviewRow('Residential address', form.residentialAddress)}
              {reviewRow('State or province', form.stateProvince)}
              {reviewRow('Post/ZIP code', form.postalCode)}
              {reviewRow('Country of residence', countries.find(({ code }) => code === form.countryCode)?.name)}
              {reviewRow('Account currency', getCurrencyForCountry(form.countryCode))}
              {!user && reviewRow('Password', form.password ? 'Password set' : 'Not set')}
            </dl>
            <label className="terms-check"><input type="checkbox" checked={termsAccepted} required onChange={(event) => setTermsAccepted(event.target.checked)} /><span>I have read and agree to the <Link to="/terms" target="_blank" rel="noreferrer">demo terms</Link> and confirm these details are accurate.</span></label>
          </div>
        )}
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="registration-actions">
          {stepIndex > 0 && <button className="auth-secondary" type="button" onClick={goBack} disabled={submitting}>Back</button>}
          <button className="auth-submit" type="submit" disabled={activeStep === 'Review' && (!firebaseConfigured || submitting)}>
            {activeStep === 'Review' ? submitting ? 'Saving securely…' : user ? 'Confirm and complete profile' : 'Confirm and create account' : 'Continue'}
            <span>{activeStep === 'Review' ? '↗' : '→'}</span>
          </button>
        </div>
      </form>
      {stepIndex === 0 && <p className="auth-switch">Already have an account? <Link to="/login">Sign in</Link></p>}
    </AuthLayout>
  )
}

function ForgotPasswordPage({ theme, onToggleTheme }) {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setMessage('')
    setSubmitting(true)
    try {
      if (!auth) throw new Error('Firebase is not configured for this application.')
      await sendPasswordResetEmail(auth, email.trim())
      setMessage('If an account exists for that email, a password reset link is on its way.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} eyebrow="ACCOUNT RECOVERY" title="A fresh start." description="Enter the email address on your account and we’ll send a reset link.">
      {!firebaseConfigured && <FirebaseSetupMessage />}
      <form className="auth-form" onSubmit={submit}>
        <label>Email address<input type="email" name="email" autoComplete="email" autoCapitalize="none" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message && <p className="auth-success" role="status">{message}</p>}
        <button className="auth-submit" type="submit" disabled={!firebaseConfigured || submitting}>{submitting ? 'Sending link…' : 'Send reset link'} <span>↗</span></button>
      </form>
      <p className="auth-switch"><Link to="/login">← Back to sign in</Link></p>
    </AuthLayout>
  )
}

function VerifyEmailPage({ theme, onToggleTheme }) {
  const { user, refreshSession } = useAuth()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)
  const [resending, setResending] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const checkVerification = async () => {
    setError('')
    setMessage('')
    setChecking(true)
    try {
      const isVerified = await refreshSession()
      if (isVerified) navigate('/dashboard', { replace: true })
      else setMessage('We haven’t seen the verification yet. Open the link in your inbox, then check again.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setChecking(false)
    }
  }

  const resendVerification = async () => {
    setError('')
    setMessage('')
    setResending(true)
    try {
      if (!user) throw new Error('Sign in to request another verification email.')
      await sendEmailVerification(user)
      setMessage('A new verification email has been sent.')
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    } finally {
      setResending(false)
    }
  }

  const logout = async () => {
    setError('')
    try {
      await logoutCustomer()
      navigate('/login', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }

  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} eyebrow="ONE QUICK CHECK" title="Check your inbox." description="Verify your email address to keep your Pioneer account secure.">
      {!firebaseConfigured && <FirebaseSetupMessage />}
      <div className="verification-card">
        <span className="verification-card__icon">✉</span>
        <strong>{user?.email || 'Your email address'}</strong>
        <p>{location.state?.verificationEmailSent === false ? 'Your account was created, but we could not send the verification email. Try sending it again below.' : 'Follow the secure link in your email, then come back here.'}</p>
      </div>
      {location.state?.accountNumber && <div className="firebase-setup-message" role="status"><strong>Your account number</strong><p>{location.state.accountNumber}</p><p>Keep this number for your records. Your account balance is stored in your account record.</p></div>}
      {location.state?.accountProvisioned === false && <p className="auth-error" role="alert">Your profile was saved, but we could not confirm your account number yet. After verifying your email, the dashboard will retry account setup. Contact support if it is still missing.</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {message && <p className="auth-success" role="status">{message}</p>}
      <div className="verification-actions">
        <button className="auth-submit" type="button" disabled={!firebaseConfigured || checking} onClick={checkVerification}>{checking ? 'Checking…' : 'I’ve verified my email'} <span>↗</span></button>
        <button className="auth-secondary" type="button" disabled={!firebaseConfigured || resending || !user} onClick={resendVerification}>{resending ? 'Sending…' : 'Resend verification email'}</button>
        {user && <button className="auth-text-button" type="button" onClick={logout}>Sign out</button>}
        {!user && <p className="auth-switch">Already verified? <Link to="/login">Sign in</Link></p>}
      </div>
    </AuthLayout>
  )
}

function ProfileRequiredPage({ theme, onToggleTheme }) {
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const signOut = async () => {
    try {
      await logoutCustomer()
      navigate('/login', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError))
    }
  }
  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} eyebrow="ACCOUNT SETUP" title="Profile needs attention." description="We couldn’t find the customer profile linked to this sign-in. No dashboard data has been loaded.">
      <div className="firebase-setup-message"><strong>Account profile unavailable</strong><p>Your Firebase sign-in is intact. Complete the missing customer profile before using this account.</p></div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <Link className="auth-recovery-link" to="/register">Complete customer profile</Link>
      <button className="auth-submit" type="button" onClick={signOut}>Sign out <span>↗</span></button>
    </AuthLayout>
  )
}

function TermsPage({ theme, onToggleTheme }) {
  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme} eyebrow="IMPORTANT INFORMATION" title="Pioneer demo terms." description="This is a prototype notice, not a final banking agreement or legal terms of service.">
      <div className="firebase-setup-message">
        <strong>No financial services are provided by this preview.</strong>
        <p>This site is a software prototype. It does not open or manage bank accounts, hold funds, provide credit, process payments, or establish a customer relationship with a financial institution.</p>
        <p>Registration stores the profile fields shown in the form in the configured Firebase project. Do not enter real financial account credentials or other sensitive banking information.</p>
        <p>Before any public launch or real customer onboarding, replace this notice with terms, privacy disclosures, retention practices, and regulatory information approved for the operating jurisdiction.</p>
      </div>
      <p className="auth-switch"><Link to="/register">← Back to registration</Link></p>
    </AuthLayout>
  )
}

export function AuthPage({ mode, theme, onToggleTheme }) {
  if (mode === 'register') return <RegisterPage theme={theme} onToggleTheme={onToggleTheme} />
  if (mode === 'admin-login') return <LoginPage adminOnly theme={theme} onToggleTheme={onToggleTheme} />
  if (mode === 'forgot') return <ForgotPasswordPage theme={theme} onToggleTheme={onToggleTheme} />
  if (mode === 'verify') return <VerifyEmailPage theme={theme} onToggleTheme={onToggleTheme} />
  if (mode === 'profile-required') return <ProfileRequiredPage theme={theme} onToggleTheme={onToggleTheme} />
  if (mode === 'terms') return <TermsPage theme={theme} onToggleTheme={onToggleTheme} />
  return <LoginPage theme={theme} onToggleTheme={onToggleTheme} />
}
