'use client'

import { useFlowStore } from '@/store/useFlowStore'
import { X, Clock, CheckCircle2, XCircle, ChevronRight, ChevronDown, AlertTriangle, Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useState, useCallback, useRef } from 'react'
import { format } from 'date-fns'

function statusBadge(status: string) {
  switch (status) {
    case 'SUCCESS':
      return 'bg-green-500/20 text-green-600 border-green-200'
    case 'FAILED':
      return 'bg-red-500/20 text-red-500 border-red-200'
    case 'RUNNING':
      return 'bg-blue-500/20 text-blue-500 border-blue-200 animate-pulse'
    case 'PENDING':
      return 'bg-yellow-500/20 text-yellow-600 border-yellow-200'
    default:
      return 'bg-gray-100 text-gray-500 border-gray-200'
  }
}

function statusIcon(status: string) {
  switch (status) {
    case 'SUCCESS':
      return <CheckCircle2 className="w-4 h-4 text-green-500" />
    case 'FAILED':
      return <XCircle className="w-4 h-4 text-red-500" />
    case 'RUNNING':
      return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
    default:
      return <AlertTriangle className="w-4 h-4 text-yellow-500" />
  }
}

function scopeLabel(inputs: unknown): string {
  const scope = (inputs as { scope?: string })?.scope
  if (scope === 'single') return 'Single Node'
  if (scope === 'partial') return 'Partial'
  return 'Full Workflow'
}

export function HistorySidebar({ workflowId }: { workflowId: string }) {
  const isHistoryOpen = useFlowStore((s) => s.isHistoryOpen)
  const setIsHistoryOpen = useFlowStore((s) => s.setIsHistoryOpen)
  const runs = useFlowStore((s) => s.runs)
  const setRuns = useFlowStore((s) => s.setRuns)
  const currentRunId = useFlowStore((s) => s.currentRunId)

  const [expandedRunId, setExpandedRunId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const livePollRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchRuns = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/workflows/${workflowId}/runs`)
      if (res.ok) {
        setRuns(await res.json())
      } else {
        setError('Failed to load history')
      }
    } catch {
      setError('Network error — could not load history')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [workflowId, setRuns])

  // Fetch runs when panel opens
  useEffect(() => {
    if (isHistoryOpen) fetchRuns()
  }, [isHistoryOpen, fetchRuns])

  // Live-poll while a run is active
  useEffect(() => {
    if (livePollRef.current) {
      clearTimeout(livePollRef.current)
      livePollRef.current = null
    }
    
    let isMounted = true
    
    if (currentRunId && isHistoryOpen) {
      const poll = async () => {
        await fetchRuns(true)
        if (isMounted && currentRunId && isHistoryOpen) {
          livePollRef.current = setTimeout(poll, 2000)
        }
      }
      livePollRef.current = setTimeout(poll, 2000)
    }
    
    return () => {
      isMounted = false
      if (livePollRef.current) clearTimeout(livePollRef.current)
    }
  }, [currentRunId, isHistoryOpen, fetchRuns])

  // Auto-expand the most recent run
  useEffect(() => {
    if (runs.length > 0 && !expandedRunId) {
      setExpandedRunId(runs[0].id)
    }
  }, [runs, expandedRunId])

  if (!isHistoryOpen) return null

  return (
    <div className="w-80 border-l border-gray-100 bg-white/98 shrink-0 flex flex-col absolute right-0 top-0 bottom-0 z-20 shadow-[−4px_0_24px_rgba(0,0,0,0.06)] animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-gray-400" />
          <h2 className="font-semibold text-gray-900 text-sm">Run History</h2>
          {currentRunId && (
            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-violet-100 text-violet-600 border border-violet-200 font-semibold tracking-wide animate-pulse">
              LIVE
            </span>
          )}
        </div>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => fetchRuns()}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setIsHistoryOpen(false)}
            className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>


      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
            <span className="text-sm text-gray-400">Loading history…</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <XCircle className="w-6 h-6 text-red-400" />
            <span className="text-sm text-red-500">{error}</span>
            <button
              onClick={() => fetchRuns()}
              className="text-xs text-indigo-500 hover:text-indigo-700 underline"
            >
              Retry
            </button>
          </div>
        ) : runs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 gap-2">
            <Clock className="w-8 h-8 text-gray-200" />
            <span className="text-sm text-gray-400">No runs yet</span>
            <span className="text-xs text-gray-300">Click Run to start a workflow</span>
          </div>
        ) : (
          runs.map((run) => {
            const durationMs =
              run.startedAt && run.finishedAt
                ? new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()
                : null
            const isActive = run.id === currentRunId

            return (
              <div
                key={run.id}
                className={`border rounded-xl overflow-hidden transition-all ${
                  isActive
                    ? 'border-blue-200 bg-blue-50/30'
                    : 'border-gray-100 bg-white hover:border-gray-200'
                }`}
              >
                <div
                  className="p-3 flex items-start justify-between cursor-pointer"
                  onClick={() => setExpandedRunId(expandedRunId === run.id ? null : run.id)}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {statusIcon(run.status)}
                      <span className="text-sm font-medium text-gray-800 truncate">
                        Run #{run.id.slice(-6).toUpperCase()}
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full border ${statusBadge(run.status)}`}>
                        {run.status}
                      </span>
                    </div>
                    <div className="text-xs text-gray-400 flex items-center gap-1.5 flex-wrap">
                      <Clock className="w-3 h-3" />
                      {run.startedAt ? format(new Date(run.startedAt), 'MMM d, h:mm a') : 'Just now'}
                      {durationMs != null && (
                        <span className="text-gray-300">· {(durationMs / 1000).toFixed(1)}s</span>
                      )}
                    </div>
                    <div className="text-[10px] text-gray-400 mt-0.5">{scopeLabel(run.inputs)}</div>
                  </div>
                  <div className="text-gray-400 ml-2 shrink-0 mt-0.5">
                    {expandedRunId === run.id ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </div>
                </div>

                {expandedRunId === run.id && run.nodeRuns && (
                  <div className="border-t border-gray-100 bg-gray-50/50 px-3 py-2 space-y-1.5">
                    {run.nodeRuns.map((nr) => (
                      <div key={nr.id} className="flex flex-col gap-0.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 text-gray-700 min-w-0">
                            <span className="text-gray-300">⊢</span>
                            <span className="truncate max-w-[140px]">
                              {(nr as { nodeLabel?: string }).nodeLabel ?? nr.nodeId}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {nr.status === 'SUCCESS' ? (
                              <span className="text-green-500 text-[11px]">✓</span>
                            ) : nr.status === 'FAILED' ? (
                              <span className="text-red-500 text-[11px]">✗</span>
                            ) : nr.status === 'RUNNING' ? (
                              <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
                            ) : (
                              <span className="text-yellow-500 text-[11px]">⋯</span>
                            )}
                            {nr.durationMs != null && (
                              <span className="text-[10px] text-gray-400">
                                {(nr.durationMs / 1000).toFixed(1)}s
                              </span>
                            )}
                          </div>
                        </div>
                        {nr.output && nr.status === 'SUCCESS' && (
                          <div className="ml-4 text-[10px] text-gray-400 truncate">
                            → {JSON.stringify(nr.output).slice(0, 70)}
                          </div>
                        )}
                        {(nr as { errorMessage?: string }).errorMessage && (
                          <div className="ml-4 text-[10px] text-red-400 whitespace-pre-wrap break-words">
                            ✗ {(nr as { errorMessage?: string }).errorMessage}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
