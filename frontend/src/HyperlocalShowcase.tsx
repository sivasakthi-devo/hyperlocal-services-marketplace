import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from './services/api'
import './HyperlocalMockup.css'

interface Category {
  id: number
  name: string
  description?: string
}

interface ServiceRequestItem {
  id: number
  customerName?: string
  categoryName?: string
  issueDescription?: string
  status?: string
}

interface HyperlocalShowcaseProps {
  onLogout?: () => void
  userName?: string
  userEmail?: string
  userRole?: string
}

export const HyperlocalShowcase: React.FC<HyperlocalShowcaseProps> = ({
  onLogout,
  userName: propName,
  userEmail: propEmail,
  userRole: propRole,
}) => {
  const navigate = useNavigate()

  // User state
  const userName = propName || localStorage.getItem('userName') || 'Lorem Name'
  const userEmail = propEmail || localStorage.getItem('userEmail') || 'user@hyperlocal.com'
  const userRole = propRole || localStorage.getItem('userRole') || 'CUSTOMER'
  const isLoggedIn = !!localStorage.getItem('token')

  // Layout view mode: 'all' (3 phones side-by-side like image), or single phone 1, 2, 3
  const [activeScreenTab, setActiveScreenTab] = useState<'all' | '1' | '2' | '3'>('all')

  // Interactive Month Chart State (Screen 2)
  const monthData: Record<string, { value: string; yPin: number; points: string }> = {
    Apr: { value: '$2,180', yPin: 65, points: '0,85 45,78 90,65 140,45 190,75 240,65 290,40' },
    Jun: { value: '$3,306', yPin: 35, points: '0,80 40,75 80,50 130,68 180,35 220,70 270,30' },
    Aug: { value: '$4,120', yPin: 28, points: '0,90 40,60 90,40 140,55 180,28 230,50 280,20' },
    Oct: { value: '$2,950', yPin: 48, points: '0,75 45,65 95,70 145,48 185,60 235,40 285,35' },
    Feb: { value: '$3,840', yPin: 30, points: '0,85 50,60 100,45 150,65 195,30 240,55 290,25' },
  }
  const [selectedMonth, setSelectedMonth] = useState<string>('Jun')

  // Interactive Year Bar Chart State (Screen 3)
  const yearBarData: Record<string, number[]> = {
    '2017': [35, 60, 45, 75, 50, 65, 80, 55, 70, 90],
    '2018': [50, 40, 70, 55, 85, 60, 75, 90, 65, 80],
    '2019': [65, 80, 50, 90, 70, 85, 100, 60, 95, 75],
    '2020': [40, 70, 85, 60, 95, 75, 90, 100, 80, 85],
  }
  const [selectedYear, setSelectedYear] = useState<string>('2019')

  // Live Backend Data
  const [categories, setCategories] = useState<Category[]>([])
  const [requests, setRequests] = useState<ServiceRequestItem[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('All')

  // Modal State for New Request
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalCatId, setModalCatId] = useState('')
  const [modalDesc, setModalDesc] = useState('')
  const [modalLocation, setModalLocation] = useState('')
  const [submitNotice, setSubmitNotice] = useState<string>('')

  // Load initial backend categories
  useEffect(() => {
    api.get('/categories')
      .then((res) => {
        const json = res.data
        if (json?.data && Array.isArray(json.data)) {
          setCategories(json.data)
        }
      })
      .catch(() => {
        // Fallback default categories
        setCategories([
          { id: 1, name: 'Plumbing', description: 'Pipe repair & installation' },
          { id: 2, name: 'Electrical', description: 'Wiring, fixtures & diagnostics' },
          { id: 3, name: 'Cleaning', description: 'Deep home and kitchen cleaning' },
          { id: 4, name: 'Appliance Repair', description: 'AC, fridge and washing machine repair' },
        ])
      })

    // Load recent requests if logged in
    const token = localStorage.getItem('token')
    if (token) {
      api.get('/service-requests')
        .then((res) => {
          if (Array.isArray(res.data)) setRequests(res.data)
        })
        .catch(() => {})
    }
  }, [])

  // Create Service Request Handler
  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!modalCatId || !modalDesc || !modalLocation) {
      setSubmitNotice('Please fill all fields.')
      return
    }

    const token = localStorage.getItem('token')
    const userId = localStorage.getItem('userId')

    if (!token || !userId) {
      setSubmitNotice('Redirecting to login...')
      setTimeout(() => navigate('/login'), 1200)
      return
    }

    try {
      await api.post(`/service-requests/customer/${userId}/category/${modalCatId}`, {
        issueDescription: modalDesc.trim(),
        location: modalLocation.trim(),
      })

      setSubmitNotice('✓ Service request submitted successfully!')
      setModalDesc('')
      setModalLocation('')
      setTimeout(() => {
        setIsModalOpen(false)
        setSubmitNotice('')
      }, 1500)
    } catch {
      setSubmitNotice('Failed to submit request. Please try again.')
    }
  }

  // Handle Logout
  const handleUserLogout = () => {
    if (onLogout) {
      onLogout()
    } else {
      for (const key of ['token', 'userId', 'userName', 'userEmail', 'userRole']) {
        localStorage.removeItem(key)
      }
      navigate('/login')
    }
  }

  return (
    <div className="mockup-root">
      {/* Top Header Navigation */}
      <header className="mockup-top-nav">
        <div className="mockup-brand">
          <div className="mockup-brand-logo">⚡</div>
          <div className="mockup-brand-text">
            <h1>Hyperlocal Services</h1>
            <p>NEON CYAN UI SHOWCASE</p>
          </div>
        </div>

        {/* View Switcher Tabs */}
        <div className="mockup-view-tabs">
          <button
            className={`mockup-tab-btn ${activeScreenTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveScreenTab('all')}
          >
            📱 3-Screen Mockup View
          </button>
          <button
            className={`mockup-tab-btn ${activeScreenTab === '1' ? 'active' : ''}`}
            onClick={() => setActiveScreenTab('1')}
          >
            1️⃣ Services Hub
          </button>
          <button
            className={`mockup-tab-btn ${activeScreenTab === '2' ? 'active' : ''}`}
            onClick={() => setActiveScreenTab('2')}
          >
            2️⃣ Activity & Chart
          </button>
          <button
            className={`mockup-tab-btn ${activeScreenTab === '3' ? 'active' : ''}`}
            onClick={() => setActiveScreenTab('3')}
          >
            3️⃣ Digital Card
          </button>
        </div>

        {/* Action Controls */}
        <div className="mockup-nav-actions">
          <button
            className="mockup-action-btn"
            onClick={() => setIsModalOpen(true)}
          >
            <span>+</span> Book Service
          </button>

          {isLoggedIn ? (
            <>
              <button
                className="mockup-action-btn"
                onClick={() => navigate('/dashboard')}
                title="Open Standard Dashboard"
              >
                Dashboard ({userRole})
              </button>
              <button
                className="mockup-logout-btn"
                onClick={handleUserLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="mockup-tab-btn">
                Sign In
              </Link>
              <Link to="/signup" className="mockup-action-btn">
                Register
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Main Phones Container matching the image */}
      <main className="mockup-phones-container">
        {/* =========================================================
            SCREEN 1: SERVICES & FEATURED HERO HUB
            ========================================================= */}
        {(activeScreenTab === 'all' || activeScreenTab === '1') && (
          <div className="phone-frame">
            {/* Header: Avatar, Name, Hamburger */}
            <div className="phone-header">
              <div className="phone-user-info">
                <div className="phone-avatar-wrapper">
                  <svg className="phone-avatar-icon" viewBox="0 0 24 24">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                </div>
                <div className="phone-user-text">
                  <h3 className="phone-user-name">{userName}</h3>
                  <p className="phone-user-role">Lorem Name</p>
                </div>
              </div>
              <button
                className="phone-menu-btn"
                onClick={() => setIsModalOpen(true)}
                title="Open Menu"
              >
                <div className="phone-menu-bar" />
                <div className="phone-menu-bar short" />
                <div className="phone-menu-bar" />
              </button>
            </div>

            {/* Intro text */}
            <p className="phone-intro-text">
              Lorem ipsum dolor sit amet, consectetuer adipiscing elit, sed
            </p>

            {/* Cyan Featured Card */}
            <div
              className="cyan-feature-card"
              onClick={() => setIsModalOpen(true)}
            >
              <div className="cyan-card-top">
                <span className="cyan-card-tag">LOREM IPSUM DOLOR</span>
                <h4 className="cyan-card-title">Lorem Ipsum</h4>
              </div>
              <div className="cyan-card-bottom">
                <div className="cyan-card-metric">
                  <span className="cyan-card-metric-val">0,5%</span>
                  <span className="cyan-card-metric-lbl">Lorem</span>
                </div>
                <button className="cyan-card-pill-btn">
                  Ipsum &gt;
                </button>
              </div>
            </div>

            {/* 2x2 Feature Grid */}
            <div className="phone-grid-2x2">
              <div
                className={`grid-card-item ${selectedCategory === 'Plumbing' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('Plumbing')}
              >
                <div className="grid-card-icon-pill">💲</div>
                <h5 className="grid-card-title">Lorem Ipsum</h5>
                <p className="grid-card-sub">Dolor sit amet</p>
                <span className="grid-card-tag">Sit amet</span>
              </div>

              <div
                className={`grid-card-item ${selectedCategory === 'Electrical' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('Electrical')}
              >
                <div className="grid-card-icon-pill">🛒</div>
                <h5 className="grid-card-title">Lorem Ipsum</h5>
                <p className="grid-card-sub">Dolor sit amet</p>
                <span className="grid-card-tag">Sit amet</span>
              </div>

              <div
                className={`grid-card-item ${selectedCategory === 'Cleaning' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('Cleaning')}
              >
                <div className="grid-card-icon-pill">💳</div>
                <h5 className="grid-card-title">Lorem Ipsum</h5>
                <p className="grid-card-sub">Dolor sit amet</p>
                <span className="grid-card-tag">Sit amet</span>
              </div>

              <div
                className={`grid-card-item ${selectedCategory === 'Appliance' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('Appliance')}
              >
                <div className="grid-card-icon-pill">🎁</div>
                <h5 className="grid-card-title">Lorem Ipsum</h5>
                <p className="grid-card-sub">Dolor sit amet</p>
                <span className="grid-card-tag">Sit amet</span>
              </div>
            </div>

            {/* Floating Bottom Dock */}
            <nav className="phone-bottom-dock">
              <button
                className="dock-action-btn"
                onClick={() => setIsModalOpen(true)}
                title="Add Service Request"
              >
                +
              </button>
              <button
                className="dock-home-fab"
                onClick={() => setActiveScreenTab('1')}
                title="Home"
              >
                🏠
              </button>
              <button
                className="dock-action-btn"
                onClick={() => navigate('/dashboard')}
                title="Settings / Marketplace"
              >
                ⚙
              </button>
            </nav>
          </div>
        )}

        {/* =========================================================
            SCREEN 2: ANALYTICS & NEON CURVE CHART
            ========================================================= */}
        {(activeScreenTab === 'all' || activeScreenTab === '2') && (
          <div className="phone-frame">
            {/* Header: Avatar, Name, Hamburger */}
            <div className="phone-header">
              <div className="phone-user-info">
                <div className="phone-avatar-wrapper">
                  <svg className="phone-avatar-icon" viewBox="0 0 24 24">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                </div>
                <div className="phone-user-text">
                  <h3 className="phone-user-name">{userName}</h3>
                  <p className="phone-user-role">Lorem Name</p>
                </div>
              </div>
              <button
                className="phone-menu-btn"
                onClick={() => setIsModalOpen(true)}
              >
                <div className="phone-menu-bar" />
                <div className="phone-menu-bar short" />
                <div className="phone-menu-bar" />
              </button>
            </div>

            {/* Big Headline Balance */}
            <div className="phone-balance-hero">
              <h2 className="phone-balance-amount">$267,345</h2>
              <div className="phone-stat-pills">
                <div className="phone-stat-pill-item">
                  <div className="phone-stat-arrow-circle up">↑</div>
                  <div>
                    <div className="phone-stat-text-val">$34,345</div>
                    <div className="phone-stat-text-lbl">Lorem ipsum</div>
                  </div>
                </div>
                <div className="phone-stat-pill-item">
                  <div className="phone-stat-arrow-circle down">↓</div>
                  <div>
                    <div className="phone-stat-text-val">$17,345</div>
                    <div className="phone-stat-text-lbl">Lorem ipsum</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Neon Area Curve Chart Card */}
            <div className="neon-chart-card">
              <div className="chart-header-row">
                <div className="chart-pin-badge">
                  {monthData[selectedMonth]?.value || '$3,306'}
                </div>
              </div>

              {/* Glowing SVG Curve */}
              <div className="neon-svg-container">
                <svg
                  viewBox="0 0 300 110"
                  width="100%"
                  height="100%"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="neonGlowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00f0d2" stopOpacity="0.45" />
                      <stop offset="85%" stopColor="#00f0d2" stopOpacity="0.05" />
                      <stop offset="100%" stopColor="#00f0d2" stopOpacity="0" />
                    </linearGradient>
                    <filter id="neonBlur" x="-20%" y="-20%" width="140%" height="140%">
                      <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#00f0d2" floodOpacity="0.7" />
                    </filter>
                  </defs>

                  {/* Gradient Area Fill */}
                  <polygon
                    points={`0,110 ${monthData[selectedMonth]?.points || '0,80 40,75 80,50 130,68 180,35 220,70 270,30'} 300,110`}
                    fill="url(#neonGlowGrad)"
                  />

                  {/* Neon Curve Line */}
                  <polyline
                    points={monthData[selectedMonth]?.points || '0,80 40,75 80,50 130,68 180,35 220,70 270,30'}
                    fill="none"
                    stroke="#00f0d2"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    filter="url(#neonBlur)"
                  />

                  {/* Active Pin Circle */}
                  <circle
                    cx="180"
                    cy={monthData[selectedMonth]?.yPin || 35}
                    r="5.5"
                    fill="#00f0d2"
                    stroke="#141b27"
                    strokeWidth="2"
                    filter="url(#neonBlur)"
                  />
                </svg>
              </div>

              {/* Month Selector Row */}
              <div className="chart-month-row">
                {Object.keys(monthData).map((m) => (
                  <button
                    key={m}
                    className={`chart-month-btn ${selectedMonth === m ? 'active' : ''}`}
                    onClick={() => setSelectedMonth(m)}
                  >
                    <span>{m}</span>
                    {selectedMonth === m && <div className="chart-month-dot" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Recent Activity List */}
            <div className="phone-activity-list">
              {requests.length > 0 ? (
                requests.slice(0, 3).map((req) => (
                  <div key={req.id} className="activity-item-card">
                    <div className="activity-left-col">
                      <div className="activity-icon-badge">🛒</div>
                      <div className="activity-details-text">
                        <h5 className="activity-name">{req.categoryName || 'Service Request'}</h5>
                        <p className="activity-sub">{req.status || 'Pending'}</p>
                      </div>
                    </div>
                    <div className="activity-right-col">
                      <div className="activity-price negative">#{req.id}</div>
                      <div className="activity-date">Recent</div>
                    </div>
                  </div>
                ))
              ) : (
                <>
                  <div className="activity-item-card">
                    <div className="activity-left-col">
                      <div className="activity-icon-badge">🛒</div>
                      <div className="activity-details-text">
                        <h5 className="activity-name">Lorem ipsum</h5>
                        <p className="activity-sub">Dolor</p>
                      </div>
                    </div>
                    <div className="activity-right-col">
                      <div className="activity-price negative">-$15.45</div>
                      <div className="activity-date">4 Aug 9:15 am</div>
                    </div>
                  </div>

                  <div className="activity-item-card">
                    <div className="activity-left-col">
                      <div className="activity-icon-badge">🛒</div>
                      <div className="activity-details-text">
                        <h5 className="activity-name">Lorem ipsum</h5>
                        <p className="activity-sub">Dolor</p>
                      </div>
                    </div>
                    <div className="activity-right-col">
                      <div className="activity-price positive">+$20.45</div>
                      <div className="activity-date">4 Aug 9:15 am</div>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Floating Bottom Dock */}
            <nav className="phone-bottom-dock">
              <button
                className="dock-action-btn"
                onClick={() => setIsModalOpen(true)}
              >
                +
              </button>
              <button
                className="dock-home-fab"
                onClick={() => setActiveScreenTab('2')}
              >
                🏠
              </button>
              <button
                className="dock-action-btn"
                onClick={() => navigate('/dashboard')}
              >
                ⚙
              </button>
            </nav>
          </div>
        )}

        {/* =========================================================
            SCREEN 3: TURQUOISE CARD & BAR CHART
            ========================================================= */}
        {(activeScreenTab === 'all' || activeScreenTab === '3') && (
          <div className="phone-frame">
            {/* Header: Avatar, Name, Hamburger */}
            <div className="phone-header">
              <div className="phone-user-info">
                <div className="phone-avatar-wrapper">
                  <svg className="phone-avatar-icon" viewBox="0 0 24 24">
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                </div>
                <div className="phone-user-text">
                  <h3 className="phone-user-name">{userName}</h3>
                  <p className="phone-user-role">Lorem Name</p>
                </div>
              </div>
              <button
                className="phone-menu-btn"
                onClick={() => setIsModalOpen(true)}
              >
                <div className="phone-menu-bar" />
                <div className="phone-menu-bar short" />
                <div className="phone-menu-bar" />
              </button>
            </div>

            {/* Turquoise Digital Card */}
            <div className="cyan-digital-card">
              <div className="card-top-row">
                <span className="card-bank-name">Lorem ipsum</span>
                <span className="card-type-badge">CARD</span>
              </div>

              <div className="card-number-row">
                0000 0000 0000 0000
              </div>

              <div className="card-bottom-row">
                <div>
                  <div className="card-holder-name">Dolor Name</div>
                  <div className="card-holder-sub">{userEmail}</div>
                </div>
                <div className="text-end">
                  <div className="card-expiry-val">05 / 20</div>
                  <div className="card-expiry-lbl">amet</div>
                </div>
              </div>
            </div>

            {/* Quick Action / Add Card */}
            <button
              className="quick-action-card-btn"
              onClick={() => setIsModalOpen(true)}
            >
              <div className="quick-action-icon-box">+</div>
              <div>
                <h5 className="quick-action-title">Lorem Ipsum dolor sit</h5>
                <p className="quick-action-sub">Dolor sit</p>
              </div>
            </button>

            {/* Dual Bar Frequency Chart */}
            <div className="bar-frequency-card">
              <div className="bar-chart-visual">
                {(yearBarData[selectedYear] || yearBarData['2019']).map((val, idx) => (
                  <div key={idx} className="bar-pair-group">
                    <div
                      className="bar-single-col"
                      style={{ height: `${val}%` }}
                    />
                    <div
                      className="bar-single-col secondary"
                      style={{ height: `${Math.max(15, val * 0.65)}%` }}
                    />
                  </div>
                ))}
              </div>

              {/* Year Selectors */}
              <div className="year-selector-row">
                {Object.keys(yearBarData).map((yr) => (
                  <button
                    key={yr}
                    className={`year-tab-btn ${selectedYear === yr ? 'active' : ''}`}
                    onClick={() => setSelectedYear(yr)}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>

            {/* Floating Bottom Dock */}
            <nav className="phone-bottom-dock">
              <button
                className="dock-action-btn"
                onClick={() => setIsModalOpen(true)}
              >
                +
              </button>
              <button
                className="dock-home-fab"
                onClick={() => setActiveScreenTab('3')}
              >
                🏠
              </button>
              <button
                className="dock-action-btn"
                onClick={() => navigate('/dashboard')}
              >
                ⚙
              </button>
            </nav>
          </div>
        )}
      </main>

      {/* Book Service Modal */}
      {isModalOpen && (
        <div
          className="mockup-modal-backdrop"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="mockup-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mockup-modal-header">
              <h3 className="mockup-modal-title">Book a Local Service</h3>
              <button
                className="mockup-modal-close"
                onClick={() => setIsModalOpen(false)}
              >
                ✕
              </button>
            </div>

            {submitNotice && (
              <div
                style={{
                  background: submitNotice.startsWith('✓')
                    ? 'rgba(0, 240, 210, 0.15)'
                    : 'rgba(239, 68, 68, 0.15)',
                  color: submitNotice.startsWith('✓') ? '#00f0d2' : '#ef4444',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  marginBottom: '16px',
                  fontSize: '13px',
                  fontWeight: 600,
                }}
              >
                {submitNotice}
              </div>
            )}

            <form onSubmit={handleCreateRequest}>
              <div className="mockup-form-group">
                <label className="mockup-form-label">Service Category</label>
                <select
                  className="mockup-select"
                  value={modalCatId}
                  onChange={(e) => setModalCatId(e.target.value)}
                  required
                >
                  <option value="">-- Choose Category --</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.description ? `(${c.description})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mockup-form-group">
                <label className="mockup-form-label">Service Location / Address</label>
                <input
                  type="text"
                  className="mockup-input"
                  placeholder="e.g. 42 Metro Avenue, Sector 5"
                  value={modalLocation}
                  onChange={(e) => setModalLocation(e.target.value)}
                  required
                />
              </div>

              <div className="mockup-form-group">
                <label className="mockup-form-label">Issue Details</label>
                <textarea
                  className="mockup-textarea"
                  rows={3}
                  placeholder="Describe what needs repair or servicing..."
                  value={modalDesc}
                  onChange={(e) => setModalDesc(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="mockup-btn-primary">
                Confirm & Request Provider
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default HyperlocalShowcase
