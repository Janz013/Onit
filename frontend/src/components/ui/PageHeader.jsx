import Container from './Container'
import HeroScenery, { HeroSky } from './HeroScenery'

/** Navy banner at the top of inner pages. */
export default function PageHeader({ eyebrow, title, subtitle, children }) {
  return (
    <section className="relative overflow-hidden bg-brand-800 text-white">
      <HeroScenery className="absolute inset-0 h-full w-full opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-r from-brand-900/90 via-brand-800/70 to-brand-800/30" />
      <HeroSky className="absolute inset-x-0 top-0 aspect-[16/3] w-full opacity-50" />
      <Container className="relative py-7 sm:py-9">
        {eyebrow && <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-sea-300">{eyebrow}</p>}
        <h1 className="max-w-3xl text-2xl font-extrabold text-white sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-brand-100 sm:text-base">{subtitle}</p>}
        {children}
      </Container>
    </section>
  )
}
