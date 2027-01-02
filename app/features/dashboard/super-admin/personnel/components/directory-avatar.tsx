import { useState } from 'react'
import { useExpired } from '~/shared/lib/use-expired'

export function DirectoryAvatar({ url, expiresAt }: { url: string; expiresAt: string }) {
  const expired = useExpired(expiresAt)
  const [failed, setFailed] = useState<string>()
  if (expired || url === failed) return null
  return (
    <img
      className='size-9 rounded-full object-cover'
      src={url}
      alt=''
      referrerPolicy='no-referrer'
      onError={() => setFailed(url)}
    />
  )
}
