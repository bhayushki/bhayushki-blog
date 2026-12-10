/*
  Shrink a photo in the browser before it goes to the API.

  Images are stored in D1, and one D1 row holds at most 2 MB. A phone photo is
  often 3–8 MB, so anything over ~1.2 MB is redrawn at 1600 px and saved as a
  JPEG. Small files (screenshots, icons) are sent unchanged.
*/
const KEEP_BYTES = 1_200_000
const MAX_SIDE = 1600

export async function prepareImage(file: File): Promise<File> {
  if (file.size <= KEEP_BYTES || file.type === 'image/gif') return file

  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return file

    // White behind transparent PNGs, so they do not turn black as JPEG.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (blob && blob.size <= KEEP_BYTES) {
        return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
      }
    }

    const last = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.5))
    return last ? new File([last], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}
