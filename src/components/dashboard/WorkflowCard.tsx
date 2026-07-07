'use client'

import { formatDistanceToNow } from 'date-fns'
import { MoreVertical, Edit2, Trash2, ExternalLink, Activity, Clock, ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import { useState, useRef, useEffect } from 'react'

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

const STATUS_CONFIG: Record<string, { dot: string; badge: string; label: string }> = {
  DRAFT:     { dot: 'bg-gray-500',   badge: 'bg-gray-500/10 text-gray-400 border-gray-500/20',        label: 'Draft' },
  RUNNING:   { dot: 'bg-yellow-400 animate-pulse', badge: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', label: 'Running' },
  FAILED:    { dot: 'bg-red-400',    badge: 'bg-red-500/10 text-red-400 border-red-500/20',            label: 'Failed' },
  COMPLETED: { dot: 'bg-green-400',  badge: 'bg-green-500/10 text-green-400 border-green-500/20',     label: 'Completed' },
  PARTIAL:   { dot: 'bg-orange-400', badge: 'bg-orange-500/10 text-orange-400 border-orange-500/20',  label: 'Partial' },
}

function cardAccent(name: string) {
  const gradients = [
    'from-violet-600/8 to-purple-900/4',
    'from-blue-600/8 to-indigo-900/4',
    'from-emerald-600/8 to-teal-900/4',
    'from-rose-600/8 to-pink-900/4',
    'from-amber-600/8 to-orange-900/4',
  ]
  const idx = name.split('').reduce((a, c) => a + c.charCodeAt(0), 0) % gradients.length
  return gradients[idx]
}

export function WorkflowCard({ workflow, onDelete, onRename }: WorkflowCardProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editName, setEditName] = useState(workflow.name)
  const [showMenu, setShowMenu] = useState(false)
  const [hovered, setHovered] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)

  const cfg = STATUS_CONFIG[workflow.status.toUpperCase()] ?? STATUS_CONFIG.DRAFT

  // Close on click-outside
  useEffect(() => {
    if (!showMenu) return
    const handler = (e: MouseEvent) => {
      if (
        menuRef.current && !menuRef.current.contains(e.target as Node) &&
        btnRef.current && !btnRef.current.contains(e.target as Node)
      ) {
        setShowMenu(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [showMenu])

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editName.trim() && editName !== workflow.name) onRename(workflow.id, editName)
    setIsEditing(false)
  }

  return (
    // No overflow-hidden here — dropdown must escape the card bounds freely
    <div
      className="group relative rounded-2xl border border-border bg-card flex flex-col justify-between hover:border-violet-500/40 transition-all duration-200 hover:shadow-[0_0_0_1px_rgba(124,58,237,0.15),0_8px_32px_rgba(0,0,0,0.45)]"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Gradient accent (clipped manually via border-radius) */}
      <div className={`absolute inset-0 rounded-2xl bg-gradient-to-br ${cardAccent(workflow.name)} pointer-events-none`} />

      {/* ── Top section ── */}
      <div className="relative px-5 pt-5 pb-4">
        <div className="flex items-start justify-between">
          {/* Status badge */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-primary/15 flex items-center justify-center border border-primary/20 shrink-0">
              <Activity className="w-4 h-4 text-primary" />
            </div>
            <span className={`flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full border font-medium ${cfg.badge}`}>
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
              {cfg.label}
            </span>
          </div>

          {/* ⋮ Menu — z-50 so it always floats above adjacent cards */}
          <div className="relative shrink-0">
            <button
              ref={btnRef}
              onClick={() => setShowMenu((v) => !v)}
              className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-secondary/60 transition-colors"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showMenu && (
              <div
                ref={menuRef}
                // Use z-[100] to float above everything; fixed position avoids clipping by any ancestor
                className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-border bg-popover shadow-2xl shadow-black/50 z-[100] py-1 animate-in fade-in zoom-in-95 duration-100"
              >
                <Link
                  href={`/canvas/${workflow.id}`}
                  onClick={() => setShowMenu(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 text-xs text-foreground hover:bg-secondary rounded-lg mx-1 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  Open Canvas
                </Link>
                <button
                  onClick={() => { setIsEditing(true); setShowMenu(false) }}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-xs text-foreground hover:bg-secondary rounded-lg mx-1 transition-colors text-left"
                >
                  <Edit2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  Rename
                </button>
                <div className="my-1 mx-3 h-px bg-border" />
                <button
                  onClick={() => { onDelete(workflow.id); setShowMenu(false) }}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-xs text-destructive hover:bg-red-500/10 rounded-lg mx-1 transition-colors text-left"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Name */}
        <div className="mt-4 min-h-[2.5rem]">
          {isEditing ? (
            <form onSubmit={handleRenameSubmit}>
              <input
                autoFocus
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                onBlur={() => setIsEditing(false)}
                className="w-full bg-secondary border border-border rounded-lg px-3 py-1.5 text-foreground text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50"
              />
            </form>
          ) : (
            <Link href={`/canvas/${workflow.id}`} className="block">
              <h3 className="font-semibold text-base text-foreground hover:text-primary transition-colors leading-snug line-clamp-2">
                {workflow.name}
              </h3>
            </Link>
          )}
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="relative px-5 py-3 border-t border-border/40 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Clock className="w-3 h-3 shrink-0" />
          <span>{formatDistanceToNow(new Date(workflow.updatedAt))} ago</span>
        </div>
        <Link
          href={`/canvas/${workflow.id}`}
          className={`flex items-center gap-0.5 text-[11px] font-semibold text-primary transition-all duration-150 ${
            hovered ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'
          }`}
        >
          Open <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  )
}
