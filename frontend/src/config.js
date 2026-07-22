// Base URL for the SLB FastAPI backend. The frontend and backend are
// deployed as two separate Vercel projects, so relative fetch('/api/...')
// calls resolve against this app's own domain, not the backend, and 404.
//
// Override at build time with VITE_API_BASE_URL (e.g. in a .env file or
// your Vercel project's Environment Variables) if the backend URL changes.
export const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'https://slb-badminton-app.vercel.app';