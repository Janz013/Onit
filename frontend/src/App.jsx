import { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react'
import api from './lib/api'

// Phase 1 shell: confirms the frontend can reach the API and the database.
export default function App() {
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    api
      .get('/health')
      .then((res) => setState({ data: res.data.data }))
      .catch((err) => setState({ data: err.response?.data?.data, error: err.message }))
  }, [])

  const ok = state.data?.status === 'ok'

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-slate-200">
        <div className="h-1.5 bg-gradient-to-r from-brand-700 via-sea-400 to-accent-500" />
        <div className="p-8">
          <img
            src="/brand/logo-wide.jpg"
            alt="On-It Palawan Travel and Tours"
            className="mx-auto mb-6 h-24 w-auto"
          />

          {state.loading ? (
            <p className="flex items-center justify-center gap-2 text-slate-500">
              <Loader2 className="animate-spin" size={18} /> Checking API…
            </p>
          ) : ok ? (
            <p className="flex items-center justify-center gap-2 font-medium text-sea-700">
              <CheckCircle2 size={18} /> API ok, database connected
            </p>
          ) : (
            <div className="space-y-1 text-center">
              <p className="flex items-center justify-center gap-2 font-medium text-accent-700">
                <AlertTriangle size={18} />
                {state.data ? `API ok, database ${state.data.database}` : 'API unreachable'}
              </p>
              {!state.data && <p className="text-sm text-slate-500">{state.error}</p>}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
