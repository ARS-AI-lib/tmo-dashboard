import { useEffect, useState } from 'react'
import { getImageUrl } from '../lib/images.js'

// Resolves a Storage path to a download URL. `fallback` renders when there is no image or it failed.
export function useImageUrl(storagePath) {
  const [url, setUrl] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    setUrl(null); setFailed(false)
    if (storagePath) getImageUrl(storagePath).then((u) => alive && setUrl(u)).catch(() => alive && setFailed(true))
    return () => { alive = false }
  }, [storagePath])
  return { url, failed }
}

export default function StoredImage({ image, alt, fallback = null, ...rest }) {
  const { url } = useImageUrl(image?.storagePath)
  return url ? <img src={url} alt={alt} {...rest} /> : fallback
}
