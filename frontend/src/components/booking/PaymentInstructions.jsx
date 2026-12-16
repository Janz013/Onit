import { Banknote, Info } from 'lucide-react'
import { useSettings } from '../../context/settings'

/** "How to pay": from Website Settings. No payment is ever taken on the website. */
export default function PaymentInstructions({ compact = false }) {
  const { settings } = useSettings()
  const pi = settings?.payment_instructions
  const options = pi?.options ?? []
  return (
    <section className="rounded-2xl bg-white p-6 ring-1 ring-slate-200" aria-labelledby="pay-heading">
      <h2 id="pay-heading" className="flex items-center gap-2 text-lg font-bold">
        <Banknote size={20} className="text-sea-600" aria-hidden /> How to pay
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        {pi?.intro || 'No payment is taken on this website. After we confirm your reservation, please pay us directly and keep your receipt or transaction reference.'}
      </p>
      {!compact && options.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {options.map((o) => {
            const lines = [o.bankName, o.accountName, o.accountNumber].filter(Boolean)
            return (
              <li key={o.method} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <p className="font-semibold text-brand-700">{o.label}</p>
                {o.details && <p className="mt-1 text-sm text-slate-600">{o.details}</p>}
                {lines.length > 0 ? (
                  lines.map((l) => (
                    <p key={l} className="text-sm text-slate-700">
                      {l}
                    </p>
                  ))
                ) : (
                  !o.details && <p className="mt-1 text-sm italic text-slate-500">Account details are sent with your confirmation.</p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-4 flex items-start gap-2 text-xs text-slate-500">
        <Info size={14} className="mt-0.5 shrink-0" aria-hidden /> Always include your reservation reference number when you pay.
      </p>
    </section>
  )
}
