import { useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import './HyperlocalMockup.css'
import HyperlocalShowcase from './HyperlocalShowcase'
import MarketplaceDashboard from './MarketplaceDashboard'
import { login, signup } from './services/authService'

function Home() {
  return <HyperlocalShowcase />
}

function Login() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleLogin = async (overrideEmail?: string, overridePass?: string) => {
    setError('')
    const targetEmail = overrideEmail || email
    const targetPassword = overridePass || password

    if (!targetEmail || !targetPassword) {
      setError('Please enter your email and password.')
      return
    }

    try {
      setLoading(true)

      const response = await login({
        email: targetEmail,
        password: targetPassword,
      })

      if (response.success) {
        const userId = response.data.userId ?? response.data.id
        localStorage.setItem('token', response.data.token)
        localStorage.setItem('userId', String(userId))
        localStorage.setItem('userName', response.data.name)
        localStorage.setItem('userEmail', response.data.email)
        localStorage.setItem('userRole', response.data.role)

        navigate('/dashboard')
      } else {
        setError(response.message || 'Login failed.')
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        setError(String(err.response.data.message))
      } else {
        setError('Invalid email or password.')
      }
    } finally {
      setLoading(false)
    }
  }

  const onLoginSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    void handleLogin()
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3" style={{ background: 'radial-gradient(circle at 50% 20%, #161e2e 0%, #0d121c 65%, #080c14 100%)' }}>
      <div style={{ maxWidth: '440px', width: '100%' }}>
        <div
          style={{
            background: '#141b27',
            border: '1px solid rgba(0, 240, 210, 0.25)',
            borderRadius: '26px',
            padding: '34px 28px',
            boxShadow: '0 25px 60px rgba(0,0,0,0.8), 0 0 35px rgba(0,240,210,0.1)',
          }}
        >
          {/* Brand header */}
          <div className="text-center mb-4">
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #00f0d2 0%, #00b894 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0c121d',
                fontSize: '24px',
                fontWeight: 800,
                boxShadow: '0 0 20px rgba(0, 240, 210, 0.4)',
                marginBottom: '12px',
              }}
            >
              ⚡
            </div>
            <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
              Welcome Back
            </h2>
            <p style={{ fontSize: '13px', color: '#8392aa', marginTop: '6px' }}>
              Sign in to your Hyperlocal account
            </p>
          </div>

          {error && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#ef4444',
                padding: '10px 14px',
                borderRadius: '12px',
                fontSize: '13px',
                marginBottom: '18px',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={onLoginSubmit}>
          <div className="mb-3">
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#8392aa', display: 'block', marginBottom: '6px' }}>
              Email Address
            </label>
            <input
              type="email"
              className="form-control"
              placeholder="e.g. you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{
                background: '#1a2232',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                color: '#ffffff',
                padding: '11px 14px',
                fontSize: '14px',
              }}
            />
          </div>

          <div className="mb-4">
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#8392aa', display: 'block', marginBottom: '6px' }}>
              Password
            </label>
            <input
              type="password"
              className="form-control"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              style={{
                background: '#1a2232',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '12px',
                color: '#ffffff',
                padding: '11px 14px',
                fontSize: '14px',
              }}
            />
          </div>

          <button
            type="submit"
            className="w-100 mb-3"
            disabled={loading}
            style={{
              background: '#00f0d2',
              color: '#0c121d',
              border: 'none',
              borderRadius: '14px',
              padding: '12px',
              fontSize: '14px',
              fontWeight: 700,
              boxShadow: '0 4px 18px rgba(0, 240, 210, 0.4)',
              cursor: 'pointer',
              transition: 'all 0.2s',
            }}
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
          </form>

          <div className="d-flex justify-content-between align-items-center mt-3 pt-3" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <Link to="/" style={{ color: '#8392aa', fontSize: '12.5px' }}>
              ← Back to App
            </Link>
            <Link to="/signup" style={{ color: '#00f0d2', fontSize: '12.5px', fontWeight: 600 }}>
              Create Account →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function Signup() {
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<'CUSTOMER' | 'PROVIDER'>('CUSTOMER')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleSignup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!name || !email || !password) {
      setError('Please fill all fields.')
      return
    }

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    try {
      setLoading(true)

      const response = await signup({ name, email, password, role })

      if (!response.success) {
        throw new Error(response.message || 'Registration failed.')
      }

      setSuccess('Account created successfully! Redirecting to login...')
      setTimeout(() => navigate('/login'), 1500)
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.data?.message) {
        setError(String(err.response.data.message))
      } else if (err instanceof Error) {
        setError(err.message)
      } else {
        setError('Unable to create account.')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3" style={{ background: 'radial-gradient(circle at 50% 20%, #161e2e 0%, #0d121c 65%, #080c14 100%)' }}>
      <div style={{ maxWidth: '460px', width: '100%' }}>
        <div
          style={{
            background: '#141b27',
            border: '1px solid rgba(0, 240, 210, 0.25)',
            borderRadius: '26px',
            padding: '34px 28px',
            boxShadow: '0 25px 60px rgba(0,0,0,0.8), 0 0 35px rgba(0,240,210,0.1)',
          }}
        >
          <div className="text-center mb-4">
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '14px',
                background: 'linear-gradient(135deg, #00f0d2 0%, #00b894 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0c121d',
                fontSize: '24px',
                fontWeight: 800,
                boxShadow: '0 0 20px rgba(0, 240, 210, 0.4)',
                marginBottom: '12px',
              }}
            >
              ⚡
            </div>
            <h2 style={{ fontSize: '24px', fontWeight: 800, color: '#ffffff', margin: 0 }}>
              Create Account
            </h2>
            <p style={{ fontSize: '13px', color: '#8392aa', marginTop: '6px' }}>
              Join the hyperlocal services network
            </p>
          </div>

          {error && (
            <div style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', padding: '10px 14px', borderRadius: '12px', fontSize: '13px', marginBottom: '16px' }}>
              {error}
            </div>
          )}

          {success && (
            <div style={{ background: 'rgba(0, 240, 210, 0.15)', color: '#00f0d2', padding: '10px 14px', borderRadius: '12px', fontSize: '13px', marginBottom: '16px' }}>
              {success}
            </div>
          )}

          <form onSubmit={handleSignup}>
          <div className="mb-3">
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#8392aa', display: 'block', marginBottom: '6px' }}>
              Full Name
            </label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Alex Morgan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{ background: '#1a2232', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', color: '#ffffff', padding: '11px 14px', fontSize: '14px' }}
            />
          </div>

          <div className="mb-3">
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#8392aa', display: 'block', marginBottom: '6px' }}>
              Email Address
            </label>
            <input
              type="email"
              className="form-control"
              placeholder="e.g. alex@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              style={{ background: '#1a2232', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', color: '#ffffff', padding: '11px 14px', fontSize: '14px' }}
            />
          </div>

          <div className="mb-3">
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#8392aa', display: 'block', marginBottom: '6px' }}>
              Password (min. 8 characters)
            </label>
            <input
              type="password"
              className="form-control"
              placeholder="Create strong password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
              style={{ background: '#1a2232', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', color: '#ffffff', padding: '11px 14px', fontSize: '14px' }}
            />
          </div>

          <div className="mb-4">
            <label style={{ fontSize: '12px', fontWeight: 600, color: '#8392aa', display: 'block', marginBottom: '6px' }}>
              Account Type
            </label>
            <select
              className="form-select"
              value={role}
              onChange={(e) => setRole(e.target.value as 'CUSTOMER' | 'PROVIDER')}
              style={{ background: '#1a2232', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px', color: '#ffffff', padding: '11px 14px', fontSize: '14px' }}
            >
              <option value="CUSTOMER">Customer (Book Services)</option>
              <option value="PROVIDER">Service Provider (Offer Services)</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-100 mb-3"
            disabled={loading}
            style={{
              background: '#00f0d2',
              color: '#0c121d',
              border: 'none',
              borderRadius: '14px',
              padding: '12px',
              fontSize: '14px',
              fontWeight: 700,
              boxShadow: '0 4px 18px rgba(0, 240, 210, 0.4)',
              cursor: 'pointer',
            }}
          >
            {loading ? 'Creating Account...' : 'Create Account'}
          </button>
          </form>

          <div className="d-flex justify-content-between align-items-center mt-3 pt-3" style={{ borderTop: '1px solid rgba(255, 255, 255, 0.06)' }}>
            <Link to="/" style={{ color: '#8392aa', fontSize: '12.5px' }}>
              ← Back to App
            </Link>
            <Link to="/login" style={{ color: '#00f0d2', fontSize: '12.5px', fontWeight: 600 }}>
              Already registered? Sign In →
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function Dashboard() {
  const [viewMode, setViewMode] = useState<'showcase' | 'standard'>('showcase')
  const token = localStorage.getItem('token')
  const userId = Number(localStorage.getItem('userId'))
  const role = localStorage.getItem('userRole')

  if (!token || !userId || !role) {
    return <Navigate to="/login" replace />
  }

  if (viewMode === 'showcase') {
    return (
      <div>
        <div
          style={{
            background: '#101622',
            borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
            padding: '8px 20px',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '12px',
          }}
        >
          <button
            onClick={() => setViewMode('standard')}
            style={{
              background: 'rgba(0, 240, 210, 0.1)',
              border: '1px solid rgba(0, 240, 210, 0.3)',
              color: '#00f0d2',
              padding: '5px 12px',
              borderRadius: '8px',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            Switch to Detailed {role} Management Table &rarr;
          </button>
        </div>
        <HyperlocalShowcase />
      </div>
    )
  }

  return (
    <div>
      <div
        style={{
          background: '#101622',
          borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
          padding: '8px 20px',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
        }}
      >
        <button
          onClick={() => setViewMode('showcase')}
          style={{
            background: 'rgba(0, 240, 210, 0.1)',
            border: '1px solid rgba(0, 240, 210, 0.3)',
            color: '#00f0d2',
            padding: '5px 12px',
            borderRadius: '8px',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          &larr; Return to Mobile App Showcase
        </button>
      </div>
      <MarketplaceDashboard />
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/dashboard" element={<Dashboard />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
