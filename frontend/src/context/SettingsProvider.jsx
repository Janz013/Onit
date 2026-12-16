import useApi from '../hooks/useApi'
import { SettingsContext } from './settings'

export default function SettingsProvider({ children }) {
  const { data, loading, error } = useApi('/settings/public')
  return <SettingsContext.Provider value={{ settings: data ?? null, loading, error }}>{children}</SettingsContext.Provider>
}
