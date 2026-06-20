interface CalendarDay {
  date: string
  count: number
}

export function CalendarHeatmap({ data }: { data: CalendarDay[] }) {
  if (!data.length) return null

  const max = Math.max(...data.map(d => d.count), 1)
  const byDate = Object.fromEntries(data.map(d => [d.date, d.count]))

  const start = new Date(data[0].date)
  const end = new Date(data[data.length - 1].date)
  const weeks: { date: string; count: number }[][] = []
  let week: { date: string; count: number }[] = []

  const cursor = new Date(start)
  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10)
    week.push({ date: key, count: byDate[key] || 0 })
    if (cursor.getDay() === 6) {
      weeks.push(week)
      week = []
    }
    cursor.setDate(cursor.getDate() + 1)
  }
  if (week.length) weeks.push(week)

  const intensity = (count: number) => {
    if (count === 0) return 'bg-muted'
    const ratio = count / max
    if (ratio > 0.75) return 'bg-red-500/80'
    if (ratio > 0.5) return 'bg-orange-500/70'
    if (ratio > 0.25) return 'bg-yellow-500/60'
    return 'bg-sky-500/50'
  }

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1 min-w-max">
        {weeks.map((w, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {w.map(d => (
              <div
                key={d.date}
                title={`${d.date}: ${d.count.toLocaleString()} violations`}
                className={`w-3 h-3 rounded-sm ${intensity(d.count)}`}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3 mt-3 text-xs text-muted-foreground">
        <span>Less</span>
        {['bg-muted', 'bg-sky-500/50', 'bg-yellow-500/60', 'bg-orange-500/70', 'bg-red-500/80'].map(c => (
          <div key={c} className={`w-3 h-3 rounded-sm ${c}`} />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}
