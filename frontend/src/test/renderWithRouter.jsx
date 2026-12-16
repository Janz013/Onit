import { render } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { SettingsContext } from '../context/settings'
import { settings as defaultSettings } from './fixtures'

/** Exposes the current URL so tests can assert on navigation. */
export function LocationProbe() {
  const loc = useLocation()
  return <output data-testid="location">{loc.pathname + loc.search}</output>
}

export function renderAt(url, routes, { settings = defaultSettings } = {}) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <SettingsContext.Provider value={{ settings, loading: false }}>
        <Routes>{routes}</Routes>
        <LocationProbe />
      </SettingsContext.Provider>
    </MemoryRouter>,
  )
}

export { Route }
