import { useEffect } from 'react'

import { SITE } from '../data'

/*
  Per-route <head>: title, description and share-card (Open Graph / Twitter)
  tags. The Worker injects the same tags into the HTML for crawlers that
  don't run JavaScript (see src/worker/index.ts); this keeps them right as
  the reader navigates client-side.
*/
export interface Meta {
  title?: string
  description?: string
  image?: string
  type?: 'website' | 'article'
}

function setTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

export function useMeta({ title, description = SITE.tagline, image = SITE.shareImage, type = 'website' }: Meta) {
  useEffect(() => {
    const full = title ? `${title} | ${SITE.name}` : `${SITE.name}: ${SITE.tagline}`
    const abs = new URL(image, location.origin).href
    document.title = full
    setTag('name', 'description', description)
    setTag('property', 'og:title', title ?? SITE.name)
    setTag('property', 'og:description', description)
    setTag('property', 'og:type', type)
    setTag('property', 'og:url', location.href)
    setTag('property', 'og:image', abs)
    setTag('property', 'og:site_name', SITE.name)
    setTag('name', 'twitter:card', 'summary_large_image')
    setTag('name', 'twitter:title', title ?? SITE.name)
    setTag('name', 'twitter:description', description)
    setTag('name', 'twitter:image', abs)
  }, [title, description, image, type])
}
