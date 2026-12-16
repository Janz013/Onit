import { Route, Routes } from 'react-router-dom'
import SiteLayout from './components/layout/SiteLayout'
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

        {/* Built in later phases: auth (5), booking wizard and tracking (6). */}
        <Route path="login" element={<ComingSoonPage title="Log in" />} />
        <Route path="register" element={<ComingSoonPage title="Create an account" />} />
        <Route path="book/:slug" element={<ComingSoonPage title="Reserve your tour" />} />
        <Route path="track" element={<ComingSoonPage title="Track your reservation" />} />

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
