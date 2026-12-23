import { useEffect, useMemo, useState, type FormEvent } from 'react'
import axios from 'axios'
import api from './services/api'
import './CustomerMarketplace.css'

interface ApiEnvelope<T> {
  data: T
}

interface Category {
  id: number
  name: string
  description?: string
}

interface Provider {
  id: number
  userId: number
  name: string
  email: string | null
  phone: string | null
  bio: string
  location: string
  available: boolean
  rating: number
}

interface ProviderService {
  id: number
  providerId: number
  providerName: string
  providerLocation: string
  categoryId: number
  categoryName: string
  servicePrice: number
  description: string
}

interface ServiceRequest {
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

interface Booking {
  id: number
  serviceRequestId: number
  providerId: number
  providerName: string
  providerLocation: string
  status: string
  createdAt: string
}

interface Payment {
  id: number
  bookingId: number
  amount: number
  paymentMethod: string
  status: string
  paidAt: string
}

interface Review {
  id: number
  bookingId: number
  customerId: number
  customerName: string
  providerId: number
  rating: number
  comment: string
  createdAt: string
}

interface CustomerData {
  categories: Category[]
  providers: Provider[]
  services: ProviderService[]
  requests: ServiceRequest[]
  bookings: Booking[]
  payments: Payment[]
  reviews: Review[]
  profile: string
}

type Section = 'home' | 'services' | 'providers' | 'provider' | 'requests' | 'bookings' | 'payments' | 'reviews' | 'profile'

interface RequestTarget {
  service: ProviderService
}

const emptyData: CustomerData = {
  categories: [],
  providers: [],
  services: [],
  requests: [],
  bookings: [],
  payments: [],
  reviews: [],
  profile: '',
}

async function getOptional<T>(path: string): Promise<T | null> {
  try {
    const response = await api.get<T>(path)
    return response.data
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null
    throw error
  }
}

async function fetchCustomerData(userId: number): Promise<CustomerData> {
  const [categoryResult, providerResult, serviceResult, requestResult, reviewResult, profileResult] = await Promise.all([
    api.get<ApiEnvelope<Category[]>>('/categories'),
    api.get<Provider[]>('/providers'),
    api.get<ProviderService[]>('/provider-services'),
    api.get<ServiceRequest[]>(`/service-requests/customer/${userId}`),
    api.get<Review[]>(`/reviews/customer/${userId}`),
    api.get<string>('/profile'),
  ])

  const requests = requestResult.data
  const bookings = (await Promise.all(
    requests.map((request) => getOptional<Booking>(`/bookings/request/${request.id}`)),
  )).filter((booking): booking is Booking => booking !== null)

  const payments = (await Promise.all(
    bookings.map((booking) => getOptional<Payment>(`/payments/booking/${booking.id}`)),
  )).filter((payment): payment is Payment => payment !== null)

  return {
    categories: categoryResult.data.data,
    providers: providerResult.data,
    services: serviceResult.data,
    requests,
    bookings,
    payments,
    reviews: reviewResult.data,
    profile: profileResult.data,
  }
}

function getApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    const responseMessage = error.response?.data?.message
    if (status === 400) return responseMessage || 'Check the details and try again.'
    if (status === 401) return 'Your session has expired. Sign in again to continue.'
    if (status === 403) return 'Your account is not permitted to perform this action.'
    if (status === 404) return 'This item is no longer available.'
    if (status === 409) return 'This provider or booking is no longer available.'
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

function titleCase(value: string) {
  return value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function CustomerMarketplace({
  userId,
  userName,
  email,
  onLogout,
}: {
  userId: number
  userName: string
  email: string
  onLogout: () => void
}) {
  const [data, setData] = useState<CustomerData>(emptyData)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [section, setSection] = useState<Section>('home')
  const [search, setSearch] = useState('')
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null)
  const [requestTarget, setRequestTarget] = useState<RequestTarget | null>(null)
  const [requestDescription, setRequestDescription] = useState('')
  const [requestLocation, setRequestLocation] = useState('')
  const [submittingRequest, setSubmittingRequest] = useState(false)
  const [payingBookingId, setPayingBookingId] = useState<number | null>(null)
  const [submittingReviewId, setSubmittingReviewId] = useState<number | null>(null)
  const [notice, setNotice] = useState<{ kind: 'success' | 'error' | 'warning'; text: string } | null>(null)
  const [detailReviewsState, setDetailReviewsState] = useState<{
    providerId: number
    refreshKey: number
    reviews: Review[]
    error: string
  } | null>(null)

  useEffect(() => {
    let active = true

    fetchCustomerData(userId)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(getApiError(error))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [userId, refreshKey])

  useEffect(() => {
    if (section !== 'provider' || selectedProviderId === null) return
    let active = true

    api.get<Review[]>(`/reviews/provider/${selectedProviderId}`)
      .then((response) => {
        if (active) setDetailReviewsState({ providerId: selectedProviderId, refreshKey, reviews: response.data, error: '' })
      })
      .catch((error: unknown) => {
        if (active) setDetailReviewsState({ providerId: selectedProviderId, refreshKey, reviews: [], error: getApiError(error) })
      })

    return () => { active = false }
  }, [section, selectedProviderId, refreshKey])

  const detailReviewsLoading = section === 'provider'
    && selectedProviderId !== null
    && (detailReviewsState?.providerId !== selectedProviderId || detailReviewsState.refreshKey !== refreshKey)
  const detailReviewsError = detailReviewsState?.providerId === selectedProviderId ? detailReviewsState.error : ''
  const detailReviews = detailReviewsState?.providerId === selectedProviderId ? detailReviewsState.reviews : []

  const refreshData = () => {
    setLoadError('')
    setLoading(true)
    setRefreshKey((value) => value + 1)
  }

  const providerById = useMemo(
    () => new Map(data.providers.map((provider) => [provider.id, provider])),
    [data.providers],
  )
  const requestById = useMemo(
    () => new Map(data.requests.map((request) => [request.id, request])),
    [data.requests],
  )
  const bookingByRequestId = useMemo(
    () => new Map(data.bookings.map((booking) => [booking.serviceRequestId, booking])),
    [data.bookings],
  )
  const paymentByBookingId = useMemo(
    () => new Map(data.payments.map((payment) => [payment.bookingId, payment])),
    [data.payments],
  )
  const reviewByBookingId = useMemo(
    () => new Map(data.reviews.map((review) => [review.bookingId, review])),
    [data.reviews],
  )

  const matchingServices = useMemo(() => {
    const query = search.trim().toLowerCase()
    return data.services.filter((service) => {
      const provider = providerById.get(service.providerId)
      if (!provider?.available) return false
      if (selectedCategoryId !== null && service.categoryId !== selectedCategoryId) return false
      if (!query) return true
      return [service.providerName, service.categoryName, service.description, service.providerLocation]
        .some((value) => value?.toLowerCase().includes(query))
    })
  }, [data.services, providerById, search, selectedCategoryId])

  const selectedProvider = selectedProviderId === null ? null : providerById.get(selectedProviderId) ?? null
  const selectedProviderServices = selectedProviderId === null
    ? []
    : data.services.filter((service) => service.providerId === selectedProviderId)
  const activeRequests = data.requests.filter((request) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(request.status))
  const activeBookings = data.bookings.filter((booking) => !['COMPLETED', 'CANCELLED', 'REJECTED'].includes(booking.status))
  const eligibleBookings = data.bookings.filter((booking) => booking.status === 'COMPLETED' && !reviewByBookingId.has(booking.id))

  const showSection = (next: Section) => {
    setSection(next)
    setNotice(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const showProvider = (providerId: number) => {
    setSelectedProviderId(providerId)
    showSection('provider')
  }

  const startRequest = (service: ProviderService) => {
    setRequestTarget({ service })
    setRequestDescription('')
    setRequestLocation('')
    setNotice(null)
  }

  const submitRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!requestTarget) return

    const description = requestDescription.trim()
    const location = requestLocation.trim()
    if (description.length < 5) {
      setNotice({ kind: 'error', text: 'Describe the work in at least five characters.' })
      return
    }
    if (!location) {
      setNotice({ kind: 'error', text: 'Add the service location to continue.' })
      return
    }

    setSubmittingRequest(true)
    setNotice(null)
    const { service } = requestTarget

    try {
      const requestResponse = await api.post<ServiceRequest>(
        `/service-requests/customer/${userId}/category/${service.categoryId}`,
        { issueDescription: description, location },
      )
      const request = requestResponse.data

      try {
        const bookingResponse = await api.post<Booking>(
          `/bookings/request/${request.id}/provider/${service.providerId}`,
        )
        setNotice({
          kind: 'success',
          text: `Request ${request.id} sent and booking ${bookingResponse.data.id} confirmed.`,
        })
      } catch (bookingError) {
        setNotice({
          kind: 'warning',
          text: `Request ${request.id} was saved, but booking could not be completed: ${getApiError(bookingError)}`,
        })
      }

      setRequestTarget(null)
      setSection('requests')
      refreshData()
    } catch (error) {
      setNotice({ kind: 'error', text: getApiError(error) })
    } finally {
      setSubmittingRequest(false)
    }
  }

  const recordPayment = async (booking: Booking) => {
    const request = requestById.get(booking.serviceRequestId)
    const service = data.services.find((item) =>
      item.providerId === booking.providerId && item.categoryId === request?.categoryId,
    )
    if (!service) {
      setNotice({ kind: 'error', text: 'The service price is unavailable, so payment cannot be recorded.' })
      return
    }

    setPayingBookingId(booking.id)
    setNotice(null)
    try {
      const response = await api.post<Payment>(`/payments/booking/${booking.id}`, {
        amount: service.servicePrice,
        paymentMethod: 'CASH',
      })
      setNotice({ kind: 'success', text: `Cash payment recorded for booking ${response.data.bookingId}.` })
      refreshData()
    } catch (error) {
      setNotice({ kind: 'error', text: getApiError(error) })
    } finally {
      setPayingBookingId(null)
    }
  }

  const submitReview = async (booking: Booking, rating: number, comment: string) => {
    setSubmittingReviewId(booking.id)
    setNotice(null)
    try {
      await api.post(
        `/reviews/booking/${booking.id}/customer/${userId}/provider/${booking.providerId}`,
        { rating, comment },
      )
      setNotice({ kind: 'success', text: `Your review for booking ${booking.id} was submitted.` })
      refreshData()
    } catch (error) {
      setNotice({ kind: 'error', text: getApiError(error) })
    } finally {
      setSubmittingReviewId(null)
    }
  }

  const navigation: { id: Section; label: string; count?: number }[] = [
    { id: 'home', label: 'Home' },
    { id: 'services', label: 'Services' },
    { id: 'providers', label: 'Providers' },
    { id: 'requests', label: 'My requests', count: activeRequests.length },
    { id: 'bookings', label: 'My bookings', count: activeBookings.length },
    { id: 'payments', label: 'Payments' },
    { id: 'reviews', label: 'Reviews', count: eligibleBookings.length || undefined },
    { id: 'profile', label: 'Profile' },
  ]

  const recentActivity = [
    ...data.requests.map((request) => ({ id: `request-${request.id}`, date: request.createdAt, label: `${request.categoryName} request`, status: request.status })),
    ...data.bookings.map((booking) => ({ id: `booking-${booking.id}`, date: booking.createdAt, label: `Booking with ${booking.providerName}`, status: booking.status })),
    ...data.payments.map((payment) => ({ id: `payment-${payment.id}`, date: payment.paidAt, label: `Payment for booking ${payment.bookingId}`, status: payment.status })),
  ].sort((first, second) => new Date(second.date || 0).getTime() - new Date(first.date || 0).getTime()).slice(0, 5)

  return (
    <div className="customer-marketplace">
      <header className="cm-header">
        <div className="cm-header__inner">
          <button className="cm-brand" type="button" onClick={() => showSection('home')} aria-label="Hyperlocal Services home">
            <span className="cm-brand__mark">H</span>
            <span>Hyperlocal<span className="cm-brand__sub">LOCAL SERVICES</span></span>
          </button>

          <nav className="cm-nav" aria-label="Customer navigation">
            {navigation.map((item) => (
              <button
                key={item.id}
                className={`cm-nav__item${section === item.id ? ' is-active' : ''}`}
                type="button"
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => showSection(item.id)}
              >
                {item.label}
                {item.count ? <span className="cm-nav__count">{item.count}</span> : null}
              </button>
            ))}
          </nav>

          <div className="cm-account">
            <span className="cm-account__initial">{userName.trim().charAt(0).toUpperCase() || 'C'}</span>
            <span className="cm-account__name">{userName}</span>
            <button className="cm-logout" type="button" onClick={onLogout}>Log out</button>
          </div>
        </div>
      </header>

      <main className="cm-main">
        {notice && (
          <div className={`cm-notice cm-notice--${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'}>
            <span>{notice.text}</span>
            <button type="button" className="cm-notice__close" onClick={() => setNotice(null)} aria-label="Dismiss message">x</button>
          </div>
        )}

        {loadError && (
          <div className="cm-load-error" role="alert">
            <div><strong>Marketplace data could not be loaded</strong><p>{loadError}</p></div>
            <button className="cm-button cm-button--secondary" type="button" onClick={refreshData}>Retry</button>
          </div>
        )}

        {loading ? (
          <div className="cm-loading" role="status"><span className="cm-spinner" />Loading your marketplace</div>
        ) : (
          <>
            {section === 'home' && (
              <>
                <section className="cm-welcome">
                  <div className="cm-welcome__copy">
                    <p className="cm-eyebrow">YOUR LOCAL SERVICE DESK</p>
                    <h1>Good to see you, {userName.split(' ')[0]}.</h1>
                    <p>Find trusted help nearby, keep requests moving, and stay on top of every booking.</p>
                  </div>
                  <form className="cm-search" onSubmit={(event) => { event.preventDefault(); showSection('providers') }}>
                    <label htmlFor="market-search">Search local services</label>
                    <div className="cm-search__controls">
                      <input id="market-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Try plumbing, cleaning, repairs..." />
                      <button className="cm-button cm-button--primary" type="submit">Search</button>
                    </div>
                  </form>
                </section>

                <div className="cm-stat-row" aria-label="Marketplace overview">
                  <Stat label="Open requests" value={activeRequests.length} detail="Waiting or in progress" />
                  <Stat label="Active bookings" value={activeBookings.length} detail="Confirmed and underway" />
                  <Stat label="Available providers" value={new Set(matchingServices.map((service) => service.providerId)).size} detail="Offering services now" />
                  <Stat label="Reviews to write" value={eligibleBookings.length} detail="Completed bookings" />
                </div>

                <section className="cm-section">
                  <div className="cm-section__heading">
                    <div><p className="cm-eyebrow">START WITH A CATEGORY</p><h2>What do you need help with?</h2></div>
                    <button className="cm-text-button" type="button" onClick={() => { setSelectedCategoryId(null); showSection('services') }}>All services</button>
                  </div>
                  {data.categories.length ? (
                    <div className="cm-category-grid">
                      {data.categories.map((category, index) => (
                        <button className="cm-category" key={category.id} type="button" onClick={() => { setSelectedCategoryId(category.id); showSection('services') }}>
                          <span className={`cm-category__index cm-category__index--${index % 4}`}>{String(index + 1).padStart(2, '0')}</span>
                          <span className="cm-category__name">{category.name}</span>
                          <span className="cm-category__description">{category.description || `${data.services.filter((service) => service.categoryId === category.id && providerById.get(service.providerId)?.available).length} providers available`}</span>
                        </button>
                      ))}
                    </div>
                  ) : <EmptyState title="No categories yet" text="Service categories will appear here when they are available." />}
                </section>

                <section className="cm-section">
                  <div className="cm-section__heading">
                    <div><p className="cm-eyebrow">READY WHEN YOU ARE</p><h2>Available providers</h2></div>
                    <button className="cm-text-button" type="button" onClick={() => showSection('providers')}>Browse providers</button>
                  </div>
                  {matchingServices.length ? (
                    <div className="cm-offer-grid">
                      {matchingServices.slice(0, 3).map((service) => (
                        <OfferingCard key={service.id} service={service} provider={providerById.get(service.providerId)} onDetails={() => showProvider(service.providerId)} onRequest={() => startRequest(service)} />
                      ))}
                    </div>
                  ) : <EmptyState title="No providers match yet" text="Try another category or come back as more local providers join." action={<button className="cm-button cm-button--secondary" type="button" onClick={() => showSection('services')}>Browse categories</button>} />}
                </section>

                <div className="cm-home-lower">
                  <section className="cm-section cm-section--compact">
                    <div className="cm-section__heading"><div><p className="cm-eyebrow">IN PROGRESS</p><h2>Active requests</h2></div><button className="cm-text-button" type="button" onClick={() => showSection('requests')}>View all</button></div>
                    {activeRequests.length ? <div className="cm-activity-list">{activeRequests.slice(0, 3).map((request) => <ActivityRow key={request.id} title={request.categoryName} detail={request.issueDescription} status={request.status} />)}</div> : <EmptyState title="Nothing in progress" text="Your new service requests will show up here." />}
                  </section>
                  <section className="cm-section cm-section--compact">
                    <div className="cm-section__heading"><div><p className="cm-eyebrow">SCHEDULED WORK</p><h2>Current bookings</h2></div><button className="cm-text-button" type="button" onClick={() => showSection('bookings')}>View all</button></div>
                    {activeBookings.length ? <div className="cm-activity-list">{activeBookings.slice(0, 3).map((booking) => <ActivityRow key={booking.id} title={`${booking.providerName} | ${requestById.get(booking.serviceRequestId)?.categoryName || 'Service'}`} detail={formatDate(booking.createdAt)} status={booking.status} />)}</div> : <EmptyState title="No active bookings" text="Confirmed bookings will appear here." />}
                  </section>
                  <section className="cm-section cm-section--compact">
                    <div className="cm-section__heading"><div><p className="cm-eyebrow">RECENT ACTIVITY</p><h2>Latest updates</h2></div></div>
                    {recentActivity.length ? <div className="cm-activity-list">{recentActivity.map((activity) => <ActivityRow key={activity.id} title={activity.label} detail={formatDate(activity.date)} status={activity.status} />)}</div> : <EmptyState title="No recent activity" text="Requests, bookings, and payments will appear here." />}
                  </section>
                </div>
              </>
            )}

            {section === 'services' && (
              <PageSection eyebrow="SERVICE DIRECTORY" title="Browse services" description="Choose a category to see local providers and their service details.">
                <div className="cm-filter-row" role="group" aria-label="Filter services by category">
                  <button className={`cm-filter${selectedCategoryId === null ? ' is-selected' : ''}`} type="button" onClick={() => setSelectedCategoryId(null)}>All categories</button>
                  {data.categories.map((category) => <button className={`cm-filter${selectedCategoryId === category.id ? ' is-selected' : ''}`} key={category.id} type="button" onClick={() => setSelectedCategoryId(category.id)}>{category.name}</button>)}
                </div>
                <div className="cm-offer-grid">
                  {matchingServices.map((service) => <OfferingCard key={service.id} service={service} provider={providerById.get(service.providerId)} onDetails={() => showProvider(service.providerId)} onRequest={() => startRequest(service)} />)}
                </div>
                {!matchingServices.length && <EmptyState title="No services found" text="There are no available offers for this selection yet." />}
              </PageSection>
            )}

            {section === 'providers' && (
              <PageSection eyebrow="LOCAL PROFESSIONALS" title="Find a provider" description="Compare services, availability, location, and ratings before you request help.">
                <div className="cm-search cm-search--inline">
                  <label htmlFor="provider-search">Search providers and services</label>
                  <div className="cm-search__controls"><input id="provider-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Provider, category, service, or location" /><button className="cm-button cm-button--secondary" type="button" onClick={() => setSearch('')}>Clear</button></div>
                </div>
                <div className="cm-offer-grid cm-offer-grid--wide">
                  {matchingServices.map((service) => <OfferingCard key={service.id} service={service} provider={providerById.get(service.providerId)} onDetails={() => showProvider(service.providerId)} onRequest={() => startRequest(service)} />)}
                </div>
                {!matchingServices.length && <EmptyState title="No providers found" text="Adjust your search or browse all service categories." action={<button className="cm-button cm-button--secondary" type="button" onClick={() => { setSearch(''); setSelectedCategoryId(null) }}>Reset filters</button>} />}
              </PageSection>
            )}

            {section === 'provider' && (
              <PageSection eyebrow="PROVIDER PROFILE" title={selectedProvider?.name || 'Provider details'} description="Service offers, availability, and customer feedback.">
                {!selectedProvider ? <EmptyState title="Provider not found" text="This provider may no longer be available." action={<button className="cm-button cm-button--secondary" type="button" onClick={() => showSection('providers')}>Back to providers</button>} /> : (
                  <>
                    <div className="cm-provider-profile">
                      <div className="cm-provider-profile__avatar">{selectedProvider.name.charAt(0).toUpperCase()}</div>
                      <div className="cm-provider-profile__main">
                        <div className="cm-provider-profile__top"><h2>{selectedProvider.name}</h2><StatusBadge value={selectedProvider.available ? 'AVAILABLE' : 'UNAVAILABLE'} /></div>
                        <p>{selectedProvider.bio || 'Local service professional'}</p>
                        <div className="cm-provider-profile__meta"><span>{selectedProvider.location || 'Location not listed'}</span><span>{selectedProvider.rating > 0 ? `${selectedProvider.rating.toFixed(1)} / 5 rating` : 'New provider'}</span></div>
                      </div>
                    </div>

                    <section className="cm-section cm-section--inside">
                      <div className="cm-section__heading"><div><p className="cm-eyebrow">SERVICE OFFERS</p><h2>Services and pricing</h2></div></div>
                      <div className="cm-offer-grid">
                        {selectedProviderServices.map((service) => <OfferingCard key={service.id} service={service} provider={selectedProvider} onDetails={() => {}} onRequest={() => startRequest(service)} />)}
                      </div>
                      {!selectedProviderServices.length && <EmptyState title="No service offers" text="This provider has not listed a service yet." />}
                    </section>

                    <section className="cm-section cm-section--inside">
                      <div className="cm-section__heading"><div><p className="cm-eyebrow">CUSTOMER FEEDBACK</p><h2>Reviews</h2></div></div>
                      {detailReviewsLoading ? <div className="cm-loading cm-loading--small"><span className="cm-spinner" />Loading reviews</div> : detailReviewsError ? <div className="cm-inline-error" role="alert">{detailReviewsError}</div> : detailReviews.length ? (
                        <div className="cm-review-list">{detailReviews.map((review) => <ReviewRow key={review.id} review={review} />)}</div>
                      ) : <EmptyState title="No reviews yet" text="Customer reviews will appear here after completed bookings." />}
                    </section>
                  </>
                )}
              </PageSection>
            )}

            {section === 'requests' && (
              <PageSection eyebrow="SERVICE HISTORY" title="My requests" description="Follow the status of every service request.">
                {data.requests.length ? <div className="cm-record-list">{data.requests.map((request) => <RequestCard key={request.id} request={request} booking={bookingByRequestId.get(request.id)} onBrowse={() => { setSelectedCategoryId(request.categoryId); showSection('services') }} />)}</div> : <EmptyState title="No requests yet" text="Browse a category and request help from an available provider." action={<button className="cm-button cm-button--primary" type="button" onClick={() => showSection('services')}>Browse services</button>} />}
              </PageSection>
            )}

            {section === 'bookings' && (
              <PageSection eyebrow="SCHEDULED SERVICE" title="My bookings" description="Booking status and next steps for services you have arranged.">
                {data.bookings.length ? <div className="cm-record-list">{data.bookings.map((booking) => <BookingCard key={booking.id} booking={booking} request={requestById.get(booking.serviceRequestId)} service={data.services.find((item) => item.providerId === booking.providerId && item.categoryId === requestById.get(booking.serviceRequestId)?.categoryId)} payment={paymentByBookingId.get(booking.id)} review={reviewByBookingId.get(booking.id)} paying={payingBookingId === booking.id} reviewing={submittingReviewId === booking.id} onPay={() => void recordPayment(booking)} onReview={(rating, comment) => void submitReview(booking, rating, comment)} />)}</div> : <EmptyState title="No bookings yet" text="When you book a service, its status and payment details will appear here." action={<button className="cm-button cm-button--primary" type="button" onClick={() => showSection('services')}>Find a service</button>} />}
              </PageSection>
            )}

            {section === 'payments' && (
              <PageSection eyebrow="PAYMENT HISTORY" title="Payments" description="Cash/manual payments recorded for your bookings.">
                {data.payments.length ? <div className="cm-record-list">{data.payments.map((payment) => {
                  const booking = data.bookings.find((item) => item.id === payment.bookingId)
                  const request = booking ? requestById.get(booking.serviceRequestId) : undefined
                  return <article className="cm-record" key={payment.id}><div className="cm-record__body"><div className="cm-record__title-row"><h3>Payment #{payment.id}</h3><StatusBadge value={payment.status} /></div><p>{request?.categoryName || 'Service booking'} with {booking?.providerName || 'provider unavailable'}</p><div className="cm-record__meta"><span>Booking #{payment.bookingId}</span><span>{payment.paymentMethod}</span><span>{formatDate(payment.paidAt)}</span></div></div><strong className="cm-amount">{Number(payment.amount).toFixed(2)}</strong></article>
                })}</div> : <EmptyState title="No payments recorded" text="A payment record will appear here after you record payment for a booking." action={<button className="cm-button cm-button--secondary" type="button" onClick={() => showSection('bookings')}>View bookings</button>} />}
              </PageSection>
            )}

            {section === 'reviews' && (
              <PageSection eyebrow="CUSTOMER FEEDBACK" title="Reviews" description="Review a completed booking or revisit feedback you have shared.">
                {eligibleBookings.length > 0 && <div className="cm-section cm-section--inside"><div className="cm-section__heading"><div><p className="cm-eyebrow">READY FOR YOUR FEEDBACK</p><h2>Completed bookings</h2></div></div><div className="cm-record-list">{eligibleBookings.map((booking) => <BookingCard key={booking.id} booking={booking} request={requestById.get(booking.serviceRequestId)} service={data.services.find((item) => item.providerId === booking.providerId && item.categoryId === requestById.get(booking.serviceRequestId)?.categoryId)} payment={paymentByBookingId.get(booking.id)} reviewing={submittingReviewId === booking.id} onReview={(rating, comment) => void submitReview(booking, rating, comment)} />)}</div></div>}
                {data.reviews.length ? <div className="cm-review-list">{data.reviews.map((review) => <ReviewRow key={review.id} review={review} />)}</div> : !eligibleBookings.length ? <EmptyState title="No reviews yet" text="After a booking is completed, you can leave feedback for the provider." action={<button className="cm-button cm-button--secondary" type="button" onClick={() => showSection('bookings')}>View bookings</button>} /> : null}
              </PageSection>
            )}

            {section === 'profile' && (
              <PageSection eyebrow="ACCOUNT" title="Customer profile" description="Your signed-in marketplace account.">
                <div className="cm-profile-panel"><span className="cm-account__initial cm-account__initial--large">{userName.trim().charAt(0).toUpperCase() || 'C'}</span><div><p className="cm-eyebrow">CUSTOMER</p><h2>{userName}</h2><p>{email || 'Email not available'}</p><p className="cm-profile-panel__session">{data.profile || 'Authenticated session active'}</p></div></div>
              </PageSection>
            )}
          </>
        )}
      </main>

      {requestTarget && <RequestDialog service={requestTarget.service} description={requestDescription} location={requestLocation} submitting={submittingRequest} onDescription={setRequestDescription} onLocation={setRequestLocation} onDismiss={() => setRequestTarget(null)} onSubmit={submitRequest} />}
    </div>
  )
}

function Stat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="cm-stat"><span className="cm-stat__value">{value}</span><span className="cm-stat__label">{label}</span><span className="cm-stat__detail">{detail}</span></div>
}

function PageSection({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children: React.ReactNode }) {
  return <section className="cm-page-section"><div className="cm-page-heading"><p className="cm-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>{children}</section>
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="cm-empty"><span className="cm-empty__mark">-</span><h3>{title}</h3><p>{text}</p>{action && <div className="cm-empty__action">{action}</div>}</div>
}

function StatusBadge({ value }: { value: string }) {
  const status = value.toLowerCase().replaceAll('_', '-')
  return <span className={`cm-status cm-status--${status}`}>{titleCase(value)}</span>
}

function OfferingCard({ service, provider, onDetails, onRequest }: {
  service: ProviderService
  provider?: Provider
  onDetails: () => void
  onRequest: () => void
}) {
  return <article className="cm-offer">
    <div className="cm-offer__top"><span className="cm-offer__category">{service.categoryName}</span><StatusBadge value={provider?.available ? 'AVAILABLE' : 'UNAVAILABLE'} /></div>
    <h3>{service.providerName}</h3>
    <p className="cm-offer__description">{service.description || 'Experienced local provider for this service.'}</p>
    <div className="cm-offer__meta"><span>{service.providerLocation || provider?.location || 'Location not listed'}</span><span>{provider?.rating ? `${provider.rating.toFixed(1)} / 5` : 'New provider'}</span></div>
    <div className="cm-offer__bottom"><strong>{Number(service.servicePrice).toFixed(2)}</strong><div className="cm-offer__actions"><button className="cm-text-button" type="button" onClick={onDetails}>Details</button><button className="cm-button cm-button--primary cm-button--small" type="button" onClick={onRequest} disabled={!provider?.available}>Request</button></div></div>
  </article>
}

function ActivityRow({ title, detail, status }: { title: string; detail: string; status: string }) {
  return <div className="cm-activity"><span className="cm-activity__dot" /><div className="cm-activity__content"><strong>{title}</strong><span>{detail}</span></div><StatusBadge value={status} /></div>
}

function RequestCard({ request, booking, onBrowse }: { request: ServiceRequest; booking?: Booking; onBrowse: () => void }) {
  return <article className="cm-record"><div className="cm-record__body"><div className="cm-record__title-row"><h3>{request.categoryName} request <span className="cm-record__id">#{request.id}</span></h3><StatusBadge value={booking?.status || request.status} /></div><p>{request.issueDescription}</p><div className="cm-record__meta"><span>{request.location}</span><span>Created {formatDate(request.createdAt)}</span>{booking && <span>Provider: {booking.providerName}</span>}</div></div>{!booking && <button className="cm-button cm-button--secondary cm-button--small" type="button" onClick={onBrowse}>Find provider</button>}</article>
}

function BookingCard({ booking, request, service, payment, review, paying, reviewing, onPay, onReview }: {
  booking: Booking
  request?: ServiceRequest
  service?: ProviderService
  payment?: Payment
  review?: Review
  paying?: boolean
  reviewing?: boolean
  onPay?: () => void
  onReview?: (rating: number, comment: string) => void
}) {
  return <article className="cm-record cm-record--booking">
    <div className="cm-record__body">
      <div className="cm-record__title-row"><h3>{request?.categoryName || 'Service booking'} <span className="cm-record__id">#{booking.id}</span></h3><StatusBadge value={booking.status} /></div>
      <p>{booking.providerName} | {request?.issueDescription || 'Service request'}</p>
      <div className="cm-record__meta"><span>{booking.providerLocation || request?.location || 'Location not listed'}</span><span>{formatDate(booking.createdAt)}</span><span>{payment ? `Payment ${titleCase(payment.status)}` : 'Payment not recorded'}</span><span>{review ? 'Review submitted' : booking.status === 'COMPLETED' ? 'Review available' : 'Review after completion'}</span></div>
    </div>
    <div className="cm-booking-actions">
      {!payment && service && !['CANCELLED', 'REJECTED'].includes(booking.status) && onPay && <button className="cm-button cm-button--secondary cm-button--small" type="button" onClick={onPay} disabled={paying}>{paying ? 'Recording...' : 'Record cash payment'}</button>}
      {payment && <span className="cm-payment-amount">{Number(payment.amount).toFixed(2)} | {payment.paymentMethod}</span>}
      {booking.status === 'COMPLETED' && !review && onReview && <ReviewComposer busy={reviewing} onSubmit={onReview} />}
      {review && <span className="cm-review-complete">Review submitted | {review.rating}/5</span>}
    </div>
  </article>
}

function ReviewComposer({ busy, onSubmit }: { busy?: boolean; onSubmit: (rating: number, comment: string) => void }) {
  const [rating, setRating] = useState('5')
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = comment.trim()
    if (trimmed.length < 3) {
      setError('Add a short comment before submitting.')
      return
    }
    setError('')
    onSubmit(Number(rating), trimmed)
  }

  return <form className="cm-review-form" onSubmit={submit}>
    <label><span>Rating</span><select value={rating} onChange={(event) => setRating(event.target.value)}>{[5, 4, 3, 2, 1].map((value) => <option value={value} key={value}>{value} / 5</option>)}</select></label>
    <label className="cm-review-form__comment"><span>Comment</span><input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} placeholder="Share your experience" /></label>
    <button className="cm-button cm-button--primary cm-button--small" type="submit" disabled={busy}>{busy ? 'Submitting...' : 'Submit review'}</button>
    {error && <span className="cm-review-form__error" role="alert">{error}</span>}
  </form>
}

function ReviewRow({ review }: { review: Review }) {
  return <article className="cm-review-row"><div className="cm-review-row__rating">{review.rating} / 5</div><div><strong>{review.customerName || 'Customer'} | Booking #{review.bookingId}</strong><p>{review.comment || 'No comment provided.'}</p><span>{formatDate(review.createdAt)}</span></div></article>
}

function RequestDialog({ service, description, location, submitting, onDescription, onLocation, onDismiss, onSubmit }: {
  service: ProviderService
  description: string
  location: string
  submitting: boolean
  onDescription: (value: string) => void
  onLocation: (value: string) => void
  onDismiss: () => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  return <div className="cm-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onDismiss() }}>
    <section className="cm-dialog" role="dialog" aria-modal="true" aria-labelledby="request-dialog-title">
      <div className="cm-dialog__heading"><div><p className="cm-eyebrow">NEW SERVICE REQUEST</p><h2 id="request-dialog-title">Request {service.categoryName}</h2></div><button className="cm-dialog__close" type="button" onClick={onDismiss} disabled={submitting} aria-label="Close request form">x</button></div>
      <p className="cm-dialog__provider">{service.providerName} | {Number(service.servicePrice).toFixed(2)}</p>
      <form className="cm-dialog__form" onSubmit={onSubmit}>
        <label htmlFor="request-description">Describe the work</label>
        <textarea id="request-description" value={description} onChange={(event) => onDescription(event.target.value)} minLength={5} maxLength={500} rows={4} required placeholder="What needs attention?" />
        <label htmlFor="request-location">Service location</label>
        <input id="request-location" value={location} onChange={(event) => onLocation(event.target.value)} required placeholder="Area, street, or neighborhood" />
        <p className="cm-dialog__note">Submitting creates a service request and attempts to confirm a booking with this provider. Payment remains cash/manual.</p>
        <div className="cm-dialog__actions"><button className="cm-button cm-button--secondary" type="button" onClick={onDismiss} disabled={submitting}>Cancel</button><button className="cm-button cm-button--primary" type="submit" disabled={submitting}>{submitting ? 'Sending request...' : 'Request and book'}</button></div>
      </form>
    </section>
  </div>
}

export default CustomerMarketplace