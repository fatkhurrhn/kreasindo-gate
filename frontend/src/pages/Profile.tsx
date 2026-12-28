import { useAuth } from '../AuthContext'

export default function Profile() {
  const { user } = useAuth()
  if (!user) return null

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Profile</h1>
      <div className="bg-white p-6 rounded-lg shadow max-w-md space-y-4">
        <div>
          <span className="text-sm text-gray-500">Email</span>
          <p className="font-medium">{user.email}</p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Username</span>
          <p className="font-medium">{user.username}</p>
        </div>
        <div>
          <span className="text-sm text-gray-500">Role</span>
          <p className="font-medium">{user.role}</p>
        </div>
      </div>
    </div>
  )
}