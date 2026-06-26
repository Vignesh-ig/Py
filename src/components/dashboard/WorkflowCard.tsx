'use client'

import { formatDistanceToNow } from 'date-fns'
import { MoreVertical, Play, Edit2, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

interface WorkflowCardProps {
  workflow: {
    id: string
    name: string
    updatedAt: string
    status: string
  }
  onDelete: (id: string) => void
  onRename: (id: string, newName: string) => void
}

function statusBadge(status: string) {
  const s = status.toUpperCase()
  if (s === 'DRAFT') return 'bg-secondary text-secondary-foreground'
  if (s === 'RUNNING') return 'bg-yellow-500/20 text-yellow-500'
  if (s === 'FAILED') return 'bg-red-500/20 text-red-400'
  return 'bg-green-500/20 text-green-500'
}

export function WorkflowCard({ workflow, onDelete, onRename }: WorkflowCardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(workflow.name)
  const [showMenu, setShowMenu] = useState(false)

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editName.trim() && editName !== workflow.name) {
      onRename(workflow.id, editName)
    }
    setIsEditing(false)
  }

  return (
    <div className="group relative rounded-xl border border-border bg-card p-5 hover:border-primary/50 hover:shadow-md transition-all flex flex-col justify-between">
      <div className="flex justify-between items-start mb-4">
        <div className="bg-primary/20 p-2 rounded-lg text-primary">
          <Play className="w-5 h-5" />
        </div>
        
        <div className="relative">
          <button 
            onClick={() => setShowMenu(!showMenu)}
            className="p-1 text-muted-foreground hover:text-foreground rounded transition-colors"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
          
          {showMenu && (
            <div className="absolute right-0 mt-1 w-36 rounded-md border border-border bg-popover py-1 shadow-lg z-10">
              <Link 
                href={`/canvas/${workflow.id}`}
                className="flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted"
              >
                <Edit2 className="w-4 h-4" /> Open
              </Link>
              <button 
                onClick={() => { setIsEditing(true); setShowMenu(false); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted text-left"
              >
                <Edit2 className="w-4 h-4" /> Rename
              </button>
              <button 
                onClick={() => { onDelete(workflow.id); setShowMenu(false); }}
                className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-muted text-left"
              >
                <Trash2 className="w-4 h-4" /> Delete
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mb-4">
        {isEditing ? (
          <form onSubmit={handleRenameSubmit}>
            <input
              autoFocus
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={() => setIsEditing(false)}
              className="w-full bg-input border border-border rounded px-2 py-1 text-foreground focus:outline-none focus:border-primary"
            />
          </form>
        ) : (
          <Link href={`/canvas/${workflow.id}`} className="block">
            <h3 className="font-semibold text-lg text-foreground hover:text-primary transition-colors truncate">
              {workflow.name}
            </h3>
          </Link>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Edited {formatDistanceToNow(new Date(workflow.updatedAt))} ago</span>
        <div
          className={`px-2 py-0.5 rounded-full capitalize ${statusBadge(workflow.status)}`}
        >
          {workflow.status.toLowerCase()}
        </div>
      </div>
      
      {/* Click outside overlay for menu */}
      {showMenu && (
        <div className="fixed inset-0 z-0" onClick={() => setShowMenu(false)} />
      )}
    </div>
  )
}
