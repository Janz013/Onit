import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import useUrlFilters from '../../hooks/useUrlFilters'
import { AdminHeader, Panel, Table } from '../../components/admin/ui'
import SearchBox from '../../components/admin/SearchBox'
import FilterSelect from '../../components/admin/FilterSelect'
import StatusBadge from '../../components/booking/StatusBadge'
import Pagination from '../../components/ui/Pagination'
import { ErrorState, Loading } from '../../components/ui/States'
import { BOOKING_STATUS, PAYMENT_STATUS } from '../../lib/bookingStatus'
import { formatDate, peso } from '../../lib/format'
import DateInput from '../../components/ui/DateInput'

const KEYS = ['q', 'status', 'paymentStatus', 'tourPackageId', 'scheduleId', 'travelFrom', 'travelTo', 'sort']
const toOptions = (map) => Object.entries(map).map(([value, v]) => ({ value, label: v.label }))
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'travel_asc', label: 'Travel date (soonest)' },
  { value: 'travel_desc', label: 'Travel date (latest)' },
]

export default function ReservationsPage() {
  usePageTitle('Reservations')
  const [filters, setFilters] = useUrlFilters(KEYS)
  const { data: tours } = useApi('/admin/tours', { limit: 100 })
  const { data, meta, loading, error, reload } = useApi('/admin/bookings', { limit: 20, sort: 'newest', ...filters })
  const dateInput = 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-sea-400 focus:ring-2 focus:ring-sea-100'

  return (
    <>
      <AdminHeader title="Reservations" subtitle="Every reservation made on the website. Open one to confirm, reject, complete or cancel it." />
      <Panel padded={false}>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <SearchBox value={filters.q ?? ''} onChange={(q) => setFilters({ q })} placeholder="Reference, name, email or phone" label="Search reservations" />
          <FilterSelect label="Status" value={filters.status} onChange={(status) => setFilters({ status })} options={toOptions(BOOKING_STATUS)} />
          <FilterSelect label="Payment" value={filters.paymentStatus} onChange={(paymentStatus) => setFilters({ paymentStatus })} options={toOptions(PAYMENT_STATUS)} />
          <FilterSelect label="Tour" value={filters.tourPackageId} onChange={(tourPackageId) => setFilters({ tourPackageId })} options={(tours ?? []).map((t) => ({ value: String(t.id), label: t.title }))} />
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Travel from</span>
            <DateInput className={dateInput} value={filters.travelFrom ?? ''} onChange={(e) => setFilters({ travelFrom: e.target.value })} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">to</span>
            <DateInput className={dateInput} value={filters.travelTo ?? ''} onChange={(e) => setFilters({ travelTo: e.target.value })} />
          </label>
          <FilterSelect label="Sort" value={filters.sort ?? 'newest'} onChange={(sort) => setFilters({ sort })} options={SORTS} allLabel="Newest first" />
          {filters.scheduleId && (
            <button type="button" onClick={() => setFilters({ scheduleId: '' })} className="inline-flex items-center gap-1 rounded-full bg-sea-50 px-3 py-1 text-xs font-semibold text-sea-800 ring-1 ring-sea-200">
              One departure only <X size={14} aria-label="Show all departures" />
            </button>
          )}
        </div>
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} className="my-8" />
        ) : (
          <Table
            caption="Reservations"
            head={['Reference', 'Booked by', 'Tour', 'Travel date', { label: 'Pax', className: 'text-right' }, { label: 'Total', className: 'text-right' }, { label: 'Balance', className: 'text-right' }, 'Status', 'Payment']}
            empty={data?.length === 0 && <p className="p-8 text-center text-sm text-slate-500">No reservations match these filters.</p>}
          >
            {data?.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/admin/reservations/${b.id}`} className="whitespace-nowrap font-mono text-[13px] font-semibold text-brand-700 hover:underline">
                    {b.referenceNo}
                  </Link>
                  <span className="block text-xs text-slate-500">{formatDate(b.createdAt?.slice(0, 10))}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="block font-medium text-slate-800">{b.contactName}</span>
                  <span className="block text-xs text-slate-500">{b.contactPhone}</span>
                </td>
                <td className="px-4 py-3 text-slate-700">{b.tourPackage?.title}</td>
                <td className="whitespace-nowrap px-4 py-3">{formatDate(b.travelDate)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{b.numTravelers}</td>
                <td className="px-4 py-3 text-right tabular-nums">{peso(b.totalAmount)}</td>
                <td className={`px-4 py-3 text-right tabular-nums ${Number(b.balance) > 0 ? 'font-semibold text-accent-700' : 'text-slate-500'}`}>{peso(b.balance)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={b.status} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={b.paymentStatus} kind="payment" />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {meta && <p className="mt-3 text-sm text-slate-500">{meta.total} reservation(s)</p>}
      <Pagination page={meta?.page ?? 1} totalPages={meta?.totalPages} onChange={(page) => setFilters({ page })} />
    </>
  )
}
