'use client'

import { useEffect, useState } from 'react'
import { WorkflowCard } from '@/components/dashboard/WorkflowCard'
import { CreateWorkflowModal } from '@/components/dashboard/CreateWorkflowModal'
import { Loader2, Sparkles, Zap } from 'lucide-react'

interface Workflow {
  id: string
  name: string
  updatedAt: string
  status: string
}

export default function DashboardPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchWorkflows()
  }, [])

  const fetchWorkflows = async () => {
    try {
      const res = await fetch('/api/workflows')
      const data = await res.json()
      if (Array.isArray(data)) setWorkflows(data)
    } catch (err) {
      console.error('Failed to fetch workflows', err)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      await fetch(`/api/workflows/${id}`, { method: 'DELETE' })
      setWorkflows(workflows.filter((w) => w.id !== id))
    } catch (err) {
      console.error('Failed to delete workflow', err)
    }
  }

  const handleRename = async (id: string, newName: string) => {
    try {
      await fetch(`/api/workflows/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName }),
      })
      setWorkflows(workflows.map((w) => (w.id === id ? { ...w, name: newName } : w)))
    } catch (err) {
      console.error('Failed to rename workflow', err)
    }
  }

  return (
    <div className="space-y-8">
      {/* ── Hero header ── */}
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-purple-400 font-medium mb-2 tracking-wide uppercase">
            <Zap className="w-3 h-3" />
            AI Workflow Builder
          </div>
          <h1 className="text-3xl font-bold text-foreground tracking-tight">My Workflows</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {loading ? '' : `${workflows.length} workflow${workflows.length !== 1 ? 's' : ''}`}
          </p>
        </div>
        <CreateWorkflowModal />
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 rounded-2xl border border-border shimmer" />
          ))}
        </div>
      ) : workflows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-28 border border-dashed border-border/60 rounded-2xl bg-card/30">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <Sparkles className="w-6 h-6 text-primary" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1.5">No workflows yet</h3>
          <p className="text-sm text-muted-foreground mb-6 text-center max-w-xs">
            Create your first AI workflow to start automating image processing and generation.
          </p>
          <CreateWorkflowModal />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {workflows.map((workflow) => (
            <WorkflowCard
              key={workflow.id}
              workflow={workflow}
              onDelete={handleDelete}
              onRename={handleRename}
            />
          ))}
        </div>
      )}
    </div>
  )
}
