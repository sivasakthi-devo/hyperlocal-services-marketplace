import React, { useEffect, useState, useMemo } from 'react'
import api from './services/api'
import CustomerMarketplace from './CustomerMarketplace'
import ProviderMarketplace from './ProviderMarketplace'
import './AdminDashboard.css'

interface UserItem {
  id: number
  name: string
  email: string
  role: string
}

interface CategoryItem {
  id: number
  name: string
  description?: string
}

interface ProviderItem {
  id: number
  userId: number
  name: string
  email: string
  phone: string
  bio: string
  location: string
  available: boolean
  rating: number
}

interface ServiceRequestItem {
  id: number
  customerId: number
  customerName: string
  categoryId: number
  categoryName: string
  issueDescription: string
  location: string
  status: string
  createdAt: string
}

interface BookingItem {
  id: number
  serviceRequestId: number
  providerId: number
  providerName: string
  providerLocation: string
  status: string
  createdAt: string
}

interface PaymentItem {
  id: number
  bookingId: number
  amount: number
  paymentMethod: string
  status: string
  paidAt: string
}

interface ReviewItem {
  id: number
  bookingId: number
  customerId: number
  customerName: string
  providerId: number
  rating: number
  comment: string
  createdAt: string
}

interface AdminDashboardProps {
  userId: number
  userName: string
  email: string
  onLogout: () => void
}

type AdminSection = 'overview' | 'customers' | 'providers' | 'requests' | 'bookings' | 'categories' | 'payments_reviews'

export default function AdminDashboard({
  userId,
  userName,
  email,
  onLogout,
}: AdminDashboardProps) {
  const [activeMode, setActiveMode] = useState<'admin' | 'customer_view' | 'provider_view'>('admin')
  const [activeSection, setActiveSection] = useState<AdminSection>('overview')

  const [users, setUsers] = useState<UserItem[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [providers, setProviders] = useState<ProviderItem[]>([])
  const [requests, setRequests] = useState<ServiceRequestItem[]>([])
  const [bookings, setBookings] = useState<BookingItem[]>([])
  const [payments, setPayments] = useState<PaymentItem[]>([])
  const [reviews, setReviews] = useState<ReviewItem[]>([])

  const [loading, setLoading] = useState<boolean>(true)
  const [errorMsg, setErrorMsg] = useState<string>('')
  const [successMsg, setSuccessMsg] = useState<string>('')

  // Form states
  const [newCatName, setNewCatName] = useState('')
  const [newCatDesc, setNewCatDesc] = useState('')

  // New Request Form (Admin for Customer)
  const [reqCustomerId, setReqCustomerId] = useState<string>('')
  const [reqCategoryId, setReqCategoryId] = useState<string>('')
  const [reqDesc, setReqDesc] = useState('')
  const [reqLocation, setReqLocation] = useState('')

  // Assign provider modal / action state
  const [assignReqId, setAssignReqId] = useState<number | null>(null)
  const [assignProviderId, setAssignProviderId] = useState<string>('')

  const loadAllData = async () => {
    setLoading(true)
    setErrorMsg('')
    try {
      const results = await Promise.allSettled([
        api.get('/users'),
        api.get('/categories'),
        api.get('/providers'),
        api.get('/service-requests'),
        api.get('/bookings'),
        api.get('/payments'),
        api.get('/reviews'),
      ])
      const [usersRes, catRes, provRes, reqRes, bookRes, payRes, revRes] = results
      const failedCount = results.filter((r) => r.status === 'rejected').length
      if (failedCount > 0) {
        setErrorMsg(`Some dashboard data failed to load (${failedCount} endpoint${failedCount > 1 ? 's' : ''}).`)
      }

      if (usersRes.status === 'fulfilled') {
        const data = usersRes.value.data
        setUsers(data?.data || data || [])
      }
      if (catRes.status === 'fulfilled') {
        const data = catRes.value.data
        setCategories(data?.data || data || [])
      }
      if (provRes.status === 'fulfilled') {
        setProviders(provRes.value.data || [])
      }
      if (reqRes.status === 'fulfilled') {
        setRequests(reqRes.value.data || [])
      }
      if (bookRes.status === 'fulfilled') {
        setBookings(bookRes.value.data || [])
      }
      if (payRes.status === 'fulfilled') {
        setPayments(payRes.value.data || [])
      }
      if (revRes.status === 'fulfilled') {
        setReviews(revRes.value.data || [])
      }
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message)
      } else {
        setErrorMsg('Failed to fetch data')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    Promise.allSettled([
      api.get('/users'),
      api.get('/categories'),
      api.get('/providers'),
      api.get('/service-requests'),
      api.get('/bookings'),
      api.get('/payments'),
      api.get('/reviews'),
    ])
      .then(([usersRes, catRes, provRes, reqRes, bookRes, payRes, revRes]) => {
        if (!active) return
        if (usersRes.status === 'fulfilled') {
          const data = usersRes.value.data
          setUsers(data?.data || data || [])
        }
        if (catRes.status === 'fulfilled') {
          const data = catRes.value.data
          setCategories(data?.data || data || [])
        }
        if (provRes.status === 'fulfilled') {
          setProviders(provRes.value.data || [])
        }
        if (reqRes.status === 'fulfilled') {
          setRequests(reqRes.value.data || [])
        }
        if (bookRes.status === 'fulfilled') {
          setBookings(bookRes.value.data || [])
        }
        if (payRes.status === 'fulfilled') {
          setPayments(payRes.value.data || [])
        }
        if (revRes.status === 'fulfilled') {
          setReviews(revRes.value.data || [])
        }
      })
      .catch((err: unknown) => {
        if (!active) return
        setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch data')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const customers = useMemo(() => {
    return users.filter((u) => u.role === 'CUSTOMER')
  }, [users])

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg)
      setSuccessMsg('')
    } else {
      setSuccessMsg(msg)
      setErrorMsg('')
    }
    setTimeout(() => {
      setErrorMsg('')
      setSuccessMsg('')
    }, 4000)
  }

  // Create Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCatName.trim()) return
    try {
      await api.post('/categories', { name: newCatName, description: newCatDesc })
      setNewCatName('')
      setNewCatDesc('')
      showNotification('Service category added successfully!')
      loadAllData()
    } catch {
      showNotification('Failed to add category', true)
    }
  }

  // Delete Category
  const handleDeleteCategory = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return
    try {
      await api.delete(`/categories/${id}`)
      showNotification('Category deleted successfully!')
      loadAllData()
    } catch {
      showNotification('Failed to delete category (it may be in use)', true)
    }
  }

  // Admin create request on behalf of a customer
  const handleCreateRequestForCustomer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reqCustomerId || !reqCategoryId || !reqDesc.trim() || !reqLocation.trim()) {
      showNotification('Please fill all request fields', true)
      return
    }
    try {
      await api.post(
        `/service-requests/customer/${reqCustomerId}/category/${reqCategoryId}`,
        {
          issueDescription: reqDesc.trim(),
          location: reqLocation.trim(),
        },
      )
      setReqDesc('')
      setReqLocation('')
      showNotification('Service request created successfully for the customer!')
      loadAllData()
    } catch {
      showNotification('Failed to create service request', true)
    }
  }

  // Admin delete/cancel request
  const handleDeleteRequest = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this request?')) return
    try {
      await api.delete(`/service-requests/${id}`)
      showNotification('Service request deleted')
      loadAllData()
    } catch {
      showNotification('Failed to delete service request', true)
    }
  }

  // Admin update request status
  const handleUpdateRequestStatus = async (id: number, status: string) => {
    try {
      await api.put(`/service-requests/${id}/status`, null, { params: { status } })
      showNotification(`Request status updated to ${status}`)
      loadAllData()
    } catch {
      showNotification('Failed to update request status', true)
    }
  }

  // Assign provider / create booking
  const handleAssignProvider = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!assignReqId || !assignProviderId) return
    try {
      await api.post(`/bookings/request/${assignReqId}/provider/${assignProviderId}`)
      setAssignReqId(null)
      setAssignProviderId('')
      showNotification('Provider matched & booking created successfully!')
      loadAllData()
    } catch {
      showNotification('Failed to assign provider (verify provider offers this category)', true)
    }
  }

  // Update Booking Status
  const handleUpdateBookingStatus = async (id: number, status: string) => {
    try {
      await api.put(`/bookings/${id}/status`, null, { params: { status } })
      showNotification(`Booking status updated to ${status}`)
      loadAllData()
    } catch {
      showNotification('Failed to update booking status', true)
    }
  }

  // Toggle Provider Availability
  const handleToggleProviderAvailability = async (provider: ProviderItem) => {
    try {
      await api.put(`/providers/${provider.id}`, {
        phone: provider.phone,
        bio: provider.bio,
        location: provider.location,
        available: !provider.available,
      })
      showNotification(`Provider ${provider.name} availability toggled!`)
      loadAllData()
    } catch {
      showNotification('Failed to update provider availability', true)
    }
  }

  // Delete User
  const handleDeleteUser = async (id: number, name: string) => {
    if (!window.confirm(`Are you sure you want to remove user "${name}"?`)) return
    try {
      await api.delete(`/users/${id}`)
      showNotification(`User ${name} removed successfully`)
      loadAllData()
    } catch {
      showNotification('Failed to delete user (user has linked records)', true)
    }
  }

  // Sub-views if Admin toggles persona
  if (activeMode === 'customer_view') {
    return (
      <div>
        <div className="bg-dark text-white py-2 px-3 d-flex justify-content-between align-items-center">
          <div>
            <span className="badge bg-warning text-dark me-2">LIVE PREVIEW</span>
            <strong>Testing as Customer Mode</strong> (Signed in as Admin: {userName})
          </div>
          <button
            className="btn btn-sm btn-light fw-bold"
            onClick={() => setActiveMode('admin')}
          >
            ← Return to Admin Master Hub
          </button>
        </div>
        <CustomerMarketplace
          userId={userId}
          userName={userName}
          email={email}
          onLogout={onLogout}
        />
      </div>
    )
  }

  if (activeMode === 'provider_view') {
    return (
      <div>
        <div className="bg-dark text-white py-2 px-3 d-flex justify-content-between align-items-center">
          <div>
            <span className="badge bg-info text-dark me-2">LIVE PREVIEW</span>
            <strong>Testing as Provider Mode</strong> (Signed in as Admin: {userName})
          </div>
          <button
            className="btn btn-sm btn-light fw-bold"
            onClick={() => setActiveMode('admin')}
          >
            ← Return to Admin Master Hub
          </button>
        </div>
        <ProviderMarketplace
          userId={userId}
          userName={userName}
          onLogout={onLogout}
        />
      </div>
    )
  }

  return (
    <div className="admin-container">
      {/* Top Header */}
      <header className="admin-header">
        <div className="d-flex justify-content-between align-items-center">
          <div className="admin-header-title">
            <h4 className="mb-0 fw-bold">⚡ Hyperlocal Platform</h4>
            <span className="admin-badge">Admin Master Hub</span>
          </div>

          <div className="d-flex align-items-center gap-3">
            {/* Persona Switcher */}
            <div className="admin-mode-pill">
              <button
                className={`admin-mode-btn ${activeMode === 'admin' ? 'active' : ''}`}
                onClick={() => setActiveMode('admin')}
              >
                🛡️ Admin Control
              </button>
              <button
                className="admin-mode-btn"
                onClick={() => setActiveMode('customer_view')}
              >
                🛒 Customer View
              </button>
              <button
                className="admin-mode-btn"
                onClick={() => setActiveMode('provider_view')}
              >
                🔧 Provider View
              </button>
            </div>

            <div className="d-flex align-items-center gap-2">
              <span className="text-light small">{email}</span>
              <button
                onClick={onLogout}
                className="btn btn-sm btn-outline-danger text-white border-light"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Sub-Tabs */}
      <nav className="admin-nav-tabs">
        <button
          className={`admin-nav-btn ${activeSection === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveSection('overview')}
        >
          📊 Dashboard Overview
        </button>
        <button
          className={`admin-nav-btn ${activeSection === 'customers' ? 'active' : ''}`}
          onClick={() => setActiveSection('customers')}
        >
          👥 Customers <span className="admin-nav-badge">{customers.length}</span>
        </button>
        <button
          className={`admin-nav-btn ${activeSection === 'providers' ? 'active' : ''}`}
          onClick={() => setActiveSection('providers')}
        >
          🛠️ Providers <span className="admin-nav-badge">{providers.length}</span>
        </button>
        <button
          className={`admin-nav-btn ${activeSection === 'requests' ? 'active' : ''}`}
          onClick={() => setActiveSection('requests')}
        >
          📋 Service Requests <span className="admin-nav-badge">{requests.length}</span>
        </button>
        <button
          className={`admin-nav-btn ${activeSection === 'bookings' ? 'active' : ''}`}
          onClick={() => setActiveSection('bookings')}
        >
          📅 Bookings <span className="admin-nav-badge">{bookings.length}</span>
        </button>
        <button
          className={`admin-nav-btn ${activeSection === 'categories' ? 'active' : ''}`}
          onClick={() => setActiveSection('categories')}
        >
          📁 Categories <span className="admin-nav-badge">{categories.length}</span>
        </button>
        <button
          className={`admin-nav-btn ${activeSection === 'payments_reviews' ? 'active' : ''}`}
          onClick={() => setActiveSection('payments_reviews')}
        >
          💳 Payments & Reviews
        </button>
      </nav>

      {/* Notifications */}
      <main className="admin-main">
        {successMsg && (
          <div className="alert alert-success alert-dismissible fade show" role="alert">
            {successMsg}
          </div>
        )}
        {errorMsg && (
          <div className="alert alert-danger alert-dismissible fade show" role="alert">
            {errorMsg}
          </div>
        )}
        {loading && (
          <div className="text-center py-3">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        )}

        {/* SECTION: OVERVIEW */}
        {activeSection === 'overview' && (
          <div>
            <div className="row g-4 mb-4">
              <div className="col-md-4 col-lg-2">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon bg-primary-subtle text-primary">👥</div>
                  <div>
                    <div className="text-secondary small">Customers</div>
                    <h3 className="fw-bold mb-0">{customers.length}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4 col-lg-2">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon bg-success-subtle text-success">🛠️</div>
                  <div>
                    <div className="text-secondary small">Providers</div>
                    <h3 className="fw-bold mb-0">{providers.length}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4 col-lg-2">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon bg-warning-subtle text-warning">📋</div>
                  <div>
                    <div className="text-secondary small">Requests</div>
                    <h3 className="fw-bold mb-0">{requests.length}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4 col-lg-2">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon bg-info-subtle text-info">📅</div>
                  <div>
                    <div className="text-secondary small">Bookings</div>
                    <h3 className="fw-bold mb-0">{bookings.length}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4 col-lg-2">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon bg-danger-subtle text-danger">💳</div>
                  <div>
                    <div className="text-secondary small">Payments</div>
                    <h3 className="fw-bold mb-0">{payments.length}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4 col-lg-2">
                <div className="admin-stat-card">
                  <div className="admin-stat-icon bg-secondary-subtle text-dark">⭐</div>
                  <div>
                    <div className="text-secondary small">Reviews</div>
                    <h3 className="fw-bold mb-0">{reviews.length}</h3>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="admin-card">
              <h5 className="fw-bold mb-3">⚡ Quick Administrator Actions</h5>
              <div className="d-flex flex-wrap gap-2">
                <button
                  className="btn btn-outline-primary"
                  onClick={() => setActiveSection('customers')}
                >
                  ➕ Manage & Order for Customers
                </button>
                <button
                  className="btn btn-outline-success"
                  onClick={() => setActiveSection('providers')}
                >
                  🛠️ Verify & Toggle Providers
                </button>
                <button
                  className="btn btn-outline-warning"
                  onClick={() => setActiveSection('requests')}
                >
                  🔍 View Open Requests ({requests.filter(r => r.status === 'PENDING').length})
                </button>
                <button
                  className="btn btn-outline-info"
                  onClick={() => setActiveSection('categories')}
                >
                  📁 Add Service Category
                </button>
                <button
                  className="btn btn-outline-dark"
                  onClick={loadAllData}
                >
                  🔄 Refresh All Data
                </button>
              </div>
            </div>

            {/* Recent Requests and Bookings split view */}
            <div className="row g-4">
              <div className="col-lg-6">
                <div className="admin-card h-100">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold mb-0">Recent Service Requests</h5>
                    <button
                      className="btn btn-sm btn-link"
                      onClick={() => setActiveSection('requests')}
                    >
                      View All
                    </button>
                  </div>
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Customer</th>
                          <th>Category</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {requests.slice(0, 5).map((req) => (
                          <tr key={req.id}>
                            <td>#{req.id}</td>
                            <td>{req.customerName}</td>
                            <td>{req.categoryName}</td>
                            <td>
                              <span className={`status-badge status-${req.status.toLowerCase()}`}>
                                {req.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {requests.length === 0 && (
                          <tr><td colSpan={4} className="text-center py-3">No requests found</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="admin-card h-100">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 className="fw-bold mb-0">Recent Bookings</h5>
                    <button
                      className="btn btn-sm btn-link"
                      onClick={() => setActiveSection('bookings')}
                    >
                      View All
                    </button>
                  </div>
                  <div className="admin-table-container">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Provider</th>
                          <th>Location</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bookings.slice(0, 5).map((b) => (
                          <tr key={b.id}>
                            <td>#{b.id}</td>
                            <td>{b.providerName}</td>
                            <td>{b.providerLocation}</td>
                            <td>
                              <span className={`status-badge status-${b.status.toLowerCase()}`}>
                                {b.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {bookings.length === 0 && (
                          <tr><td colSpan={4} className="text-center py-3">No bookings found</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: CUSTOMERS */}
        {activeSection === 'customers' && (
          <div>
            <div className="admin-card">
              <h5 className="fw-bold mb-3">➕ Create Service Request on Behalf of Customer</h5>
              <form onSubmit={handleCreateRequestForCustomer} className="row g-3">
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Select Customer</label>
                  <select
                    className="form-select"
                    value={reqCustomerId}
                    onChange={(e) => setReqCustomerId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Service Category</label>
                  <select
                    className="form-select"
                    value={reqCategoryId}
                    onChange={(e) => setReqCategoryId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Category --</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Location / Address</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. 12 Main St, Chennai"
                    value={reqLocation}
                    onChange={(e) => setReqLocation(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold">Issue Description</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Pipe leak repair"
                    value={reqDesc}
                    onChange={(e) => setReqDesc(e.target.value)}
                    required
                  />
                </div>
                <div className="col-12">
                  <button type="submit" className="btn btn-primary">
                    Create Service Request for Customer
                  </button>
                </div>
              </form>
            </div>

            <div className="admin-card">
              <h5 className="fw-bold mb-3">👥 Registered Customers ({customers.length})</h5>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Customer Name</th>
                      <th>Email</th>
                      <th>Requests Made</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((cust) => {
                      const custReqs = requests.filter((r) => r.customerId === cust.id)
                      return (
                        <tr key={cust.id}>
                          <td><strong>#{cust.id}</strong></td>
                          <td>{cust.name}</td>
                          <td>{cust.email}</td>
                          <td>
                            <span className="badge bg-secondary">{custReqs.length} requests</span>
                          </td>
                          <td>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDeleteUser(cust.id, cust.name)}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: PROVIDERS */}
        {activeSection === 'providers' && (
          <div>
            <div className="admin-card">
              <h5 className="fw-bold mb-3">🛠️ Registered Providers & Status ({providers.length})</h5>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Profile ID</th>
                      <th>Provider Name</th>
                      <th>Email & Phone</th>
                      <th>Location</th>
                      <th>Rating</th>
                      <th>Availability</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {providers.map((p) => (
                      <tr key={p.id}>
                        <td><strong>#{p.id}</strong></td>
                        <td>
                          <div className="fw-bold">{p.name}</div>
                          <div className="text-muted small">{p.bio || 'No bio'}</div>
                        </td>
                        <td>
                          <div>{p.email}</div>
                          <div className="small text-secondary">{p.phone || 'No phone'}</div>
                        </td>
                        <td>{p.location || 'Not set'}</td>
                        <td>⭐ {p.rating.toFixed(1)}</td>
                        <td>
                          <span className={`badge ${p.available ? 'bg-success' : 'bg-secondary'}`}>
                            {p.available ? 'AVAILABLE' : 'OFFLINE'}
                          </span>
                        </td>
                        <td>
                          <button
                            className={`btn btn-sm ${p.available ? 'btn-outline-warning' : 'btn-outline-success'} me-2`}
                            onClick={() => handleToggleProviderAvailability(p)}
                          >
                            {p.available ? 'Set Offline' : 'Set Available'}
                          </button>
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => handleDeleteUser(p.userId, p.name)}
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}
                    {providers.length === 0 && (
                      <tr><td colSpan={7} className="text-center py-4">No provider profiles registered yet</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: REQUESTS */}
        {activeSection === 'requests' && (
          <div>
            {/* Provider Assignment Modal / Box */}
            {assignReqId && (
              <div className="admin-card border-primary">
                <h5 className="fw-bold text-primary mb-2">
                  Match & Assign Provider to Request #{assignReqId}
                </h5>
                <form onSubmit={handleAssignProvider} className="d-flex gap-3 align-items-center">
                  <select
                    className="form-select"
                    value={assignProviderId}
                    onChange={(e) => setAssignProviderId(e.target.value)}
                    required
                  >
                    <option value="">-- Choose Provider to Assign --</option>
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.location}) - Rating: {p.rating}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn-success text-nowrap">
                    Confirm Assignment
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setAssignReqId(null)}
                  >
                    Cancel
                  </button>
                </form>
              </div>
            )}

            <div className="admin-card">
              <h5 className="fw-bold mb-3">📋 All Service Requests ({requests.length})</h5>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Customer</th>
                      <th>Category</th>
                      <th>Description</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((r) => (
                      <tr key={r.id}>
                        <td><strong>#{r.id}</strong></td>
                        <td>{r.customerName}</td>
                        <td><span className="badge bg-light text-dark border">{r.categoryName}</span></td>
                        <td>{r.issueDescription}</td>
                        <td>{r.location}</td>
                        <td>
                          <span className={`status-badge status-${r.status.toLowerCase()}`}>
                            {r.status}
                          </span>
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            {r.status === 'PENDING' && (
                              <button
                                className="btn btn-sm btn-primary"
                                onClick={() => setAssignReqId(r.id)}
                              >
                                Match Provider
                              </button>
                            )}
                            <button
                              className="btn btn-sm btn-outline-success"
                              onClick={() => handleUpdateRequestStatus(r.id, 'CONFIRMED')}
                            >
                              Confirm
                            </button>
                            <button
                              className="btn btn-sm btn-outline-secondary"
                              onClick={() => handleUpdateRequestStatus(r.id, 'COMPLETED')}
                            >
                              Complete
                            </button>
                            <button
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDeleteRequest(r.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: BOOKINGS */}
        {activeSection === 'bookings' && (
          <div>
            <div className="admin-card">
              <h5 className="fw-bold mb-3">📅 All Marketplace Bookings ({bookings.length})</h5>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Booking ID</th>
                      <th>Request ID</th>
                      <th>Assigned Provider</th>
                      <th>Location</th>
                      <th>Status</th>
                      <th>Update Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <td><strong>#{b.id}</strong></td>
                        <td>Request #{b.serviceRequestId}</td>
                        <td>{b.providerName}</td>
                        <td>{b.providerLocation}</td>
                        <td>
                          <span className={`status-badge status-${b.status.toLowerCase()}`}>
                            {b.status}
                          </span>
                        </td>
                        <td>
                          <select
                            className="form-select form-select-sm"
                            value={b.status}
                            onChange={(e) => handleUpdateBookingStatus(b.id, e.target.value)}
                          >
                            <option value="CONFIRMED">CONFIRMED</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="COMPLETED">COMPLETED</option>
                            <option value="CANCELLED">CANCELLED</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {bookings.length === 0 && (
                      <tr><td colSpan={6} className="text-center py-4">No bookings found</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: CATEGORIES */}
        {activeSection === 'categories' && (
          <div>
            <div className="admin-card">
              <h5 className="fw-bold mb-3">➕ Add New Service Category</h5>
              <form onSubmit={handleCreateCategory} className="row g-3">
                <div className="col-md-5">
                  <label className="form-label small fw-semibold">Category Name</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Carpentry, Painting, Pest Control"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-semibold">Description</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Short description of service offerings"
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                  />
                </div>
                <div className="col-md-2 d-flex align-items-end">
                  <button type="submit" className="btn btn-primary w-100">
                    Add Category
                  </button>
                </div>
              </form>
            </div>

            <div className="admin-card">
              <h5 className="fw-bold mb-3">📁 Active Service Categories ({categories.length})</h5>
              <div className="admin-table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Category Name</th>
                      <th>Description</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((cat) => (
                      <tr key={cat.id}>
                        <td><strong>#{cat.id}</strong></td>
                        <td className="fw-bold">{cat.name}</td>
                        <td>{cat.description || '—'}</td>
                        <td>
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => handleDeleteCategory(cat.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECTION: PAYMENTS & REVIEWS */}
        {activeSection === 'payments_reviews' && (
          <div className="row g-4">
            <div className="col-lg-6">
              <div className="admin-card">
                <h5 className="fw-bold mb-3">💳 Payment Transactions ({payments.length})</h5>
                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Booking ID</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td>#{p.id}</td>
                          <td>Booking #{p.bookingId}</td>
                          <td className="fw-bold">₹{p.amount}</td>
                          <td>{p.paymentMethod}</td>
                          <td>
                            <span className="status-badge status-paid">{p.status}</span>
                          </td>
                        </tr>
                      ))}
                      {payments.length === 0 && (
                        <tr><td colSpan={5} className="text-center py-3">No payments recorded yet</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="admin-card">
                <h5 className="fw-bold mb-3">⭐ Customer Reviews ({reviews.length})</h5>
                <div className="admin-table-container">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Customer</th>
                        <th>Rating</th>
                        <th>Comment</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reviews.map((rev) => (
                        <tr key={rev.id}>
                          <td>#{rev.id}</td>
                          <td>{rev.customerName}</td>
                          <td>⭐ {rev.rating}/5</td>
                          <td>{rev.comment}</td>
                        </tr>
                      ))}
                      {reviews.length === 0 && (
                        <tr><td colSpan={4} className="text-center py-3">No reviews submitted yet</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
