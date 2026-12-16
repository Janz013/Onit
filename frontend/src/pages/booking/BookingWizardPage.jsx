import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { CalendarDays, ChevronLeft, ChevronRight, Minus, Plus, ShieldCheck, Users } from 'lucide-react'
import api from '../../lib/api'
import Container from '../../components/ui/Container'
import Photo from '../../components/ui/Photo'
import { Field, FormAlert } from '../../components/ui/Form'
import { inputCls } from '../../components/ui/inputCls'
import { ErrorState, Loading } from '../../components/ui/States'
import Stepper from '../../components/booking/Stepper'
import CancellationPolicy from '../../components/booking/CancellationPolicy'
import NotFoundPage from '../public/NotFoundPage'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import { formatDate, formatLongDate, formatTime, lines, peso } from '../../lib/format'
import { todayYmd } from '../../lib/dates'
import { EMAIL_RULES, PHONE_PATTERN } from '../../lib/formErrors'
import { GUEST_TYPES } from '../../lib/bookingStatus'
import { clearDraft, emptyTraveler, loadDraft, newIdempotencyKey, resizeTravelers, saveDraft } from '../../lib/bookingDraft'
import { saveToken } from '../../lib/trackingToken'

const STEPS = ['Date', 'Travelers', 'Contact', 'Traveler details', 'Review', 'Confirmation']
const [DATE, COUNT, CONTACT, DETAILS, REVIEW] = [0, 1, 2, 3, 4]

const initialValues = () => ({
  scheduleId: null,
  numTravelers: 1,
  contact: { name: '', email: '', phone: '' },
  leadIsContact: true,
  travelers: [emptyTraveler()],
  specialRequests: '',
  agree: false,
})

/** "travelers[0].fullName" (express-validator) → "travelers.0.fullName" (react-hook-form). */
const toFormPath = (field) => String(field).replace(/\[(\d+)\]/g, '.$1')

function stepOfField(path) {
  if (path.startsWith('scheduleId')) return DATE
  if (path.startsWith('numTravelers')) return COUNT
  if (path.startsWith('contact') || path.startsWith('specialRequests')) return CONTACT
  if (path.startsWith('travelers')) return DETAILS
  return REVIEW
}

/** Which fields each step checks before moving on. */
function fieldsOfStep(step, numTravelers) {
  if (step === DATE) return ['scheduleId']
  if (step === COUNT) return ['numTravelers']
  if (step === CONTACT) return ['contact.name', 'contact.email', 'contact.phone', 'specialRequests']
  if (step === DETAILS) return Array.from({ length: numTravelers }, (_, i) => `travelers.${i}`)
  return ['agree']
}

function Summary({ tour, schedule, numTravelers }) {
  const price = schedule?.price ?? tour.price
  return (
    <aside className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200" aria-label="Reservation summary">
      <div className="aspect-[16/9] bg-slate-200">
        <Photo src={tour.coverImageUrl} alt="" width={600} variant={tour.id} className="h-full w-full" />
      </div>
      <div className="space-y-3 p-5 text-sm">
        <p className="font-display text-lg font-bold text-brand-700">{tour.title}</p>
        <p className="flex items-center gap-2 text-slate-600">
          <CalendarDays size={16} aria-hidden />
          {schedule ? `${formatLongDate(schedule.departureDate)}${schedule.departureTime ? ` · ${formatTime(schedule.departureTime)}` : ''}` : 'Choose a date'}
        </p>
        <p className="flex items-center gap-2 text-slate-600">
          <Users size={16} aria-hidden /> {numTravelers} traveler{numTravelers === 1 ? '' : 's'} × {peso(price)}
        </p>
        <div className="flex items-baseline justify-between border-t border-slate-100 pt-3">
          <span className="font-semibold text-slate-700">Estimated total</span>
          <span className="font-display text-2xl font-bold text-brand-700" data-testid="summary-total">
            {peso(Number(price) * numTravelers)}
          </span>
        </div>
        <p className="flex items-start gap-2 rounded-lg bg-sea-50 p-3 text-xs text-sea-900">
          <ShieldCheck size={16} className="shrink-0" aria-hidden /> No payment on this website. We confirm your reservation first, then you pay us directly.
        </p>
      </div>
    </aside>
  )
}

function StepDate({ schedules, errors, selectedId, onPick }) {
  return (
    <fieldset>
      <legend className="sr-only">Departure date</legend>
      {schedules.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-4 text-slate-600">
          No open departure dates right now.{' '}
          <Link to="/contact" className="font-semibold text-sea-700 underline">
            Contact us
          </Link>{' '}
          for upcoming schedules.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {schedules.map((s) => {
            const checked = selectedId === s.id
            return (
              <label
                key={s.id}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 transition has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-slate-50 has-[:disabled]:opacity-60 ${
                  checked ? 'border-sea-500 bg-sea-50 ring-2 ring-sea-200' : 'border-slate-200 hover:border-sea-300'
                }`}
              >
                <span>
                  <span className="block font-semibold text-brand-700">{formatDate(s.departureDate, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}</span>
                  <span className="block text-xs text-slate-500">
                    {s.departureTime && `Pick-up from ${formatTime(s.departureTime)} · `}
                    {peso(s.price)} per person
                  </span>
                  <span className={`block text-xs font-medium ${s.isFull ? 'text-accent-700' : s.availableSlots <= 5 ? 'text-amber-700' : 'text-sea-700'}`}>
                    {s.isFull ? 'Fully booked' : `${s.availableSlots} seat${s.availableSlots === 1 ? '' : 's'} left`}
                  </span>
                </span>
                <input type="radio" name="scheduleId" value={s.id} disabled={s.isFull} checked={checked} className="h-5 w-5 accent-sea-600" onChange={() => onPick(s.id)} />
              </label>
            )
          })}
        </div>
      )}
      {errors.scheduleId && (
        <p className="mt-3 text-sm text-accent-700" role="alert">
          {errors.scheduleId.message}
        </p>
      )}
    </fieldset>
  )
}

function StepCount({ register, errors, min, max, value, setCount, schedule }) {
  return (
    <div>
      <Field label="How many travelers?" htmlFor="numTravelers" error={errors.numTravelers?.message} hint={`Between ${min} and ${max} per reservation${schedule ? `; ${schedule.availableSlots} seat${schedule.availableSlots === 1 ? '' : 's'} left on this date` : ''}.`}>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setCount(value - 1)} disabled={value <= min} aria-label="Remove a traveler" className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-brand-700 hover:bg-slate-50 disabled:opacity-40">
            <Minus size={18} aria-hidden />
          </button>
          <input
            id="numTravelers"
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            className={`${inputCls(errors.numTravelers)} w-24 text-center text-lg font-semibold`}
            aria-invalid={errors.numTravelers ? true : undefined}
            {...register('numTravelers', {
              valueAsNumber: true,
              required: 'Please enter the number of travelers',
              validate: (v) => {
                if (!Number.isInteger(v)) return 'Please enter a whole number'
                if (v < min) return `This tour needs at least ${min} traveler${min === 1 ? '' : 's'}`
                if (v > max) return schedule && v > schedule.availableSlots ? `Only ${schedule.availableSlots} seat${schedule.availableSlots === 1 ? '' : 's'} left on this date` : `At most ${max} travelers per reservation`
                return true
              },
            })}
          />
          <button type="button" onClick={() => setCount(value + 1)} disabled={value >= max} aria-label="Add a traveler" className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-brand-700 hover:bg-slate-50 disabled:opacity-40">
            <Plus size={18} aria-hidden />
          </button>
        </div>
      </Field>
      <p className="mt-4 text-sm text-slate-600">Count everyone joining, including children and infants. Need a bigger group? Make another reservation or contact us.</p>
    </div>
  )
}

function StepContact({ register, errors }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">We send your confirmation and your private tracking link to this email. No account or password needed.</p>
      <Field label="Full name" htmlFor="contact-name" error={errors.contact?.name?.message}>
        <input id="contact-name" autoComplete="name" className={inputCls(errors.contact?.name)} aria-invalid={errors.contact?.name ? true : undefined} {...register('contact.name', { required: 'Please enter your full name', maxLength: { value: 200, message: 'Use 200 characters or fewer' }, validate: (v) => v.trim().length > 0 || 'Please enter your full name' })} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email" htmlFor="contact-email" error={errors.contact?.email?.message}>
          <input id="contact-email" type="email" autoComplete="email" className={inputCls(errors.contact?.email)} aria-invalid={errors.contact?.email ? true : undefined} {...register('contact.email', EMAIL_RULES)} />
        </Field>
        <Field label="Mobile number" htmlFor="contact-phone" error={errors.contact?.phone?.message} hint="For example 0917 123 4567. We may text or call about pick-up.">
          <input id="contact-phone" type="tel" autoComplete="tel" className={inputCls(errors.contact?.phone)} aria-invalid={errors.contact?.phone ? true : undefined} {...register('contact.phone', { required: 'Please enter your mobile number', pattern: PHONE_PATTERN })} />
        </Field>
      </div>
      <Field label="Special requests" htmlFor="specialRequests" optional error={errors.specialRequests?.message} hint="Hotel for pick-up, dietary needs, mobility assistance…">
        <textarea id="specialRequests" rows={3} className={inputCls(errors.specialRequests)} {...register('specialRequests', { maxLength: { value: 1000, message: 'Use 1000 characters or fewer' } })} />
      </Field>
    </div>
  )
}

function StepDetails({ fields, register, errors, leadIsContact, requirements }) {
  const today = todayYmd()
  return (
    <div className="space-y-5">
      {requirements.length > 0 && (
        <div className="rounded-xl bg-brand-50 p-4 text-sm text-brand-900">
          <p className="font-semibold">Travel requirements</p>
          <ul className="mt-1 list-disc pl-5">
            {requirements.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
      )}
      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" className="h-4 w-4 accent-sea-600" {...register('leadIsContact')} /> I am also joining this tour (use my name for traveler 1)
      </label>
      {fields.map((f, i) => {
        const e = errors.travelers?.[i] ?? {}
        const id = (k) => `t${i}-${k}`
        return (
          <fieldset key={f.id} className="rounded-xl border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-brand-700">
              Traveler {i + 1}
              {i === 0 && ' (lead)'}
            </legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Full name (as on ID)" htmlFor={id('name')} error={e.fullName?.message}>
                  <input
                    id={id('name')}
                    readOnly={i === 0 && leadIsContact}
                    className={`${inputCls(e.fullName)} read-only:bg-slate-50`}
                    aria-invalid={e.fullName ? true : undefined}
                    {...register(`travelers.${i}.fullName`, { required: 'Please enter the traveler’s full name', maxLength: { value: 200, message: 'Use 200 characters or fewer' }, validate: (v) => v.trim().length > 0 || 'Please enter the traveler’s full name' })}
                  />
                </Field>
              </div>
              <Field label="Guest type" htmlFor={id('type')}>
                <select id={id('type')} className={inputCls(false)} {...register(`travelers.${i}.guestType`)}>
                  {GUEST_TYPES.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Birth date" htmlFor={id('birth')} optional error={e.birthDate?.message}>
                <input id={id('birth')} type="date" max={today} className={inputCls(e.birthDate)} aria-invalid={e.birthDate ? true : undefined} {...register(`travelers.${i}.birthDate`, { validate: (v) => !v || v <= today || 'Birth date cannot be in the future' })} />
              </Field>
              <Field label="Nationality" htmlFor={id('nat')} optional error={e.nationality?.message}>
                <input id={id('nat')} className={inputCls(e.nationality)} {...register(`travelers.${i}.nationality`, { maxLength: { value: 100, message: 'Use 100 characters or fewer' } })} />
              </Field>
              <Field label="Sex" htmlFor={id('gender')} optional>
                <select id={id('gender')} className={inputCls(false)} {...register(`travelers.${i}.gender`)}>
                  <option value="">Prefer not to say</option>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </Field>
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="text-sm font-medium text-slate-800">{children}</dd>
    </div>
  )
}

function ReviewSection({ title, step, goTo, children }) {
  return (
    <section>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-brand-700">{title}</h3>
        <button type="button" onClick={() => goTo(step)} className="text-sm font-semibold text-sea-700 hover:underline" aria-label={`Edit ${title.toLowerCase()}`}>
          Edit
        </button>
      </div>
      {children}
    </section>
  )
}

function StepReview({ values, tour, schedule, register, errors, goTo }) {
  const price = schedule?.price ?? tour.price
  return (
    <div className="space-y-6">
      <ReviewSection title="Trip" step={DATE} goTo={goTo}>
        <dl className="divide-y divide-slate-100">
          <Row label="Tour">{tour.title}</Row>
          <Row label="Date">
            {formatLongDate(schedule?.departureDate)}
            {schedule?.departureTime && ` · pick-up from ${formatTime(schedule.departureTime)}`}
          </Row>
          {tour.meetingPoint && <Row label="Meeting point">{tour.meetingPoint}</Row>}
          <Row label="Travelers">
            {values.numTravelers} × {peso(price)} = <strong>{peso(Number(price) * values.numTravelers)}</strong>
          </Row>
        </dl>
      </ReviewSection>
      <ReviewSection title="Contact" step={CONTACT} goTo={goTo}>
        <dl className="divide-y divide-slate-100">
          <Row label="Name">{values.contact.name}</Row>
          <Row label="Email">{values.contact.email}</Row>
          <Row label="Mobile">{values.contact.phone}</Row>
          {values.specialRequests?.trim() && <Row label="Special requests">{values.specialRequests}</Row>}
        </dl>
      </ReviewSection>
      <ReviewSection title="Travelers" step={DETAILS} goTo={goTo}>
        <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
          {values.travelers.slice(0, values.numTravelers).map((t, i) => (
            <li key={i}>
              <span className="font-medium">{t.fullName}</span>{' '}
              <span className="text-slate-500">
                · {GUEST_TYPES.find((g) => g.value === t.guestType)?.label}
                {t.birthDate && ` · born ${formatDate(t.birthDate)}`}
                {t.nationality && ` · ${t.nationality}`}
              </span>
            </li>
          ))}
        </ol>
      </ReviewSection>
      <CancellationPolicy cutoffDays={tour.cancellationCutoffDays} />
      <div>
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-sea-600" aria-invalid={errors.agree ? true : undefined} {...register('agree', { validate: (v) => v || 'Please confirm that you agree to the cancellation and refund policy' })} />
          <span>I have checked the details above and I agree to the cancellation and refund policy.</span>
        </label>
        {errors.agree && (
          <p className="mt-1 text-sm text-accent-700" role="alert">
            {errors.agree.message}
          </p>
        )}
      </div>
    </div>
  )
}

const STEP_TITLES = {
  [DATE]: 'Choose your departure date',
  [COUNT]: 'How many are travelling?',
  [CONTACT]: 'Your contact details',
  [DETAILS]: 'Who is travelling?',
  [REVIEW]: 'Review and send your reservation',
}

export default function BookingWizardPage() {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { data: tour, loading, error, reload } = useApi(`/tours/${encodeURIComponent(slug)}`)
  usePageTitle(tour ? `Reserve: ${tour.title}` : 'Reserve your tour')

  // Restore an unfinished reservation from this tab, if any. ?schedule= (from the tour page) wins.
  const [draft] = useState(() => loadDraft(slug))
  const requestedSchedule = Number(searchParams.get('schedule')) || null
  const [stepState, setStep] = useState(() => (draft && (!requestedSchedule || requestedSchedule === draft.values?.scheduleId) ? Math.min(draft.step ?? 0, REVIEW) : 0))
  const [idempotencyKey, setIdempotencyKey] = useState(() => draft?.idempotencyKey || newIdempotencyKey())
  const headingRef = useRef(null)
  const firstRender = useRef(true)

  const form = useForm({
    mode: 'onTouched',
    defaultValues: { ...initialValues(), ...draft?.values, ...(requestedSchedule && { scheduleId: requestedSchedule }), agree: false },
  })
  const { register, control, handleSubmit, trigger, setValue, getValues, setError, clearErrors, formState } = form
  const { errors, isSubmitting } = formState
  const { fields, replace } = useFieldArray({ control, name: 'travelers' })
  const values = useWatch({ control })

  const schedules = useMemo(() => tour?.schedules ?? [], [tour])
  const schedule = schedules.find((s) => s.id === values.scheduleId) ?? null
  const minTravelers = Math.max(1, tour?.minTravelers ?? 1)
  // A restored draft may point at a date that has since filled up or closed: start again from the date.
  const step = stepState > DATE && (!schedule || schedule.isFull) && tour ? DATE : stepState
  const maxTravelers = Math.max(minTravelers, Math.min(tour?.maxTravelersPerBooking ?? 50, 50, schedule?.availableSlots ?? 50))

  // Save progress (this tab only) so a refresh does not lose what was typed.
  useEffect(() => {
    if (!tour) return
    const rest = { ...values }
    delete rest.agree
    saveDraft(slug, { values: rest, step, idempotencyKey })
  }, [values, step, slug, tour, idempotencyKey])

  // Keep traveler 1's name in step with the contact name while "I am also joining" is ticked.
  useEffect(() => {
    if (values.leadIsContact && values.contact?.name !== undefined && values.travelers?.[0]?.fullName !== values.contact.name) {
      setValue('travelers.0.fullName', values.contact.name, { shouldValidate: Boolean(formState.submitCount) })
    }
  }, [values.leadIsContact, values.contact?.name, values.travelers, setValue, formState.submitCount])

  // Move focus to the step heading for keyboard and screen reader users.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
    window.scrollTo?.({ top: 0, behavior: 'smooth' })
  }, [step])

  if (loading) return <Loading className="min-h-[60vh]" />
  if (error?.status === 404) return <NotFoundPage what="tour" />
  if (error) {
    return (
      <Container className="py-20">
        <ErrorState error={error} onRetry={reload} />
      </Container>
    )
  }
  if (!tour) return null

  const goTo = (s) => {
    clearErrors('root')
    setStep(s)
  }

  const pickSchedule = (id) => {
    setValue('scheduleId', id, { shouldValidate: true })
    const s = schedules.find((x) => x.id === id)
    if (s && getValues('numTravelers') > s.availableSlots) setValue('numTravelers', Math.max(minTravelers, s.availableSlots))
  }

  const setCount = (n) => setValue('numTravelers', Math.min(maxTravelers, Math.max(minTravelers, n)), { shouldValidate: true })

  const next = async () => {
    clearErrors('root')
    if (step === DATE) {
      const s = schedules.find((x) => x.id === getValues('scheduleId'))
      if (!s || s.isFull) {
        setError('scheduleId', { type: 'manual', message: s?.isFull ? 'This date is fully booked. Please choose another date.' : 'Please choose a departure date' })
        return
      }
    }
    const ok = await trigger(fieldsOfStep(step, getValues('numTravelers')))
    if (!ok) return
    if (step === COUNT) replace(resizeTravelers(getValues('travelers'), getValues('numTravelers')))
    goTo(step + 1)
  }

  const onSubmit = async (v) => {
    const travelers = v.travelers.slice(0, v.numTravelers).map((t, i) => ({
      fullName: (i === 0 && v.leadIsContact ? v.contact.name : t.fullName).trim(),
      guestType: t.guestType || 'ADULT',
      ...(t.birthDate && { birthDate: t.birthDate }),
      ...(t.nationality?.trim() && { nationality: t.nationality.trim() }),
      ...(t.gender && { gender: t.gender }),
    }))
    const body = {
      scheduleId: v.scheduleId,
      numTravelers: v.numTravelers,
      travelers,
      contact: { name: v.contact.name.trim(), email: v.contact.email.trim(), phone: v.contact.phone.trim() },
      ...(v.specialRequests?.trim() && { specialRequests: v.specialRequests.trim() }),
    }
    try {
      const res = await api.post('/bookings', body, { headers: { 'Idempotency-Key': idempotencyKey } })
      const { booking, guestAccessToken } = res.data.data
      saveToken(booking.referenceNo, guestAccessToken)
      clearDraft(slug)
      navigate(`/bookings/track/${booking.referenceNo}`, { replace: true, state: { justBooked: true } })
    } catch (err) {
      handleSubmitError(err)
    }
  }

  function handleSubmitError(err) {
    if (!err.status) {
      // The request may or may not have reached us. Re-sending is safe: the same Idempotency-Key
      // returns the same reservation instead of creating a second one.
      setError('root', { type: 'server', message: 'Could not reach the server. Check your connection and press “Send reservation” again. You will not be booked twice.' })
      return
    }
    if (err.status === 429) {
      setError('root', { type: 'server', message: err.message || 'Too many attempts. Please wait a few minutes and try again.' })
      return
    }
    const fieldErrors = (Array.isArray(err.errors) ? err.errors : []).filter((e) => e?.field && e.field !== 'idempotency-key')
    if (err.status === 422 && fieldErrors.length) {
      for (const e of fieldErrors) setError(toFormPath(e.field), { type: 'server', message: e.message })
      const target = Math.min(...fieldErrors.map((e) => stepOfField(toFormPath(e.field))))
      setStep(target)
      setError('root', { type: 'server', message: err.message || 'Please check the highlighted fields.' })
      return
    }
    if (err.status === 409 && /already used/i.test(err.message)) {
      // The key was used with another email (e.g. contact changed after a lost response): start a new request.
      setIdempotencyKey(newIdempotencyKey())
      setError('root', { type: 'server', message: 'Your details changed since the last attempt. Please press “Send reservation” again.' })
      return
    }
    if (err.status === 409 || err.status === 404) {
      // Seats ran out, the date closed or passed. Show fresh availability and go back to the date step.
      reload()
      setStep(DATE)
      const advice = /please/i.test(err.message) ? '' : '. Please choose another date or fewer travelers.'
      setError('root', { type: 'server', message: `${err.message}${advice}` })
      return
    }
    setError('root', { type: 'server', message: err.message || 'Something went wrong. Please try again.' })
  }

  const onContinue = (e) => {
    e.preventDefault()
    next()
  }

  const requirements = lines(tour.travelRequirements)

  return (
    <div className="bg-slate-50">
      <Container className="py-8 sm:py-12">
        <Link to={`/tours/${tour.slug}`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-sea-700 hover:underline">
          <ChevronLeft size={16} aria-hidden /> Back to tour
        </Link>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Reserve: {tour.title}</h1>
        <p className="mt-1 text-sm text-slate-600">No account needed. It takes about 3 minutes.</p>
        <div className="mt-6">
          <Stepper steps={STEPS} current={step} />
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
          <form onSubmit={step === REVIEW ? handleSubmit(onSubmit) : onContinue} noValidate className="rounded-2xl bg-white p-6 ring-1 ring-slate-200 sm:p-8">
            <h2 ref={headingRef} tabIndex={-1} className="mb-5 text-xl font-bold outline-none">
              {STEP_TITLES[step]}
            </h2>
            <div className="mb-5">
              <FormAlert>{errors.root?.message}</FormAlert>
            </div>

            {step === DATE && <StepDate schedules={schedules} errors={errors} selectedId={values.scheduleId} onPick={pickSchedule} />}
            {step === COUNT && <StepCount register={register} errors={errors} min={minTravelers} max={maxTravelers} value={values.numTravelers} setCount={setCount} schedule={schedule} />}
            {step === CONTACT && <StepContact register={register} errors={errors} />}
            {step === DETAILS && <StepDetails fields={fields} register={register} errors={errors} leadIsContact={values.leadIsContact} requirements={requirements} />}
            {step === REVIEW && <StepReview values={values} tour={tour} schedule={schedule} register={register} errors={errors} goTo={goTo} />}

            <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-6">
              {step > DATE ? (
                <button type="button" onClick={() => goTo(step - 1)} className="inline-flex items-center gap-1 rounded-lg px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  <ChevronLeft size={16} aria-hidden /> Back
                </button>
              ) : (
                <span />
              )}
              {step < REVIEW ? (
                <button type="submit" disabled={step === DATE && schedules.length === 0} className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50">
                  Continue <ChevronRight size={16} aria-hidden />
                </button>
              ) : (
                <button type="submit" disabled={isSubmitting} className="rounded-lg bg-accent-600 px-6 py-3 font-semibold text-white hover:bg-accent-700 disabled:opacity-60">
                  {isSubmitting ? 'Sending…' : 'Send reservation'}
                </button>
              )}
            </div>
          </form>
          <div className="lg:sticky lg:top-24 lg:self-start">
            <Summary tour={tour} schedule={schedule} numTravelers={values.numTravelers || 1} />
          </div>
        </div>
      </Container>
    </div>
  )
}
