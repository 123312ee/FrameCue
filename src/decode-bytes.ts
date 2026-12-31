/** Decode regular padded base64 without allocating an array of individual characters.
 * Standalone files also run in browsers older than Uint8Array.fromBase64. */
export function decodeBytes(encoded: string): Uint8Array<ArrayBuffer> {
  const api = Uint8Array as typeof Uint8Array & {
    fromBase64?: (input: string) => Uint8Array<ArrayBuffer>
  }
  if (api.fromBase64) return api.fromBase64(encoded)
  const data = atob(encoded)
  const result = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) result[i] = data.charCodeAt(i)
  return result
}
