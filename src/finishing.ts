const tights = ['', '#665c5e', '#f3e9d5', '#42414b', '#bc8d72', '#766769', '#55505b', '#702f43']
export function hosieryColor(id: number): string {
  return Number.isInteger(id) ? tights[id] || '' : ''
}
