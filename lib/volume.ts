export const clampVolume = (volume: number) => Math.min(1, Math.max(0, volume))

// null means nothing was set for this tab, so YouTube's own volume is left alone.
export function resolveVolume(
  tabVolume: number | undefined,
  primaryTag: string | undefined,
  tagVolumes: Record<string, number>,
): number | null {
  if (tabVolume !== undefined) return tabVolume
  if (primaryTag !== undefined && Object.hasOwn(tagVolumes, primaryTag)) {
    return tagVolumes[primaryTag] ?? null
  }
  return null
}
