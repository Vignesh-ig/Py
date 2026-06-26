import { requireUser } from '@/lib/auth'
import { UserButton } from '@clerk/nextjs'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Enforce auth and ensure user is synced to DB
  await requireUser()

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center font-bold text-white">
            Py
          </div>
          <span className="font-semibold text-lg">Dashboard</span>
        </div>
        <div className="flex items-center gap-4">
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-8">
        {children}
      </main>
    </div>
  )
}
