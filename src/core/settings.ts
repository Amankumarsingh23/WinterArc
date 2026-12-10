import type { Row } from './database'
import { stampRow } from './identity'

export function preferences(): Row<'settings'> {
  return {
    ...stampRow('preferences'),
    id: 'preferences',
    name: '',
    zone: 'Asia/Kolkata',
    theme: 'Dark',
    animation: true,
  }
}
