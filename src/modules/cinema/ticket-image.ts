import { canvasBlob } from '../../core/attachments'
import { download } from '../../core/backup'
import type { tickets } from './screenings'

export async function exportTicket(ticket: ReturnType<typeof tickets>[number]) {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 460
  const context = canvas.getContext('2d')
  if (!context) throw Error('Could not draw the ticket.')
  context.fillStyle = '#ede0c8'
  context.fillRect(0, 0, 1000, 460)
  context.strokeStyle = '#956c40'
  context.lineWidth = 5
  context.strokeRect(20, 20, 960, 420)
  context.strokeRect(32, 32, 936, 396)
  context.setLineDash([8, 9])
  context.beginPath()
  context.moveTo(790, 32)
  context.lineTo(790, 428)
  context.stroke()
  context.fillStyle = '#652c3a'
  context.font = 'bold 26px "DM Sans Variable", sans-serif'
  context.fillText(
    'CINEMA CLUB  /  ' + (ticket.rewatch ? 'REWATCH' : 'SCREENING'),
    60,
    100,
  )
  context.font = '55px Fraunces, Georgia, serif'
  context.fillText(ticket.title.title, 60, 215, 700)
  context.font = '25px "DM Sans Variable", sans-serif'
  context.fillText(
    [ticket.title.type, ticket.title.year, ticket.title.genre]
      .filter(Boolean)
      .join('  ·  '),
    60,
    282,
    700,
  )
  context.fillText(ticket.date, 60, 344)
  if (ticket.title.rating !== undefined)
    context.fillText(ticket.title.rating + '/10', 820, 215)
  context.font = '18px "DM Sans Variable", sans-serif'
  context.fillText(ticket.id, 60, 395, 700)
  const filename = ticket.id.replace(/[^a-z0-9_-]/gi, '-')
  download(await canvasBlob(canvas), 'cinema-' + filename + '.png')
}
