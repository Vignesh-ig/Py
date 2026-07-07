import { requireUser } from '@/lib/auth'
import { UserButton } from '@clerk/nextjs'
import Link from 'next/link'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireUser()

  return (
    <div className="min-h-screen bg-background">
      {/* ── Top Nav ── */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-card/80 backdrop-blur-xl px-6 py-0 flex items-center justify-between h-14">
        <Link href="/dashboard" className="flex items-center gap-2.5 group">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center shadow-lg shadow-purple-900/40 group-hover:shadow-purple-700/50 transition-shadow">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M2 7L5.5 3.5L7 5L9.5 2.5L12 7L9 10H5L2 7Z" fill="white" fillOpacity="0.9"/>
            </svg>
          </div>
          <span className="font-semibold text-sm text-foreground/90 tracking-tight">Magica</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1 text-xs text-muted-foreground">
          <Link href="/dashboard" className="px-3 py-1.5 rounded-md hover:bg-secondary hover:text-foreground transition-colors">
            Workflows
          </Link>
        </nav>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-green-500/10 text-green-400 text-[10px] px-2 py-1 rounded-full border border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            Connected
          </div>
          <UserButton />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {children}
      </main>
    </div>
  )
}
