import { processPhoto } from '../../core/attachments'

export async function localPoster(file: Blob) {
  const image = (await processPhoto(file, 'poster')).thumbnail
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('Could not read the poster.'))
    reader.readAsDataURL(image)
  })
}
