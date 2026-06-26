'use client'

import { useEffect, useState } from 'react'
import { WorkflowCard } from '@/components/dashboard/WorkflowCard'
import { CreateWorkflowModal } from '@/components/dashboard/CreateWorkflowModal'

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
      if (Array.isArray(data)) {
        setWorkflows(data)
      }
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
      setWorkflows(
        workflows.map((w) => (w.id === id ? { ...w, name: newName } : w))
      )
    } catch (err) {
      console.error('Failed to rename workflow', err)
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-foreground">My Workflows</h1>
        <CreateWorkflowModal />
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      ) : workflows.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-border rounded-xl bg-card/50">
          <h3 className="text-xl font-medium text-foreground mb-2">No workflows yet</h3>
          <p className="text-muted-foreground mb-6">Create your first workflow to get started.</p>
          {/* CreateWorkflowModal button is already in header, but we could duplicate it here */}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
