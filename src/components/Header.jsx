import { useState } from 'react'
import { Link } from 'react-router-dom'

function Header({ theme, onToggleTheme }) {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="site-header">
      <Link to="/" className="brand" aria-label="Pioneer home" onClick={closeMenu}>
        <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
        <span>pioneer</span>
      </Link>
      <button
        className={`menu-toggle${menuOpen ? ' is-open' : ''}`}
        type="button"
        aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={menuOpen}
        aria-controls="primary-navigation"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        <span /><span />
      </button>
      <nav className={`primary-nav${menuOpen ? ' primary-nav--open' : ''}`} id="primary-navigation" aria-label="Main navigation">
        <a href="#features" onClick={closeMenu}>Features</a>
        <a href="#about" onClick={closeMenu}>Our approach</a>
        <a href="#get-started" onClick={closeMenu}>Why Pioneer</a>
        <Link to="/login" onClick={closeMenu}>Log in</Link>
      </nav>
      <button
        className="theme-toggle"
        type="button"
        aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        aria-pressed={theme === 'dark'}
        onClick={onToggleTheme}
      >
        {theme === 'light' ? (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <path d="M16.4 12.5A7.2 7.2 0 0 1 7.5 3.6a7.3 7.3 0 1 0 8.9 8.9Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="m14.7 2 .5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5-1.5-.5 1.5-.5.5-1.5Z" fill="currentColor" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
            <circle cx="10" cy="10" r="3.3" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 1.8v1.5m0 13.4v1.5M18.2 10h-1.5M3.3 10H1.8m14-5.8-1.1 1.1M5.3 14.7l-1.1 1.1m11.6 0-1.1-1.1M5.3 5.3 4.2 4.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
      </button>
      <Link className="header-cta" to="/register">Open account <span aria-hidden="true">↗</span></Link>
    </header>
  )
}

export default Header
