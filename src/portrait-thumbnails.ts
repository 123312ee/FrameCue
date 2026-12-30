// Only local list tiles use this cache. The stage, original downloads and TIFF
// decoder keep their own sources. Never retain a decoded full-size photograph.
const edge = 384
const maxItems = 64
const maxBytes = 4 * 1024 ** 2

async function thumbnail(file: File, width: number, height: number) {
  const canvas = document.createElement('canvas')
  function draw(image: ImageBitmap | HTMLImageElement) {
    const w = 'naturalWidth' in image ? image.naturalWidth : image.width
    const h = 'naturalHeight' in image ? image.naturalHeight : image.height
    const scale = Math.min(1, edge / Math.max(w, h))
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('无法创建缩略图画布')
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  try {
    if (typeof createImageBitmap === 'function') {
      // Request just the longer dimension so the decoder keeps the source
      // aspect ratio even if an index contains inaccurate dimensions.
      const bound = Math.min(edge, Math.max(width, height) || edge)
      const bitmap = await createImageBitmap(file, {
        imageOrientation: 'from-image',
        resizeQuality: 'medium',
        ...(width > height ? { resizeWidth: bound } : { resizeHeight: bound }),
      })
      try {
        draw(bitmap)
      } finally {
        bitmap.close()
      }
    } else {
      const image = new Image()
      const url = URL.createObjectURL(file)
      try {
        image.src = url
        await image.decode()
        draw(image)
      } finally {
        image.removeAttribute('src')
        URL.revokeObjectURL(url)
      }
    }
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error('缩略图编码失败'))),
        'image/webp',
        0.82,
      ),
    )
  } finally {
    canvas.width = canvas.height = 0
  }
}

type Files = ReadonlyMap<string, File>
type Job = { file: File; image: HTMLImageElement }

export function portraitThumbnails(resize = thumbnail) {
  const cache = new Map<File, Blob>()
  const urls = new Map<HTMLImageElement, string>()
  const pending: Job[] = []
  let files: Files | undefined
  let observer: IntersectionObserver | undefined
  let bytes = 0,
    session = 0,
    page = 0,
    running = false

  function pause() {
    page++
    observer?.disconnect()
    observer = undefined
    pending.length = 0
    for (const [image, url] of urls) {
      image.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
    urls.clear()
  }
  function clear() {
    pause()
    session++
    files = undefined
    cache.clear()
    bytes = 0
  }
  function display(image: HTMLImageElement, blob: Blob) {
    if (urls.has(image)) return
    const url = URL.createObjectURL(blob)
    urls.set(image, url)
    image.src = url
  }
  function cached(file: File) {
    const blob = cache.get(file)
    if (blob) {
      cache.delete(file)
      cache.set(file, blob)
    }
    return blob
  }
  // One decoder per dialog, even during rapid page changes. A pending decode
  // can satisfy a new page of the same album but cannot repaint an old row.
  async function drain() {
    if (running) return
    running = true
    try {
      while (pending.length) {
        const { image, file } = pending.shift()!
        if (!image.isConnected) continue
        const album = session,
          request = page
        try {
          let blob = cached(file)
          if (!blob) {
            blob = await resize(
              file,
              Number(image.getAttribute('width')),
              Number(image.getAttribute('height')),
            )
            if (album !== session) continue
            cache.set(file, blob)
            bytes += blob.size
            while (cache.size > maxItems || bytes > maxBytes) {
              const first = cache.keys().next().value!
              bytes -= cache.get(first)!.size
              cache.delete(first)
            }
          }
          if (request === page && image.isConnected) display(image, blob)
        } catch {
          if (request === page && image.isConnected) image.alt = '缩略图不可用'
        }
      }
    } finally {
      running = false
    }
  }
  function request(image: HTMLImageElement) {
    const file = files?.get(image.dataset.thumbnail!)
    if (!file || !image.isConnected) return
    const hit = cached(file)
    if (hit) display(image, hit)
    else pending.push({ image, file })
  }
  function show(list: HTMLElement, source?: Files) {
    if (source !== files) clear()
    else pause()
    files = source
    if (!files) return
    const generation = page
    if (typeof IntersectionObserver === 'function') {
      observer = new IntersectionObserver(
        (entries, watch) => {
          if (generation !== page) return
          for (const entry of entries) {
            if (!entry.isIntersecting) continue
            watch.unobserve(entry.target)
            request(entry.target as HTMLImageElement)
          }
          void drain()
        },
        { root: list, rootMargin: '240px 0px' },
      )
    }
    for (const image of list.querySelectorAll<HTMLImageElement>(
      'img[data-thumbnail]:not([data-scan])',
    )) {
      if (observer) observer.observe(image)
      else request(image)
    }
    if (!observer) void drain()
  }
  return { show, pause, clear }
}
