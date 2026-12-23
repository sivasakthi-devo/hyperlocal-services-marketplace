import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import axios from 'axios'
import api from './services/api'
import './ProviderMarketplace.css'

interface ApiEnvelope<T> { data: T }
interface Category { id: number; name: string; description?: string }
interface ProviderProfile { id: number; userId: number; name: string; email: string; phone: string; bio: string; location: string; available: boolean; rating: number }
interface ProviderService { id: number; providerId: number; providerName: string; providerLocation: string; categoryId: number; categoryName: string; servicePrice: number; description: string }
interface ServiceRequest { id: number; customerId: number; customerName: string; categoryId: number; categoryName: string; issueDescription: string; location: string; status: string; createdAt: string }
interface Booking { id: number; serviceRequestId: number; providerId: number; providerName: string; providerLocation: string; status: string; createdAt: string }
interface Payment { id: number; bookingId: number; amount: number; paymentMethod: string; status: string; paidAt: string }
interface Review { id: number; bookingId: number; customerId: number; customerName: string; providerId: number; rating: number; comment: string; createdAt: string }
interface ProfileForm { phone: string; bio: string; location: string; available: boolean }
interface ProviderData { profile: ProviderProfile | null; categories: Category[]; services: ProviderService[]; requests: ServiceRequest[]; bookings: Booking[]; bookingRequests: ServiceRequest[]; payments: Payment[]; reviews: Review[] }
type Section = 'home' | 'requests' | 'bookings' | 'services' | 'payments' | 'reviews' | 'profile'

const emptyData: ProviderData = { profile: null, categories: [], services: [], requests: [], bookings: [], bookingRequests: [], payments: [], reviews: [] }

async function getOptional<T>(path: string): Promise<T | null> {
  try { return (await api.get<T>(path)).data }
  catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null
    throw error
  }
}

async function fetchProviderData(userId: number): Promise<ProviderData> {
  const [categoryResult, profile] = await Promise.all([
    api.get<ApiEnvelope<Category[]>>('/categories'),
    getOptional<ProviderProfile>(`/providers/user/${userId}`),
  ])
  if (!profile) return { ...emptyData, categories: categoryResult.data.data }

  const serviceResult = await api.get<ProviderService[]>(`/provider-services/provider/${profile.id}`)
  const services = serviceResult.data
  const categoryIds = [...new Set(services.map((service) => service.categoryId))]
  const [requestResults, bookingResult, reviewResult] = await Promise.all([
    Promise.all(categoryIds.map((categoryId) => api.get<ServiceRequest[]>(`/service-requests/category/${categoryId}`))),
    api.get<Booking[]>(`/bookings/provider/${profile.id}`),
    api.get<Review[]>(`/reviews/provider/${profile.id}`),
  ])

  const requestById = new Map<number, ServiceRequest>()
  for (const result of requestResults) {
    for (const request of result.data) {
      if (request.status === 'PENDING') requestById.set(request.id, request)
    }
  }

  const bookings = bookingResult.data
  const [bookingRequests, paymentResults] = await Promise.all([
    Promise.all(bookings.map((booking) => getOptional<ServiceRequest>(`/service-requests/${booking.serviceRequestId}`))),
    Promise.all(bookings.map((booking) => getOptional<Payment>(`/payments/booking/${booking.id}`))),
  ])

  return {
    profile,
    categories: categoryResult.data.data,
    services,
    requests: [...requestById.values()],
    bookings,
    bookingRequests: bookingRequests.filter((request): request is ServiceRequest => request !== null),
    payments: paymentResults.filter((payment): payment is Payment => payment !== null),
    reviews: reviewResult.data,
  }
}

function apiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    const message = error.response?.data?.message
    if (status === 400) return message || 'Check the submitted details and try again.'
    if (status === 401) return 'Your session has expired. Sign in again to continue.'
    if (status === 403) return 'Your account is not authorized to perform this action.'
    if (status === 404) return 'This record is no longer available.'
    if (status === 409) return 'This service or request conflicts with an existing record.'
    if (status && status >= 500) return 'The service is temporarily unavailable. Try again shortly.'
    if (!error.response) return 'Could not reach the service. Check your connection and try again.'
  }
  return error instanceof Error ? error.message : 'The request could not be completed.'
}

function formatDate(value?: string) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function statusText(value: string) {
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function ProviderMarketplace({ userId, userName, onLogout }: { userId: number; userName: string; onLogout: () => void }) {
  const [data, setData] = useState<ProviderData>(emptyData)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [section, setSection] = useState<Section>('home')
  const [notice, setNotice] = useState<{ kind: 'success' | 'error' | 'warning'; text: string } | null>(null)
  const [busy, setBusy] = useState('')
  const [profileForm, setProfileForm] = useState<ProfileForm>({ phone: '', bio: '', location: '', available: true })
  const [serviceCategoryId, setServiceCategoryId] = useState('')
  const [servicePrice, setServicePrice] = useState('')
  const [serviceDescription, setServiceDescription] = useState('')
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null)
  const [editingPrice, setEditingPrice] = useState('')
  const [editingDescription, setEditingDescription] = useState('')

  useEffect(() => {
    let active = true
    fetchProviderData(userId)
      .then((result) => {
        if (!active) return
        setData(result)
        if (result.profile) {
          setProfileForm({ phone: result.profile.phone || '', bio: result.profile.bio || '', location: result.profile.location || '', available: Boolean(result.profile.available) })
        }
      })
      .catch((error: unknown) => { if (active) setLoadError(apiError(error)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [userId, refreshKey])

  const refresh = () => {
    setLoadError('')
    setLoading(true)
    setRefreshKey((value) => value + 1)
  }

  const mutate = async (key: string, action: () => Promise<unknown>, successMessage: string) => {
    setBusy(key)
    setNotice(null)
    try {
      await action()
      setNotice({ kind: 'success', text: successMessage })
      refresh()
    } catch (error) {
      setNotice({ kind: 'error', text: apiError(error) })
    } finally {
      setBusy('')
    }
  }

  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const phone = profileForm.phone.trim()
    const location = profileForm.location.trim()
    if (!phone || !location) {
      setNotice({ kind: 'error', text: 'Phone and location are required.' })
      return
    }
    const payload = { ...profileForm, phone, location, bio: profileForm.bio.trim() }
    if (data.profile) {
      void mutate('profile', () => api.put(`/providers/${data.profile?.id}`, payload), 'Provider profile updated.')
    } else {
      void mutate('profile', () => api.post(`/providers/user/${userId}`, payload), 'Provider profile created.')
    }
  }

  const addService = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const price = Number(servicePrice)
    if (!data.profile || !serviceCategoryId || !Number.isFinite(price) || price <= 0) {
      setNotice({ kind: 'error', text: 'Choose a category and enter a price above zero.' })
      return
    }
    void mutate('service-add', () => api.post(`/provider-services/provider/${data.profile?.id}/category/${serviceCategoryId}`, { servicePrice: price, description: serviceDescription.trim() }), 'Service added to your listings.')
  }

  const beginEditService = (service: ProviderService) => {
    setEditingServiceId(service.id)
    setEditingPrice(String(service.servicePrice))
    setEditingDescription(service.description || '')
  }

  const saveService = (event: FormEvent<HTMLFormElement>, serviceId: number) => {
    event.preventDefault()
    const price = Number(editingPrice)
    if (!Number.isFinite(price) || price <= 0) {
      setNotice({ kind: 'error', text: 'Enter a service price above zero.' })
      return
    }
    void mutate(`service-${serviceId}`, () => api.put(`/provider-services/${serviceId}`, { servicePrice: price, description: editingDescription.trim() }), 'Service details updated.')
    setEditingServiceId(null)
  }

  const deleteService = (service: ProviderService) => {
    if (!window.confirm(`Delete the ${service.categoryName} service listing?`)) return
    void mutate(`service-${service.id}`, () => api.delete(`/provider-services/${service.id}`), 'Service listing deleted.')
  }

  const acceptRequest = (request: ServiceRequest) => {
    if (!data.profile) return
    void mutate(`request-${request.id}`, () => api.post(`/bookings/request/${request.id}/provider/${data.profile?.id}`), `Request #${request.id} accepted and booking confirmed.`)
  }

  const rejectRequest = (request: ServiceRequest) => {
    void mutate(`request-${request.id}`, () => api.put(`/service-requests/${request.id}/status`, null, { params: { status: 'REJECTED' } }), `Request #${request.id} rejected.`)
  }

  const updateBooking = (booking: Booking, status: 'IN_PROGRESS' | 'COMPLETED') => {
    void mutate(`booking-${booking.id}`, () => api.put(`/bookings/${booking.id}/status`, null, { params: { status } }), `Booking #${booking.id} updated to ${statusText(status)}.`)
  }

  const profile = data.profile
  const existingCategoryIds = new Set(data.services.map((service) => service.categoryId))
  const availableCategories = data.categories.filter((category) => !existingCategoryIds.has(category.id))
  const incomingRequests = data.requests.filter((request) => request.status === 'PENDING')
  const activeBookings = data.bookings.filter((booking) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(booking.status))
  const completedBookings = data.bookings.filter((booking) => booking.status === 'COMPLETED')
  const bookingIds = new Set(data.bookings.map((booking) => booking.id))
  const recentPayments = data.payments.filter((payment) => bookingIds.has(payment.bookingId))
  const totalPaid = recentPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0)
  const bookingRequestById = useMemo(() => new Map(data.bookingRequests.map((request) => [request.id, request])), [data.bookingRequests])
  const requestBookingIds = new Set(data.bookings.map((booking) => booking.serviceRequestId))
  const unbookedRequests = incomingRequests.filter((request) => !requestBookingIds.has(request.id))
  const profileComplete = Boolean(profile?.phone?.trim() && profile.location?.trim() && profile.bio?.trim())
  const completion = !profile ? 0 : Math.min(100, [profile.phone, profile.bio, profile.location].filter((value) => value?.trim()).length * 34)

  const nav: { id: Section; label: string; count?: number }[] = [
    { id: 'home', label: 'Home' }, { id: 'requests', label: 'Requests', count: unbookedRequests.length },
    { id: 'bookings', label: 'Bookings', count: activeBookings.length }, { id: 'services', label: 'Services', count: data.services.length },
    { id: 'payments', label: 'Payments' }, { id: 'reviews', label: 'Reviews' }, { id: 'profile', label: 'Profile' },
  ]

  const goTo = (next: Section) => {
    setSection(next)
    setNotice(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="provider-marketplace">
      <header className="pm-header"><div className="pm-header__inner">
        <button className="pm-brand" type="button" onClick={() => goTo('home')} aria-label="Provider home"><span className="pm-brand__mark">H</span><span>Hyperlocal<span className="pm-brand__sub">PROVIDER DESK</span></span></button>
        <nav className="pm-nav" aria-label="Provider navigation">{nav.map((item) => <button type="button" key={item.id} className={`pm-nav__item${section === item.id ? ' is-active' : ''}`} aria-current={section === item.id ? 'page' : undefined} onClick={() => goTo(item.id)}>{item.label}{item.count ? <span className="pm-nav__count">{item.count}</span> : null}</button>)}</nav>
        <div className="pm-account"><span className="pm-account__initial">{userName.trim().charAt(0).toUpperCase() || 'P'}</span><span className="pm-account__name">{userName}</span><button className="pm-logout" type="button" onClick={onLogout}>Log out</button></div>
      </div></header>

      <main className="pm-main">
        {notice && <div className={`pm-notice pm-notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Dismiss message">x</button></div>}
        {loadError && <div className="pm-load-error" role="alert"><div><strong>Provider data could not be loaded</strong><p>{loadError}</p></div><button className="pm-button pm-button--secondary" type="button" onClick={refresh}>Retry</button></div>}

        {loading ? <div className="pm-loading" role="status"><span className="pm-spinner" />Loading provider workspace</div> : !profile ? (
          <ProviderPage title="Set up your provider profile" eyebrow="GET STARTED" description="Add your contact and service area to start receiving requests."><ProfileForm form={profileForm} busy={busy === 'profile'} onChange={setProfileForm} onSubmit={saveProfile} submitLabel="Create profile" /></ProviderPage>
        ) : <>
          {section === 'home' && <>
            <section className="pm-welcome"><div><p className="pm-eyebrow">PROVIDER WORKSPACE</p><h1>Welcome back, {userName.split(' ')[0]}.</h1><p>Manage requests, bookings, and the services you offer nearby.</p></div><div className="pm-profile-status"><div className="pm-profile-status__top"><strong>Profile status</strong><span>{profileComplete ? 'Ready' : 'Needs attention'}</span></div><div className="pm-progress"><span style={{ width: `${completion}%` }} /></div><p>{profileComplete ? 'Customers can see a complete profile.' : 'Add phone, bio, and location to complete your profile.'}</p><button className="pm-text-button" type="button" onClick={() => goTo('profile')}>Edit profile</button></div></section>
            <div className="pm-stat-row"><ProviderStat label="Services" value={data.services.length} detail="Active listings" /><ProviderStat label="Incoming requests" value={unbookedRequests.length} detail="Awaiting your response" /><ProviderStat label="Active bookings" value={activeBookings.length} detail="Confirmed or underway" /><ProviderStat label="Completed" value={completedBookings.length} detail="Finished bookings" /></div>
            <div className="pm-home-grid">
              <section className="pm-section"><SectionHeading eyebrow="NEW WORK" title="Recent requests" action={<button className="pm-text-button" type="button" onClick={() => goTo('requests')}>View all</button>} />{unbookedRequests.length ? <div className="pm-mini-list">{unbookedRequests.slice(0, 4).map((request) => <MiniRow key={request.id} title={`${request.categoryName} | ${request.customerName || 'Customer'}`} detail={`${request.location} | ${formatDate(request.createdAt)}`} status={request.status} />)}</div> : <Empty title="No incoming requests" text="New requests matching your listed services will appear here." />}</section>
              <section className="pm-section"><SectionHeading eyebrow="SCHEDULE" title="Recent bookings" action={<button className="pm-text-button" type="button" onClick={() => goTo('bookings')}>View all</button>} />{data.bookings.length ? <div className="pm-mini-list">{[...data.bookings].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 4).map((booking) => { const request = bookingRequestById.get(booking.serviceRequestId); return <MiniRow key={booking.id} title={`Booking #${booking.id} | ${request?.customerName || 'Customer'}`} detail={`${request?.categoryName || 'Service'} | ${formatDate(booking.createdAt)}`} status={booking.status} /> })}</div> : <Empty title="No bookings yet" text="Accepted customer requests become bookings here." />}</section>
              <section className="pm-section"><SectionHeading eyebrow="PAYMENTS" title="Payment overview" action={<button className="pm-text-button" type="button" onClick={() => goTo('payments')}>View payments</button>} /><div className="pm-payment-summary"><strong>{totalPaid.toFixed(2)}</strong><span>Total recorded across {recentPayments.length} booking payments</span></div>{recentPayments.slice(0, 3).map((payment) => <MiniRow key={payment.id} title={`Booking #${payment.bookingId} | ${payment.paymentMethod}`} detail={formatDate(payment.paidAt)} status={payment.status} />)}</section>
              <section className="pm-section"><SectionHeading eyebrow="CUSTOMER FEEDBACK" title="Recent reviews" action={<button className="pm-text-button" type="button" onClick={() => goTo('reviews')}>View all</button>} />{data.reviews.length ? <div className="pm-mini-list">{[...data.reviews].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 3).map((review) => <ReviewRow key={review.id} review={review} />)}</div> : <Empty title="No reviews yet" text="Customer feedback will appear here after completed work." />}</section>
            </div>
          </>}

          {section === 'requests' && <ProviderPage title="Incoming requests" eyebrow="REQUEST QUEUE" description="Requests for categories listed in your provider services.">{unbookedRequests.length ? <div className="pm-record-list">{unbookedRequests.map((request) => <RequestCard key={request.id} request={request} busy={busy === `request-${request.id}`} available={Boolean(profile.available)} onAccept={() => acceptRequest(request)} onReject={() => rejectRequest(request)} />)}</div> : <Empty title="No matching requests" text="Pending requests in your listed categories will be shown here." />}</ProviderPage>}

          {section === 'bookings' && <ProviderPage title="My bookings" eyebrow="BOOKING MANAGEMENT" description="Review customer details, track payment records, and update work status.">{data.bookings.length ? <div className="pm-table-wrap"><table className="pm-table"><thead><tr><th>Booking</th><th>Customer / Service</th><th>Status</th><th>Payment</th><th>Created</th><th>Next step</th></tr></thead><tbody>{[...data.bookings].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((booking) => { const request = bookingRequestById.get(booking.serviceRequestId); const payment = data.payments.find((item) => item.bookingId === booking.id); const next: 'IN_PROGRESS' | 'COMPLETED' | null = booking.status === 'CONFIRMED' ? 'IN_PROGRESS' : booking.status === 'IN_PROGRESS' ? 'COMPLETED' : null; return <tr key={booking.id}><td>#{booking.id}<span className="pm-cell-sub">Request #{booking.serviceRequestId}</span></td><td>{request?.customerName || 'Customer unavailable'}<span className="pm-cell-sub">{request?.categoryName || 'Service'} | {request?.issueDescription || 'No request description'} | {request?.location || booking.providerLocation}</span></td><td><Status value={booking.status} /></td><td>{payment ? <><Status value={payment.status} /><span className="pm-cell-sub">{Number(payment.amount).toFixed(2)} | {payment.paymentMethod}</span></> : <span className="pm-muted">Not recorded</span>}</td><td>{formatDate(booking.createdAt)}</td><td>{next ? <button className="pm-button pm-button--secondary pm-button--small" type="button" disabled={busy === `booking-${booking.id}`} onClick={() => updateBooking(booking, next)}>{busy === `booking-${booking.id}` ? 'Saving...' : `Mark ${statusText(next)}`}</button> : <span className="pm-muted">No action</span>}</td></tr>})}</tbody></table></div> : <Empty title="No bookings yet" text="Once you accept an incoming request, the booking will appear here." />}</ProviderPage>}

          {section === 'services' && <ProviderPage title="My services" eyebrow="SERVICE CATALOG" description="Keep your category, description, and pricing current.">
            <form className="pm-service-form" onSubmit={addService}><div><label htmlFor="new-service-category">Category</label><select id="new-service-category" value={serviceCategoryId} onChange={(event) => setServiceCategoryId(event.target.value)} required disabled={!availableCategories.length}><option value="">{availableCategories.length ? 'Choose a category' : 'All categories listed'}</option>{availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div><div><label htmlFor="new-service-price">Price</label><input id="new-service-price" type="number" min="0.01" step="0.01" value={servicePrice} onChange={(event) => setServicePrice(event.target.value)} required /></div><div className="pm-service-form__description"><label htmlFor="new-service-description">Description</label><input id="new-service-description" value={serviceDescription} onChange={(event) => setServiceDescription(event.target.value)} maxLength={500} placeholder="Describe the service" /></div><button className="pm-button pm-button--primary" type="submit" disabled={busy === 'service-add' || !availableCategories.length}>{busy === 'service-add' ? 'Adding...' : 'Add service'}</button></form>
            {data.services.length ? <div className="pm-table-wrap"><table className="pm-table"><thead><tr><th>Category</th><th>Description</th><th>Price</th><th>Actions</th></tr></thead><tbody>{data.services.map((service) => <tr key={service.id}>{editingServiceId === service.id ? <td colSpan={4}><form className="pm-edit-service" onSubmit={(event) => saveService(event, service.id)}><strong>{service.categoryName}</strong><input aria-label="Service description" value={editingDescription} onChange={(event) => setEditingDescription(event.target.value)} maxLength={500} /><input aria-label="Service price" type="number" min="0.01" step="0.01" value={editingPrice} onChange={(event) => setEditingPrice(event.target.value)} required /><div className="pm-row-actions"><button className="pm-button pm-button--primary pm-button--small" type="submit" disabled={busy === `service-${service.id}`}>Save</button><button className="pm-button pm-button--secondary pm-button--small" type="button" onClick={() => setEditingServiceId(null)}>Cancel</button></div></form></td> : <><td><strong>{service.categoryName}</strong><span className="pm-cell-sub">Service #{service.id}</span></td><td>{service.description || <span className="pm-muted">No description</span>}</td><td>{Number(service.servicePrice).toFixed(2)}</td><td><div className="pm-row-actions"><button className="pm-text-button" type="button" onClick={() => beginEditService(service)}>Edit</button><button className="pm-text-button pm-text-button--danger" type="button" disabled={busy === `service-${service.id}`} onClick={() => deleteService(service)}>Delete</button></div></td></>}</tr>)}</tbody></table></div> : <Empty title="No services listed" text="Add a category and price to start receiving matching requests." />}
          </ProviderPage>}

          {section === 'payments' && <ProviderPage title="Payments" eyebrow="PAYMENT RECORDS" description="Manual payment records linked to your bookings. Customers record cash payments.">{data.payments.length ? <div className="pm-record-list">{[...data.payments].sort((a, b) => new Date(b.paidAt).getTime() - new Date(a.paidAt).getTime()).map((payment) => { const booking = data.bookings.find((item) => item.id === payment.bookingId); const request = booking ? bookingRequestById.get(booking.serviceRequestId) : undefined; return <article className="pm-record" key={payment.id}><div><div className="pm-record__title"><h3>Payment #{payment.id}</h3><Status value={payment.status} /></div><p>Booking #{payment.bookingId} | {request?.categoryName || 'Service'} | {request?.customerName || 'Customer'}</p><span>{payment.paymentMethod} | {formatDate(payment.paidAt)}</span></div><strong className="pm-record__amount">{Number(payment.amount).toFixed(2)}</strong></article>})}</div> : <Empty title="No payment records" text="Payment records appear here when a customer records cash payment for one of your bookings." />}</ProviderPage>}

          {section === 'reviews' && <ProviderPage title="Customer reviews" eyebrow="PROVIDER REPUTATION" description="Feedback associated with your completed bookings.">{data.reviews.length ? <div className="pm-record-list">{[...data.reviews].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((review) => <ReviewRow key={review.id} review={review} />)}</div> : <Empty title="No reviews yet" text="Customer ratings and comments will appear here." />}</ProviderPage>}

          {section === 'profile' && <ProviderPage title="Provider profile" eyebrow="YOUR PUBLIC DETAILS" description="Keep your contact information, service area, and availability up to date."><div className="pm-profile-summary"><span className="pm-profile-summary__initial">{profile.name.charAt(0).toUpperCase()}</span><div><h2>{profile.name}</h2><p>{profile.email}</p><div className="pm-profile-summary__meta"><span>{profile.rating > 0 ? `${profile.rating.toFixed(1)} / 5 rating` : 'No customer rating yet'}</span><Status value={profile.available ? 'AVAILABLE' : 'UNAVAILABLE'} /></div></div></div><ProfileForm form={profileForm} busy={busy === 'profile'} onChange={setProfileForm} onSubmit={saveProfile} submitLabel="Save profile" /></ProviderPage>}
        </>}
      </main>
    </div>
  )
}

function ProviderPage({ title, eyebrow, description, children }: { title: string; eyebrow: string; description: string; children: ReactNode }) {
  return <section className="pm-page"><header className="pm-page__heading"><p className="pm-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></header>{children}</section>
}

function SectionHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return <div className="pm-section-heading"><div><p className="pm-eyebrow">{eyebrow}</p><h2>{title}</h2></div>{action}</div>
}

function ProviderStat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="pm-stat"><strong>{value}</strong><span>{label}</span><small>{detail}</small></div>
}

function Status({ value }: { value: string }) {
  return <span className={`pm-status pm-status--${value.toLowerCase().replaceAll('_', '-')}`}>{statusText(value)}</span>
}

function Empty({ title, text }: { title: string; text: string }) {
  return <div className="pm-empty"><span>-</span><h3>{title}</h3><p>{text}</p></div>
}

function MiniRow({ title, detail, status }: { title: string; detail: string; status: string }) {
  return <div className="pm-mini-row"><div><strong>{title}</strong><span>{detail}</span></div><Status value={status} /></div>
}

function ReviewRow({ review }: { review: Review }) {
  return <article className="pm-review"><div className="pm-review__rating">{review.rating}/5</div><div className="pm-review__copy"><strong>{review.customerName || `Customer #${review.customerId}`}</strong><p>{review.comment || 'No comment provided.'}</p><span>Booking #{review.bookingId} | {formatDate(review.createdAt)}</span></div></article>
}

function RequestCard({ request, busy, available, onAccept, onReject }: { request: ServiceRequest; busy: boolean; available: boolean; onAccept: () => void; onReject: () => void }) {
  return <article className="pm-request"><div className="pm-request__body"><div className="pm-request__heading"><h3>{request.categoryName} <span>Request #{request.id}</span></h3><Status value={request.status} /></div><p className="pm-request__customer">{request.customerName || `Customer #${request.customerId}`}</p><p>{request.issueDescription}</p><div className="pm-request__meta"><span>{request.location}</span><span>{formatDate(request.createdAt)}</span></div></div><div className="pm-row-actions"><button className="pm-button pm-button--primary pm-button--small" type="button" disabled={busy || !available} onClick={onAccept}>{busy ? 'Saving...' : 'Accept and book'}</button><button className="pm-button pm-button--secondary pm-button--small" type="button" disabled={busy} onClick={onReject}>Reject</button></div></article>
}

function ProfileForm({ form, busy, onChange, onSubmit, submitLabel }: { form: ProfileForm; busy: boolean; onChange: (form: ProfileForm) => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void; submitLabel: string }) {
  const update = (field: keyof ProfileForm, value: string | boolean) => onChange({ ...form, [field]: value })
  return <form className="pm-profile-form" onSubmit={onSubmit}><div className="pm-profile-form__fields"><label>Phone<input type="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} required /></label><label>Location<input value={form.location} onChange={(event) => update('location', event.target.value)} required /></label><label className="pm-profile-form__bio">About your work<textarea value={form.bio} onChange={(event) => update('bio', event.target.value)} rows={4} maxLength={500} placeholder="Describe your experience and service area" /></label></div><label className="pm-toggle"><input type="checkbox" checked={form.available} onChange={(event) => update('available', event.target.checked)} /><span>Available for new requests</span></label><button className="pm-button pm-button--primary" type="submit" disabled={busy}>{busy ? 'Saving profile...' : submitLabel}</button></form>
}

export default ProviderMarketplace