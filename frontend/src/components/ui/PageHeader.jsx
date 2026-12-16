import Container from './Container'
import Scenery from './Scenery'

/** Navy banner at the top of inner pages. */
export default function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <section className="relative overflow-hidden bg-brand-800 text-white">
      <Scenery className="absolute inset-0 h-full w-full opacity-40" variant={2} />
      <div className="absolute inset-0 bg-gradient-to-r from-brand-900/90 via-brand-800/70 to-brand-800/30" />
      <Container className="relative py-14 sm:py-20">
        {eyebrow && <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-sea-300">{eyebrow}</p>}
        <h1 className="max-w-3xl text-3xl font-extrabold text-white sm:text-4xl lg:text-5xl">{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl text-lg text-brand-100">{subtitle}</p>}
        {children}
      </Container>
    </section>
  )
}
