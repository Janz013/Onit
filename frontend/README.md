# On-It Palawan: frontend

React 19 + Vite + Tailwind CSS v4 website for On-It Palawan Travel and Tours Services.
It talks to the Express API in `../backend` (see `../backend/README.md`).

## Run

```bash
npm install
npm run dev        # http://localhost:5173  (requests to /api are proxied to http://localhost:5000)
```

Start the backend first (`cd ../backend && npm run dev`), otherwise pages show a "Network Error" message with a retry button.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Run the Vitest + Testing Library tests once |
| `npm run test:watch` | Re-run tests on save |
| `npm run lint` | ESLint |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |

## Configuration

`VITE_API_BASE_URL` (optional): the API base URL when the frontend and API are on different domains,
for example `https://api.example.com/api`. Defaults to `/api`.

## Structure

```
src/
  App.jsx                 routes
  main.jsx                router + site settings provider
  lib/                    api client, formatting (₱, dates), tour filter helpers
  hooks/                  useApi (GET with loading/error), usePageTitle
  context/                public website settings (company, policies, about)
  components/
    ui/                   buttons, headings, loading/empty/error states, Scenery placeholder art
    layout/               Navbar, Footer, SiteLayout
    catalogue/            TourCard, DestinationCard, ReviewCard
  pages/public/           Home, About, Tours, TourDetail, Destinations, DestinationDetail, Gallery, Contact
  test/                   test setup, fixtures and API mocks
```

Tour and destination images come from Cloudinary. Until photos are uploaded, an illustrated
Palawan scene in the brand colours is shown instead.
