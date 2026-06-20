import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function normalizeScore(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 0
  if (!Number.isFinite(min) || !Number.isFinite(max)) return 0
  if (max <= min) return 0.5
  return clamp((value - min) / (max - min), 0, 1)
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(n)
}

export function impactColor(category: string): string {
  switch (category) {
    case 'Critical': return '#7f1d1d'
    case 'High': return '#f97316'
    case 'Medium': return '#eab308'
    default: return '#22c55e'
  }
}

export function heatmapColorFromIntensity(intensity: number): string {
  const value = clamp(intensity, 0, 1)
  if (value < 0.25) return '#22c55e'
  if (value < 0.5) return '#eab308'
  if (value < 0.75) return '#f97316'
  return '#7f1d1d'
}

export function heatmapOpacityFromIntensity(intensity: number, minimum = 0.24, maximum = 0.64): number {
  return minimum + (clamp(intensity, 0, 1) * (maximum - minimum))
}

export function impactBg(category: string): string {
  switch (category) {
    case 'Critical': return 'bg-red-500/20 text-red-400 border-red-500/30'
    case 'High': return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
    case 'Medium': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    default: return 'bg-green-500/20 text-green-400 border-green-500/30'
  }
}
