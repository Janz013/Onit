import { Link } from 'react-router-dom'
import { CalendarDays, Clock, MapPin } from 'lucide-react'
import Photo from '../ui/Photo'
import StarRating from '../ui/StarRating'
import { duration, formatDate, peso } from '../../lib/format'

export default function TourCard({ tour, index = 0 }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={`/tours/${tour.slug}`} className="relative block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden>
        <Photo src={tour.coverImageUrl} alt="" variant={index} width={640} className="h-full w-full transition duration-500 group-hover:scale-105" />
        {tour.isFeatured && (
          <span className="absolute left-3 top-3 rounded-full bg-accent-600 px-3 py-1 text-xs font-semibold text-white shadow">Featured</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-5">
        {tour.destination && (
          <p className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-sea-600">
            <MapPin size={14} aria-hidden /> {tour.destination.name}
          </p>
        )}
        <h3 className="text-lg font-bold leading-snug">
          <Link to={`/tours/${tour.slug}`} className="hover:text-sea-600 focus-visible:underline">
            {tour.title}
          </Link>
        </h3>
        {tour.rating?.count > 0 && <StarRating value={tour.rating.average} count={tour.rating.count} size={14} className="mt-1" />}
        <p className="mt-2 line-clamp-3 text-sm text-slate-600">{tour.shortDescription}</p>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
          <li className="flex items-center gap-1">
            <Clock size={14} aria-hidden /> {duration(tour.durationDays, tour.durationNights)}
          </li>
          <li className="flex items-center gap-1">
            <CalendarDays size={14} aria-hidden />
            {tour.nextDeparture ? `Next: ${formatDate(tour.nextDeparture, { month: 'short', day: 'numeric' })}` : 'No open dates'}
          </li>
        </ul>
        <div className="mt-auto flex items-end justify-between border-t border-slate-100 pt-4">
          <p>
            <span className="block text-xs text-slate-500">From</span>
            <span className="font-display text-xl font-bold text-brand-700">{peso(tour.price)}</span>
            <span className="text-xs text-slate-500"> / person</span>
          </p>
          <Link
            to={`/tours/${tour.slug}`}
            className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800"
            aria-label={`View ${tour.title}`}
          >
            View tour
          </Link>
        </div>
      </div>
    </article>
  )
}
