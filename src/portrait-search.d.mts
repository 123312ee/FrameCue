export type PackCard = {
  series_id: string
  action: string
  scene: string
  clothing: string
  view: string
  framing: string
  terms: string
  width?: number
  height?: number
}
export type PhotoPack = {
  title: string
  tag: string
  bytes: number
  expanded: number
  ids: string[]
  limbs?: number[]
  guides?: string[]
  count: number
  cards: PackCard[]
}
export const distances: string[]
export type PickScope = 'focus' | 'reserve' | 'archive' | 'unknown' | 'all'
export function shotNumber(id: string): number | undefined
export function numberedId(term: string): string | undefined
export function pickEdit(id: string):
  | {
      scope: Exclude<PickScope, 'all'>
      rank: number
      label: string
      reason: string
      words: string
      hair: string
      light: string
    }
  | undefined
export const viewGroups: string[]
export const limbNames: string[]
export const fitFilters: string[]
export const purposeFilters: string[]
export function purposeHint(terms: string[]): string
export function fits(mask: number | undefined, term: string, guide?: string): boolean
export function limbLabel(mask?: number, guide?: string): string
export function splitTerms(query: string): string[]
export function ratingHint(query: string): string
export function pickReview(id: string): { pending: boolean; note: string; priority: boolean } | undefined
export function pickCategory(
  row: { asset_id?: string; series_id?: string; sha256?: string },
  id?: string,
): string
export function shootLocation(
  row: { series_id: string; asset_id?: string; sha256?: string },
  id?: string,
): { area: string; source: string } | undefined
export function shootLabel(
  row: { series_id: string; asset_id?: string; sha256?: string },
  id?: string,
): string
export function matchesPhoto(
  r: Pick<PackCard, 'view' | 'framing'> &
    Partial<Pick<PackCard, 'action' | 'clothing' | 'scene' | 'terms' | 'width' | 'height'>> & {
      details?: string[]
      occlusion?: string
      series_id?: string
      asset_id?: string
      sha256?: string
    },
  terms: string[],
  raw: string,
  id?: string,
  mask?: number,
  guide?: string,
): boolean
export function portraitCamera(row: Partial<Pick<PackCard, 'view' | 'framing'>>): {
  angle: string
  elevation: string
  distance: string
}
export function archiveUrl(pack: Pick<PhotoPack, 'tag'>): string
export function findPacks<T extends PhotoPack>(
  catalog: T[],
  query?: string,
): { pack: T; code: string; matches: number[] }[]
