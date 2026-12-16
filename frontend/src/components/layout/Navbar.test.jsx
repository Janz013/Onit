import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Navbar from './Navbar'
import { renderAt, Route } from '../../test/renderWithRouter'

describe('Navbar', () => {
  it('opens and closes the mobile menu, and closes it after navigating', async () => {
    const user = userEvent.setup()
    renderAt('/', <Route path="*" element={<Navbar />} />)
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const mobile = screen.getByRole('navigation', { name: 'Mobile' })
    expect(mobile).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const links = screen.getByRole('navigation', { name: 'Mobile' }).querySelectorAll('a')
    await user.click([...links].find((a) => a.textContent === 'Gallery'))
    expect(screen.getByTestId('location')).toHaveTextContent('/gallery')
    expect(screen.queryByRole('navigation', { name: 'Mobile' })).not.toBeInTheDocument()
  })

  it('marks the current page', () => {
    renderAt('/tours', <Route path="*" element={<Navbar />} />)
    const main = screen.getByRole('navigation', { name: 'Main' })
    expect(main.querySelector('[aria-current="page"]')).toHaveTextContent('Tour Packages')
  })
})
