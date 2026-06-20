import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/ui'

export default function AdminRequestsPage() {
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(() => setLoading(false), 0)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <div>
      <PageHeader title="Admin Requests" subtitle="Admin approval flow has been removed" />
      <div className="glass rounded-xl p-6 text-sm text-muted-foreground">
        {loading ? 'Loading...' : 'This page is no longer used. Signup and login now work directly without approval steps.'}
      </div>
    </div>
  )
}
