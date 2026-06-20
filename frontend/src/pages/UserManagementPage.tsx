import { useEffect, useState } from 'react'
import { PageHeader } from '@/components/ui'
import { api } from '@/lib/api'
import type { UserManagementItem } from '@/lib/api'

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserManagementItem[]>([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const data = await api.getUsers()
      setUsers(data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const handleRoleChange = async (id: number, role: string) => {
    setLoading(true)
    try {
      await api.updateUserRole(id, role)
      setMessage('Role updated successfully')
      await load()
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: number) => {
    setLoading(true)
    try {
      await api.deleteUser(id)
      setMessage('User deleted successfully')
      await load()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <PageHeader title="User Management" subtitle="Manage accounts and role assignments" />
      {message && <div className="mb-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">{message}</div>}
      <div className="glass overflow-hidden rounded-xl">
        <table className="w-full text-sm">
          <thead className="bg-muted/40">
            <tr>
              <th className="p-3 text-left">User</th>
              <th className="p-3 text-left">Email</th>
              <th className="p-3 text-left">Role</th>
              <th className="p-3 text-left">Status</th>
              <th className="p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id} className="border-t border-border">
                <td className="p-3">
                  <div>{user.full_name || user.username}</div>
                  {user.is_protected && <span className="text-xs text-amber-400">Protected Account</span>}
                </td>
                <td className="p-3">{user.email}</td>
                <td className="p-3">{user.role}</td>
                <td className="p-3">{user.is_active ? 'Active' : 'Inactive'}</td>
                <td className="p-3 space-x-2">
                  <select
                    value={user.role}
                    onChange={e => handleRoleChange(user.id, e.target.value)}
                    disabled={loading || user.is_protected}
                    className="rounded-lg bg-background/60 border border-border px-2 py-1"
                  >
                    <option value="founder_admin">founder_admin</option>
                    <option value="admin">admin</option>
                    <option value="analyst">analyst</option>
                    <option value="officer">officer</option>
                    <option value="guest">guest</option>
                  </select>
                  <button
                    onClick={() => handleDelete(user.id)}
                    disabled={loading || user.is_protected}
                    className="px-3 py-1.5 rounded-lg bg-red-500/15 text-red-400 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
