import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { Plus, Trash2 } from 'lucide-react'
import api from '../../lib/api'
import useApi from '../../hooks/useApi'
import usePageTitle from '../../hooks/usePageTitle'
import useUrlFilters from '../../hooks/useUrlFilters'
import { useToast } from '../../context/toast'
import { useSettings } from '../../context/settings'
import { AdminHeader, Btn, Panel } from '../../components/admin/ui'
import { Field, FormAlert } from '../../components/ui/Form'
import { inputCls } from '../../components/ui/inputCls'
import { ErrorState, Loading } from '../../components/ui/States'
import { lines } from '../../lib/format'
import { isWiseLink } from '../../lib/wiseLink'
import { EMAIL_RULES, PHONE_PATTERN } from '../../lib/formErrors'
import Select from '../../components/ui/Select'
import { CURRENCIES, approxPrices } from '../../lib/currency'

const URL_RULE = { pattern: { value: /^https:\/\/\S+$/i, message: 'Use a full link starting with https://' } }

/** Simple settings sections: every field is text, a paragraph, or a list (one item per line). */
const SECTIONS = {
  company: {
    title: 'Business details',
    help: 'Shown in the footer, Contact page and emails.',
    fields: [
      { name: 'name', label: 'Business name', required: true },
      { name: 'shortName', label: 'Short name' },
      { name: 'tagline', label: 'Tagline', wide: true },
      { name: 'email', label: 'Email', rules: { ...EMAIL_RULES, required: 'Enter the business email' }, type: 'email' },
      { name: 'phone', label: 'Phone', rules: { pattern: PHONE_PATTERN }, type: 'tel' },
      { name: 'businessHours', label: 'Business hours', hint: 'For example: Mon–Sun, 7:00 AM – 9:00 PM' },
      { name: 'address', label: 'Address', wide: true },
      { name: 'city', label: 'City' },
      { name: 'country', label: 'Country' },
      { name: 'mapUrl', label: 'Google Maps link', rules: URL_RULE, wide: true },
    ],
  },
  social: {
    title: 'Social media',
    help: 'Links appear in the footer and Contact page. Leave empty to hide.',
    fields: ['facebook', 'messenger', 'instagram', 'tiktok', 'youtube'].map((n) => ({ name: n, label: n === 'tiktok' ? 'TikTok' : n === 'youtube' ? 'YouTube' : n[0].toUpperCase() + n.slice(1), rules: URL_RULE, wide: true, placeholder: 'https://' })).concat([
      { name: 'whatsapp', label: 'WhatsApp number', rules: { pattern: PHONE_PATTERN } },
      { name: 'viber', label: 'Viber number', rules: { pattern: PHONE_PATTERN } },
    ]),
  },
  cancellation_policy: {
    title: 'Cancellation and refund policy',
    help: 'Shown on tour pages, in the reservation form and on the tracking page.',
    fields: [
      { name: 'summary', label: 'Summary', type: 'textarea', wide: true, required: true },
      { name: 'refundableCases', label: 'When refunds are allowed', type: 'lines', wide: true, hint: 'One per line.' },
      { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
    ],
  },
  about: {
    title: 'About page',
    fields: [
      { name: 'background', label: 'Background', type: 'textarea', wide: true },
      { name: 'history', label: 'History', type: 'textarea', wide: true },
      { name: 'mission', label: 'Mission', type: 'textarea', wide: true },
      { name: 'vision', label: 'Vision', type: 'textarea', wide: true },
      { name: 'services', label: 'Services', type: 'lines', wide: true, hint: 'One per line.' },
      { name: 'whyChooseUs', label: 'Why choose us', type: 'lines', wide: true, hint: 'One per line.' },
    ],
  },
  homepage: {
    title: 'Home page',
    help: 'Leave empty to use the default text.',
    fields: [
      { name: 'heroTitle', label: 'Main heading', wide: true },
      { name: 'heroSubtitle', label: 'Text under the heading', type: 'textarea', wide: true },
      { name: 'aboutTeaser', label: 'Short “about us” text', type: 'textarea', wide: true },
    ],
  },
}

const TABS = [
  ['company', 'Business'],
  ['payment_instructions', 'Payments'],
  ['cancellation_policy', 'Cancellation'],
  ['social', 'Social'],
  ['about', 'About'],
  ['homepage', 'Home page'],
]

function useSave(key, onSaved) {
  const { notify } = useToast()
  return async (value, setError) => {
    try {
      const res = await api.put(`/admin/settings/${key}`, value)
      notify('Settings saved')
      onSaved(res.data.data)
      return true
    } catch (err) {
      setError('root', { type: 'server', message: err.message || 'Could not save' })
      return false
    }
  }
}

function SectionForm({ sectionKey, value, onSaved }) {
  const def = SECTIONS[sectionKey]
  const toForm = (v) => Object.fromEntries(def.fields.map((f) => [f.name, f.type === 'lines' ? (v?.[f.name] ?? []).join('\n') : (v?.[f.name] ?? '')]))
  const { register, handleSubmit, setError, reset, formState } = useForm({ defaultValues: toForm(value) })
  const save = useSave(sectionKey, (saved) => {
    reset(toForm(saved))
    onSaved()
  })
  const onSubmit = (v) =>
    save(
      Object.fromEntries(
        def.fields.map((f) => {
          const raw = v[f.name]
          return [f.name, f.type === 'lines' ? lines(raw) : String(raw).trim() || null]
        }),
      ),
      setError,
    )
  const e = formState.errors
  return (
    <Panel title={def.title}>
      {def.help && <p className="mb-4 text-sm text-slate-600">{def.help}</p>}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <FormAlert>{e.root?.message}</FormAlert>
        </div>
        {def.fields.map((f) => {
          const id = `set-${sectionKey}-${f.name}`
          const rules = { ...(f.rules ?? {}), ...(f.required && { required: `Enter the ${f.label.toLowerCase()}` }), maxLength: { value: f.type === 'textarea' || f.type === 'lines' ? 5000 : 300, message: 'Too long' } }
          return (
            <div key={f.name} className={f.wide ? 'md:col-span-2' : ''}>
              <Field label={f.label} htmlFor={id} optional={!f.required} hint={f.hint} error={e[f.name]?.message}>
                {f.type === 'textarea' || f.type === 'lines' ? (
                  <textarea id={id} rows={f.type === 'lines' ? 5 : 3} className={inputCls(e[f.name])} {...register(f.name, rules)} />
                ) : (
                  <input id={id} type={f.type ?? 'text'} placeholder={f.placeholder} className={inputCls(e[f.name])} {...register(f.name, rules)} />
                )}
              </Field>
            </div>
          )
        })}
        <div className="md:col-span-2">
          <Btn type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
            {formState.isSubmitting ? 'Saving…' : 'Save'}
          </Btn>
        </div>
      </form>
    </Panel>
  )
}

const METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'GCASH', label: 'GCash' },
  { value: 'MAYA', label: 'Maya' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'WISE', label: 'Wise' },
  { value: 'OTHER', label: 'Other' },
]

function PaymentInstructionsForm({ value, onSaved }) {
  const toForm = (v) => ({
    intro: v?.intro ?? '',
    options: (v?.options ?? []).map((o) => ({ method: o.method, label: o.label ?? '', details: o.details ?? '', bankName: o.bankName ?? '', accountName: o.accountName ?? '', accountNumber: o.accountNumber ?? '', paymentLink: o.paymentLink ?? '', prefillAmount: o.prefillAmount !== false })),
  })
  const { register, control, handleSubmit, setError, reset, formState } = useForm({ defaultValues: toForm(value) })
  const options = useWatch({ control, name: 'options' })
  const { fields, append, remove } = useFieldArray({ control, name: 'options' })
  const save = useSave('payment_instructions', (saved) => {
    reset(toForm(saved))
    onSaved()
  })
  const onSubmit = (v) =>
    save(
      {
        intro: v.intro.trim() || null,
        options: v.options.map((o) => {
          const clean = (x) => x.trim() || null
          const base = { method: o.method, label: o.label.trim() || METHODS.find((m) => m.value === o.method)?.label, details: clean(o.details) }
          if (o.method === 'WISE') return { ...base, paymentLink: clean(o.paymentLink), prefillAmount: o.prefillAmount }
          return { ...base, ...(o.method !== 'CASH' && { bankName: clean(o.bankName), accountName: clean(o.accountName), accountNumber: clean(o.accountNumber) }) }
        }),
      },
      setError,
    )
  const e = formState.errors
  return (
    <Panel title="How travelers pay">
      <p className="mb-4 text-sm text-slate-600">The website never takes a payment itself. These instructions appear on the confirmation and tracking pages and in emails. With a Wise payment link, customers abroad can pay on Wise's website once their reservation is confirmed. Staff record each payment by hand when it arrives, Wise included.</p>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormAlert>{e.root?.message}</FormAlert>
        <Field label="Introduction" htmlFor="pi-intro" optional>
          <textarea id="pi-intro" rows={3} className={inputCls(false)} {...register('intro', { maxLength: 2000 })} />
        </Field>
        <ul className="space-y-3">
          {fields.map((f, i) => {
            const method = options?.[i]?.method
            const id = (k) => `pi-${i}-${k}`
            return (
              <li key={f.id} className="rounded-xl border border-slate-200 p-4">
                <div className="grid gap-3 md:grid-cols-3">
                  <Field label="Method" htmlFor={id('method')}>
                    <Select id={id('method')} className={inputCls(false)} {...register(`options.${i}.method`)}>
                      {METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Label shown" htmlFor={id('label')} optional>
                    <input id={id('label')} className={inputCls(false)} {...register(`options.${i}.label`, { maxLength: 100 })} />
                  </Field>
                  <div className="flex items-end justify-end">
                    <Btn variant="danger" size="sm" onClick={() => remove(i)}>
                      <Trash2 size={14} aria-hidden /> Remove
                    </Btn>
                  </div>
                  {method === 'WISE' && (
                    <div className="md:col-span-3 grid gap-3">
                      <Field label="Wise payment link" htmlFor={id('link')} optional hint="In Wise: Payments, then Payment links, then copy “Your open link”. Customers see a Pay with Wise button once their reservation is confirmed." error={e.options?.[i]?.paymentLink?.message}>
                        <input id={id('link')} type="url" placeholder="https://wise.com/pay/business/your-name" className={inputCls(e.options?.[i]?.paymentLink)} {...register(`options.${i}.paymentLink`, { validate: (x) => !x.trim() || isWiseLink(x.trim()) || 'Use the link Wise gives you, starting with https://wise.com/pay/' })} />
                      </Field>
                      <label className="flex items-center gap-2 text-sm text-slate-700">
                        <input type="checkbox" className="size-4 accent-brand-600" {...register(`options.${i}.prefillAmount`)} /> Fill in the balance (in PHP) for the customer
                      </label>
                    </div>
                  )}
                  {method !== 'CASH' && method !== 'WISE' && (
                    <>
                      {method === 'BANK_TRANSFER' && (
                        <Field label="Bank" htmlFor={id('bank')} optional>
                          <input id={id('bank')} className={inputCls(false)} {...register(`options.${i}.bankName`, { maxLength: 100 })} />
                        </Field>
                      )}
                      <Field label="Account name" htmlFor={id('acctName')} optional>
                        <input id={id('acctName')} className={inputCls(false)} {...register(`options.${i}.accountName`, { maxLength: 100 })} />
                      </Field>
                      <Field label={method === 'GCASH' || method === 'MAYA' ? 'Mobile number' : 'Account number'} htmlFor={id('acctNo')} optional>
                        <input id={id('acctNo')} className={inputCls(false)} {...register(`options.${i}.accountNumber`, { maxLength: 100 })} />
                      </Field>
                    </>
                  )}
                  <div className="md:col-span-3">
                    <Field label="Instructions" htmlFor={id('details')} optional>
                      <input id={id('details')} className={inputCls(false)} {...register(`options.${i}.details`, { maxLength: 500 })} />
                    </Field>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        <div className="flex flex-wrap gap-3">
          <Btn variant="outline" onClick={() => append({ method: 'OTHER', label: '', details: '', bankName: '', accountName: '', accountNumber: '', paymentLink: '', prefillAmount: true })}>
            <Plus size={16} aria-hidden /> Add a payment option
          </Btn>
          <Btn type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
            {formState.isSubmitting ? 'Saving…' : 'Save'}
          </Btn>
        </div>
      </form>
    </Panel>
  )
}

/** Display-only prices in other currencies on tour pages: 1 unit = N pesos. */
function ExchangeRatesForm({ value, onSaved }) {
  const toForm = (v) => ({ rates: (v?.exchangeRates ?? []).map((r) => ({ code: r.code, rate: String(r.rate) })) })
  const { register, control, handleSubmit, setError, reset, formState } = useForm({ defaultValues: toForm(value) })
  const { fields, append, remove } = useFieldArray({ control, name: 'rates' })
  const rates = useWatch({ control, name: 'rates' })
  const save = useSave('company', (saved) => {
    reset(toForm(saved))
    onSaved()
  })
  const e = formState.errors
  const sample = approxPrices(2500, (rates ?? []).map((r) => ({ code: r.code, rate: Number(r.rate) })))
  return (
    <Panel title="Prices in other currencies" className="mt-6">
      <p className="mb-4 text-sm text-slate-600">
        Foreign visitors see an estimate next to the peso price on tour pages, for example “About US$43”. They still pay in pesos. Update the rates now and then; leave the list empty to hide estimates.
      </p>
      <form onSubmit={handleSubmit((v) => save({ exchangeRates: v.rates.map((r) => ({ code: r.code, rate: Number(r.rate) })) }, setError))} noValidate className="space-y-3">
        <FormAlert>{e.root?.message}</FormAlert>
        {fields.map((f, i) => (
          <div key={f.id} className="flex flex-wrap items-end gap-3">
            <Field label="Currency" htmlFor={`fx-${i}-code`}>
              <Select id={`fx-${i}-code`} className={`${inputCls(false)} w-56`} {...register(`rates.${i}.code`)}>
                {Object.entries(CURRENCIES).map(([code, c]) => (
                  <option key={code} value={code}>
                    {code} · {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="1 unit is worth (₱)" htmlFor={`fx-${i}-rate`} error={e.rates?.[i]?.rate?.message}>
              <input id={`fx-${i}-rate`} inputMode="decimal" className={`${inputCls(e.rates?.[i]?.rate)} w-40`} {...register(`rates.${i}.rate`, { required: 'Enter the rate', validate: (v) => Number(v) > 0 || 'Enter a rate above 0' })} />
            </Field>
            <Btn variant="ghost" onClick={() => remove(i)} aria-label={`Remove currency ${i + 1}`}>
              <Trash2 size={16} aria-hidden />
            </Btn>
          </div>
        ))}
        {sample.length > 0 && <p className="text-xs text-slate-500">A ₱2,500 tour shows as: About {sample.map((s) => s.label).join(' · ')}</p>}
        <div className="flex flex-wrap justify-between gap-2 pt-2">
          <Btn variant="outline" onClick={() => append({ code: Object.keys(CURRENCIES).find((c) => !(rates ?? []).some((r) => r.code === c)) ?? 'USD', rate: '' })} disabled={fields.length >= 5}>
            <Plus size={16} aria-hidden /> Add a currency
          </Btn>
          <Btn type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
            {formState.isSubmitting ? 'Saving…' : 'Save rates'}
          </Btn>
        </div>
      </form>
    </Panel>
  )
}

export default function SettingsPage() {
  usePageTitle('Website settings')
  const [filters, setFilters] = useUrlFilters(['tab'])
  const tab = TABS.some(([k]) => k === filters.tab) ? filters.tab : 'company'
  const { data, loading, error, reload } = useApi('/admin/settings')
  const { reload: reloadPublic } = useSettings()
  const onSaved = () => {
    reload()
    reloadPublic?.()
  }
  return (
    <>
      <AdminHeader title="Website settings" subtitle="Text and details shown on the public website." />
      <div className="no-scrollbar mb-6 flex gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]" role="tablist" aria-label="Settings sections">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setFilters({ tab: k })} className={`whitespace-nowrap rounded-lg px-4 py-2 text-sm transition ${tab === k ? 'bg-sea-50 font-semibold text-brand-800 ring-1 ring-inset ring-sea-200' : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}>
            {label}
          </button>
        ))}
      </div>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <div role="tabpanel">
          {data[tab]?.updatedAt && (
            <p className="mb-3 text-xs text-slate-500">
              Last saved {new Date(data[tab].updatedAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' })}
              {data[tab].updatedBy && ` by ${data[tab].updatedBy}`}
            </p>
          )}
          {tab === 'payment_instructions' ? <PaymentInstructionsForm key={tab} value={data[tab]?.value} onSaved={onSaved} /> : <SectionForm key={tab} sectionKey={tab} value={data[tab]?.value} onSaved={onSaved} />}
          {tab === 'company' && <ExchangeRatesForm key="fx" value={data.company?.value} onSaved={onSaved} />}
        </div>
      )}
    </>
  )
}
