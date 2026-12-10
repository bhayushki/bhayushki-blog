import { useLocation, useSearchParams } from 'react-router'

/** URL query helpers for listings: read ?page and build hrefs that keep other params. */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const { pathname } = useLocation()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const hrefFor = (p: number) => {
    const next = new URLSearchParams(params)
    if (p <= 1) next.delete('page')
    else next.set('page', String(p))
    const qs = next.toString()
    return qs ? `${pathname}?${qs}` : pathname
  }
  /** Change filters; always back to page 1. */
  const update = (fn: (p: URLSearchParams) => void) => {
    const next = new URLSearchParams(params)
    fn(next)
    next.delete('page')
    setParams(next, { replace: true, preventScrollReset: true })
  }
  return { params, setParams, page, hrefFor, update }
}
