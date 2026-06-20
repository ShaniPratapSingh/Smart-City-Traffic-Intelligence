import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(n)
}

export function impactColor(category: string): string {
  switch (category) {
    case 'Critical': return '#b91c1c'
    case 'High': return '#f97316'
    case 'Medium': return '#eab308'
    default: return '#22c55e'
  }
}

export function impactBg(category: string): string {
  switch (category) {
    case 'Critical': return 'bg-red-500/20 text-red-400 border-red-500/30'
    case 'High': return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
    case 'Medium': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
    default: return 'bg-green-500/20 text-green-400 border-green-500/30'
  }
}
