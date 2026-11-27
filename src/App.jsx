import { useLayoutEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Dashboard from './Dashboard.jsx'
import LandingPage from './LandingPage.jsx'
import { AuthProvider, useAuth } from './auth/AuthContext.jsx'
import { AuthPage } from './auth/AuthPage.jsx'

function getSavedTheme() {
  try {
    const savedTheme = window.localStorage.getItem('pioneer-theme')
    if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function AppRoutes() {
  const [theme, setTheme] = useState(getSavedTheme)
  const toggleTheme = () => setTheme((currentTheme) => currentTheme === 'light' ? 'dark' : 'light')

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem('pioneer-theme', theme)
    } catch {
      // The selected theme still applies when storage is unavailable.
    }
  }, [theme])

  return (
    <Routes>
      <Route path="/" element={<LandingPage theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/login" element={<AuthPage mode="login" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/admin/login" element={<AuthPage mode="admin-login" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/register" element={<AuthPage mode="register" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/forgot-password" element={<AuthPage mode="forgot" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/verify-email" element={<AuthPage mode="verify" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/profile-setup-required" element={<AuthPage mode="profile-required" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/terms" element={<AuthPage mode="terms" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/dashboard" element={<ProtectedRoute mode="customer" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="/admin" element={<ProtectedRoute mode="admin" theme={theme} onToggleTheme={toggleTheme} />} />
      <Route path="*" element={<LandingPage theme={theme} onToggleTheme={toggleTheme} />} />
    </Routes>
  )
}

function ProtectedRoute({ mode, theme, onToggleTheme }) {
  const { user, profile, isAdmin, loading, profileError, configured } = useAuth()
  const location = useLocation()

  if (!configured) return <Navigate to={mode === 'admin' ? '/admin/login' : '/login'} replace />
  if (loading) return <div className="auth-loading" role="status">Checking your secure session…</div>
  if (!user) return <Navigate to={mode === 'admin' ? '/admin/login' : '/login'} replace state={{ from: location }} />
  if (!user.emailVerified) return <Navigate to="/verify-email" replace />
  if (mode === 'admin') {
    if (!isAdmin) return <Navigate to="/admin/login" replace state={{ adminRequired: true }} />
    return <Dashboard mode="admin" user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} />
  }
  if (profileError) return <AuthPage mode="profile-required" theme={theme} onToggleTheme={onToggleTheme} />
  if (!profile) return <Navigate to="/profile-setup-required" replace />
  if (profile.role !== 'customer') return <Navigate to="/login" replace />
  if (isAdmin) return <Navigate to="/admin" replace />
  return <Dashboard mode="user" user={user} profile={profile} theme={theme} onToggleTheme={onToggleTheme} />
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
