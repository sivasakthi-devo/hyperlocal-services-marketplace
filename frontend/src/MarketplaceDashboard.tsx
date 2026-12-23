import { Navigate, useNavigate } from 'react-router-dom'
import CustomerMarketplace from './CustomerMarketplace'
import ProviderMarketplace from './ProviderMarketplace'
import AdminDashboard from './AdminDashboard'

function MarketplaceDashboard() {
  const navigate = useNavigate()
  const token = localStorage.getItem('token')
  const userId = Number(localStorage.getItem('userId'))
  const userName = localStorage.getItem('userName') ?? 'there'
  const email = localStorage.getItem('userEmail') ?? ''
  const role = localStorage.getItem('userRole')

  if (!token || !userId || !role) return <Navigate to="/login" replace />

  const logout = () => {
    for (const key of ['token', 'userId', 'userName', 'userEmail', 'userRole']) {
      localStorage.removeItem(key)
    }
    navigate('/login')
  }

  if (role === 'ADMIN') {
    return <AdminDashboard userId={userId} userName={userName} email={email} onLogout={logout} />
  }

  if (role === 'CUSTOMER') {
    return <CustomerMarketplace userId={userId} userName={userName} email={email} onLogout={logout} />
  }

  if (role === 'PROVIDER') {
    return <ProviderMarketplace userId={userId} userName={userName} onLogout={logout} />
  }

  return <Navigate to="/" replace />
}

export default MarketplaceDashboard
