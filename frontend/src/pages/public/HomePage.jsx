import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, BadgeCheck, CalendarCheck, CalendarDays, ClipboardList, Search, Wallet, MapPin, ShieldCheck } from 'lucide-react'
import Container from '../../components/ui/Container'
import SectionHeading from '../../components/ui/SectionHeading'
import Button from '../../components/ui/Button'
import HeroScenery from '../../components/ui/HeroScenery'
import HeroPhotoStack from '../../components/home/HeroPhotoStack'
import { CardSkeletons, ErrorState } from '../../components/ui/States'
import TourCard from '../../components/catalogue/TourCard'
import DestinationCard from '../../components/catalogue/DestinationCard'
import ReviewCard from '../../components/catalogue/ReviewCard'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import { addDaysYmd, todayYmd } from '../../lib/dates'

const STEPS = [
  { icon: Search, title: 'Choose a tour', text: 'Browse our packages and pick a departure date with open seats.' },
  { icon: ClipboardList, title: 'Reserve online', text: 'Enter your traveler details. No payment is taken on the website.' },
  { icon: CalendarCheck, title: 'We confirm', text: 'Our team reviews your reservation and emails you the confirmation.' },
  { icon: Wallet, title: 'Pay us directly', text: 'Pay by cash, GCash, Maya or bank transfer, then enjoy your trip.' },
]

function HeroSearch({ destinations }) {
  const navigate = useNavigate()
  const [destination, setDestination] = useState('')
  const [date, setDate] = useState('')
  const minDate = addDaysYmd(todayYmd(), 1)

  const submit = (e) => {
    e.preventDefault()
    const params = new URLSearchParams()
    if (destination) params.set('destination', destination)
    if (date) params.set('date', date)
    navigate(`/tours${params.size ? `?${params}` : ''}`)
  }

  return (
    <form onSubmit={submit} className="mt-8 grid gap-3 rounded-2xl bg-white p-3 shadow-xl sm:grid-cols-[1fr_1fr_auto] sm:p-4" aria-label="Find a tour">
      <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 focus-within:border-sea-400">
        <MapPin size={18} className="shrink-0 text-sea-600" aria-hidden />
        <span className="sr-only">Destination</span>
        <select value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full bg-transparent py-1 text-sm text-slate-700 outline-none">
          <option value="">All destinations</option>
          {destinations?.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 focus-within:border-sea-400">
        <CalendarDays size={18} className="shrink-0 text-sea-600" aria-hidden />
        <span className="sr-only">Travel date</span>
        <input type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} className="w-full bg-transparent py-1 text-sm text-slate-700 outline-none" />
      </label>
      <Button type="submit" size="lg">
        <Search size={18} aria-hidden /> Find tours
      </Button>
    </form>
  )
}

export default function HomePage() {
  usePageTitle()
  const { data, loading, error, reload } = useApi('/home')
  const about = data?.settings?.about
  const why = about?.whyChooseUs?.length ? about.whyChooseUs : []
  const tours = data?.featuredTours?.length ? data.featuredTours : data?.popularTours
  const heroPhotos = [
    ...(data?.settings?.homepage?.heroImages ?? []).map((h) => (typeof h === 'string' ? h : h?.url)),
    ...(data?.featuredTours ?? []).map((t) => t.coverImageUrl),
    ...(data?.popularTours ?? []).map((t) => t.coverImageUrl),
    ...(data?.featuredDestinations ?? []).map((d) => d.coverImageUrl),
  ]

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-900">
        <HeroScenery className="absolute inset-0 h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-r from-brand-950/85 via-brand-900/65 to-brand-900/40 sm:via-brand-900/55 sm:to-transparent" />
        <Container className="relative flex items-center justify-between gap-10 py-20 sm:py-28 lg:py-36">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-sea-200 ring-1 ring-white/20">
              <BadgeCheck size={16} aria-hidden /> Puerto Princesa, Palawan
            </p>
            <h1 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
              Discover Palawan with <span className="text-sea-300">On-It</span>
            </h1>
            <p className="mt-5 text-lg text-brand-100">
              Day tours to the Underground River and beyond, with licensed guides, hotel pick-up and fees included. Reserve your seats online in minutes.
            </p>
            <HeroSearch destinations={data?.featuredDestinations} />
          </div>
          <HeroPhotoStack photos={heroPhotos} className="hidden shrink-0 xl:block" />
        </Container>
      </section>

      {error ? (
        <Container className="py-16">
          <ErrorState error={error} onRetry={reload} />
        </Container>
      ) : (
        <>
          {/* Tours */}
          <section className="py-16 sm:py-20">
            <Container>
              <SectionHeading
                eyebrow="Tour packages"
                title="Popular tours"
                subtitle="Hand-picked trips with everything you need already included."
                action={
                  <Button to="/tours" variant="outline">
                    All tours <ArrowRight size={16} aria-hidden />
                  </Button>
                }
              />
              {loading ? (
                <CardSkeletons />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {tours?.map((t, i) => <TourCard key={t.id} tour={t} index={i} />)}
                </div>
              )}
            </Container>
          </section>

          {/* Why choose us */}
          {why.length > 0 && (
            <section className="bg-white/60 py-16 sm:py-20">
              <Container>
                <SectionHeading eyebrow="Why On-It Palawan" title="Travel with a local team you can trust" align="center" />
                <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {why.map((item) => (
                    <li key={item} className="rounded-2xl bg-sea-50 p-6 ring-1 ring-sea-100">
                      <ShieldCheck className="mb-3 text-sea-600" aria-hidden />
                      <p className="font-semibold text-brand-700">{item}</p>
                    </li>
                  ))}
                </ul>
              </Container>
            </section>
          )}

          {/* Destinations */}
          {(loading || data?.featuredDestinations?.length > 0) && (
            <section className="py-16 sm:py-20">
              <Container>
                <SectionHeading
                  eyebrow="Destinations"
                  title="Where we go"
                  action={
                    <Button to="/destinations" variant="outline">
                      All destinations <ArrowRight size={16} aria-hidden />
                    </Button>
                  }
                />
                {loading ? (
                  <CardSkeletons />
                ) : (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {data.featuredDestinations.map((d, i) => <DestinationCard key={d.id} destination={d} index={i} />)}
                  </div>
                )}
              </Container>
            </section>
          )}

          {/* How it works */}
          <section className="bg-brand-800 py-16 text-white sm:py-20">
            <Container>
              <div className="mb-10 text-center">
                <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-sea-300">How booking works</p>
                <h2 className="text-2xl font-bold text-white sm:text-3xl">Reserve now, pay us directly</h2>
                <p className="mx-auto mt-3 max-w-2xl text-brand-100">No card or e-wallet checkout on the website. Your seats are held while we review your reservation.</p>
              </div>
              <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {STEPS.map((s, i) => (
                  <li key={s.title} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                    <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-sea-400 text-brand-900">
                      <s.icon size={20} aria-hidden />
                    </span>
                    <p className="font-display font-semibold text-white">
                      {i + 1}. {s.title}
                    </p>
                    <p className="mt-2 text-sm text-brand-100">{s.text}</p>
                  </li>
                ))}
              </ol>
            </Container>
          </section>

          {/* Testimonials */}
          {data?.testimonials?.length > 0 && (
            <section className="py-16 sm:py-20">
              <Container>
                <SectionHeading eyebrow="Testimonials" title="What our guests say" align="center" />
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {data.testimonials.map((r) => (
                    <ReviewCard key={r.id} review={r} />
                  ))}
                </div>
              </Container>
            </section>
          )}

          {/* CTA */}
          <section className="py-16 sm:py-20">
            <Container>
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sea-500 to-brand-700 px-6 py-12 text-center text-white sm:px-12">
                <h2 className="text-2xl font-bold text-white sm:text-3xl">Ready for the Underground River?</h2>
                <p className="mx-auto mt-3 max-w-xl text-sea-50">Pick a date, reserve your seats, and we will take care of the rest.</p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Button to="/tours" variant="light" size="lg">
                    Browse tours
                  </Button>
                  <Button to="/contact" variant="navy" size="lg">
                    Ask a question
                  </Button>
                </div>
              </div>
            </Container>
          </section>
        </>
      )}
    </>
  )
}
