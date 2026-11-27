import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import Header from './components/Header.jsx'
import './App.css'

const ArrowUpRight = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
    <path d="M5 15 15 5M6 5h9v9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const ArrowRight = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
    <path d="M3.5 10h13m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Sparkle = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
    <path d="m12 2 1.8 7.2L21 12l-7.2 1.8L12 21l-1.8-7.2L3 12l7.2-2.8L12 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="m19 15 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z" fill="currentColor" />
  </svg>
)

const Check = () => (
  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
    <path d="m5 10 3.2 3.2L15.5 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const features = [
  {
    number: '01',
    title: 'See the whole picture',
    description: 'Know where your money goes with a clear view of your balance and spending, all in one place.',
    icon: '◉',
    className: 'feature-card--mint',
  },
  {
    number: '02',
    title: 'Move money simply',
    description: 'Make everyday payments and transfers without the runaround. Just a few taps and you’re there.',
    icon: '↗',
    className: 'feature-card--yellow',
  },
  {
    number: '03',
    title: 'Stay in control',
    description: 'Keep an eye on card activity and make the choices that feel right for you, right when you need to.',
    icon: '⌘',
    className: 'feature-card--lavender',
  },
]

const transactions = [
  { initials: 'M', name: 'Market Street', category: 'Groceries · Today', amount: '−$42.80', tone: 'transaction-icon--peach' },
  { initials: '↗', name: 'Payday deposit', category: 'Income · Yesterday', amount: '+$2,450.00', tone: 'transaction-icon--green' },
  { initials: 'C', name: 'Café Clementine', category: 'Food & drink · Yesterday', amount: '−$8.50', tone: 'transaction-icon--blue' },
]

function AccountPreview() {
  return (
    <div className="preview-wrap" aria-label="Illustrative Pioneer account dashboard">
      <div className="preview-orbit preview-orbit--one" />
      <div className="preview-orbit preview-orbit--two" />
      <div className="account-card">
        <div className="account-card__top">
          <div className="account-brand">
            <span className="brand-mark brand-mark--small"><span /><span /><span /></span>
            <span>pioneer</span>
          </div>
          <span className="more-button" aria-hidden="true">···</span>
        </div>

        <div className="account-balance">
          <span>Available balance <span className="preview-label">EXAMPLE</span></span>
          <strong>$8,240<span>.50</span></strong>
        </div>

        <div className="balance-chart" aria-hidden="true">
          <div className="balance-chart__grid" />
          <svg viewBox="0 0 400 98" preserveAspectRatio="none">
            <defs>
              <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#c8f36a" stopOpacity=".27" />
                <stop offset="100%" stopColor="#c8f36a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M0 78C22 74 28 62 49 67s25 6 43-12 30-7 44-1 27-9 40-7 22-18 40-12 26 18 42 3 28-3 43-13 30 3 43-4 34 3 56-15v92H0V78Z" fill="url(#chartFill)" />
            <path d="M0 78C22 74 28 62 49 67s25 6 43-12 30-7 44-1 27-9 40-7 22-18 40-12 26 18 42 3 28-3 43-13 30 3 43-4 34 3 56-15" fill="none" stroke="#c8f36a" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            <circle cx="400" cy="6" r="4" fill="#c8f36a" />
          </svg>
          <div className="chart-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>TODAY</span></div>
        </div>

        <div className="account-actions" aria-hidden="true">
          <div><span>↗</span> Send</div>
          <div><span>＋</span> Add money</div>
          <div><span>•••</span> More</div>
        </div>
      </div>

      <div className="transactions-card">
        <div className="transactions-card__heading">
          <div><span className="transactions-eyebrow">YOUR MONEY, IN MOTION</span><h3>Recent activity</h3></div>
          <span className="activity-dot" aria-label="Activity indicator" />
        </div>
        <div className="transaction-list">
          {transactions.map((transaction) => (
            <div className="transaction" key={transaction.name}>
              <span className={`transaction-icon ${transaction.tone}`}>{transaction.initials}</span>
              <span className="transaction-detail"><strong>{transaction.name}</strong><small>{transaction.category}</small></span>
              <strong className={transaction.amount.startsWith('+') ? 'amount-positive' : 'transaction-amount'}>{transaction.amount}</strong>
            </div>
          ))}
        </div>
      </div>

      <div className="preview-note"><span className="preview-note__icon"><Sparkle /></span><span>A little more clarity.<br /><strong>A lot more peace of mind.</strong></span></div>
    </div>
  )
}

function LandingPage({ theme, onToggleTheme }) {
  useEffect(() => {
    const elements = document.querySelectorAll('.reveal')
    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('is-visible'))
      return
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    }, { threshold: 0.12 })

    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [])

  return (
    <>
      <Header theme={theme} onToggleTheme={onToggleTheme} />
      <main>
        <section className="hero" id="home">
          <div className="hero__copy">
            <div className="eyebrow"><span className="eyebrow__dot" /> A fresh perspective on your money</div>
            <h1>Make room for <span>what matters.</span></h1>
            <p className="hero__description">Banking that feels a little more human. Get a clearer view of your money, simple ways to move it, and more confidence in every day.</p>
            <div className="hero__actions">
              <Link className="button button--dark" to="/register">Get started <ArrowUpRight /></Link>
              <a className="text-link" href="#features">Get to know Pioneer <ArrowRight /></a>
            </div>
            <div className="hero__footnote"><span className="footnote-avatars" aria-hidden="true"><i>✳</i><i>↗</i><i>p</i></span><span>A simpler relationship with money starts here.</span></div>
          </div>
          <div className="hero__visual">
            <AccountPreview />
            <span className="visual-caption">A clearer view, at a glance.</span>
          </div>
          <div className="hero__side-label" aria-hidden="true">BANKING, IN YOUR CORNER — EST. FOR EVERY DAY</div>
        </section>

        <section className="ticker" aria-label="Pioneer banking values">
          <div className="ticker__inner">
            <span>Money, made more meaningful</span><Sparkle />
            <span>Built around real life</span><Sparkle />
            <span>Clear by design</span><Sparkle />
            <span>Money, made more meaningful</span><Sparkle />
          </div>
        </section>

        <section className="features section-shell reveal" id="features">
          <div className="section-heading">
            <div>
              <span className="section-kicker">BANKING THAT GETS IT</span>
              <h2>Less money stress.<br /><span>More life stuff.</span></h2>
            </div>
            <p>Good banking should make your day easier, not give you another thing to figure out. That’s why we’re keeping the important stuff refreshingly simple.</p>
          </div>
          <div className="feature-grid">
            {features.map((feature) => (
              <article className={`feature-card reveal ${feature.className}`} key={feature.number}>
                <div className="feature-card__top"><span>{feature.number} / 03</span><span className="feature-symbol" aria-hidden="true">{feature.icon}</span></div>
                <div><h3>{feature.title}</h3><p>{feature.description}</p></div>
                <a href="#get-started" aria-label={`Learn more: ${feature.title}`}><ArrowUpRight /></a>
              </article>
            ))}
          </div>
        </section>

        <section className="manifesto reveal" id="about">
          <div className="manifesto__decoration" aria-hidden="true"><span>p</span></div>
          <div className="manifesto__content">
            <span className="section-kicker section-kicker--light">A DIFFERENT KIND OF BANKING</span>
            <h2>Your money has a job.<br />So do we.</h2>
            <p>We believe banking should be clear, considered, and built to help you feel good about where you’re headed. No complicated stuff for the sake of it. Just the tools to help you make your next move.</p>
            <Link className="button button--lime" to="/register">Find your footing <ArrowUpRight /></Link>
          </div>
          <div className="manifesto__points">
            <div><span>01</span><span><strong>Clarity over clutter</strong><small>The important things, easy to find.</small></span><Check /></div>
            <div><span>02</span><span><strong>People over process</strong><small>Designed for real life, not spreadsheets.</small></span><Check /></div>
            <div><span>03</span><span><strong>Progress at your pace</strong><small>Your goals, your way of getting there.</small></span><Check /></div>
          </div>
        </section>

        <section className="get-started section-shell reveal" id="get-started">
          <div className="get-started__sparkle"><Sparkle /></div>
          <span className="section-kicker">YOUR NEXT CHAPTER</span>
          <h2>Ready for a better<br /><span>banking day?</span></h2>
          <p>Take a look around. A more thoughtful way to bank is on its way.</p>
          <Link className="button button--dark" to="/register">Open an account <ArrowUpRight /></Link>
          <span className="get-started__fineprint">Pioneer is a concept landing page. Account services are not currently available.</span>
        </section>
      </main>
      <footer className="footer">
        <a href="#home" className="footer-brand" aria-label="Pioneer Bank home">
          <span className="brand-mark"><span /><span /><span /></span><span>pioneer</span>
        </a>
        <span className="footer__message">A brighter relationship with money.</span>
        <div className="footer__links"><a href="#features">Features</a><a href="#about">Our approach</a><a href="#get-started">Get started</a></div>
        <span className="footer__copyright">© {new Date().getFullYear()} Pioneer. Made for the everyday.</span>
      </footer>
    </>
  )
}

export default LandingPage
