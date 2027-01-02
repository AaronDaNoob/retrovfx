import { useCallback, useEffect, useState } from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import Landing from './Landing'
import './index.css'

interface Route {
  page: 'home' | 'lab'
  preset?: string
}

function parse(hash: string): Route {
  const m = hash.match(/^#\/lab(?:\?(?:preset=([\w-]+)|stack=[\d+]+))?$/)
  return m ? { page: 'lab', preset: m[1] } : { page: 'home' }
}

function Root() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    document.title = route.page === 'lab' ? 'Lab · RetroVFX' : 'RetroVFX — analog video lab'
    window.scrollTo(0, 0)
  }, [route.page])

  const openLab = useCallback((preset?: string) => {
    window.location.hash = preset ? `#/lab?preset=${preset}` : '#/lab'
  }, [])
  const goHome = useCallback(() => {
    window.location.hash = '#/'
  }, [])

  return route.page === 'lab' ? <App key={route.preset ?? 'none'} initialPreset={route.preset} onHome={goHome} /> : <Landing onOpenLab={openLab} />
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Root />)
