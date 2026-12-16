import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import SiteLayout from './components/layout/SiteLayout'
import { GuestOnly, RequireAuth } from './components/auth/RouteGuards'
import HomePage from './pages/public/HomePage'
import AboutPage from './pages/public/AboutPage'
import ToursPage from './pages/public/ToursPage'
import TourDetailPage from './pages/public/TourDetailPage'
import DestinationsPage from './pages/public/DestinationsPage'
import DestinationDetailPage from './pages/public/DestinationDetailPage'
import GalleryPage from './pages/public/GalleryPage'
import ContactPage from './pages/public/ContactPage'
import NotFoundPage from './pages/public/NotFoundPage'
import ComingSoonPage from './pages/public/ComingSoonPage'
import BookingWizardPage from './pages/booking/BookingWizardPage'
import FindReservationPage from './pages/booking/FindReservationPage'
import TrackReservationPage from './pages/booking/TrackReservationPage'
import LoginPage from './pages/auth/LoginPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'
import ProfilePage from './pages/admin/ProfilePage'

const STAFF = ['ADMIN', 'STAFF']

/** Old /login links (bookmarks) go to the staff login, keeping ?next=. */
function LegacyLogin() {
  const { search } = useLocation()
  return <Navigate to={`/admin/login${search}`} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="tours" element={<ToursPage />} />
        <Route path="tours/:slug" element={<TourDetailPage />} />
        <Route path="destinations" element={<DestinationsPage />} />
        <Route path="destinations/:slug" element={<DestinationDetailPage />} />
        <Route path="gallery" element={<GalleryPage />} />
        <Route path="contact" element={<ContactPage />} />

        {/* Reservations: no account needed (paths match the links in emails). */}
        <Route path="book/:slug" element={<BookingWizardPage />} />
        <Route path="bookings/track" element={<FindReservationPage />} />
        <Route path="bookings/track/:referenceNo" element={<TrackReservationPage />} />

        {/* Staff login (travelers never log in). */}
        <Route element={<GuestOnly />}>
          <Route path="admin/login" element={<LoginPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="login" element={<LegacyLogin />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />

        {/* Admin area (Phase 7 adds the dashboard itself). */}
        <Route path="admin/profile" element={<RequireAuth roles={STAFF}><ProfilePage /></RequireAuth>} />
        <Route path="admin/*" element={<RequireAuth roles={STAFF}><ComingSoonPage title="Admin dashboard" /></RequireAuth>} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
