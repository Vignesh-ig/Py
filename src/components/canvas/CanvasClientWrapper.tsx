'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { ReactFlowProvider, useReactFlow } from 'reactflow'
import { useFlowStore } from '@/store/useFlowStore'
import { FlowCanvas } from './FlowCanvas'
import { HistorySidebar } from './HistorySidebar'
import {
  Play,
  Square,
  ChevronLeft,
  Save,
  Clock,
  Undo2,
  Redo2,
  Download,
  Upload,
  CheckCheck,
} from 'lucide-react'
import Link from 'next/link'
import { UserButton } from '@clerk/nextjs'
import type { Node, Edge } from 'reactflow'

interface Props {
  workflowId: string
  workflowName: string
  initialNodes: Node[]
  initialEdges: Edge[]
}

function CanvasHeader({ workflowId, workflowName }: { workflowId: string; workflowName: string }) {
  const isHistoryOpen = useFlowStore((s) => s.isHistoryOpen)
  const setIsHistoryOpen = useFlowStore((s) => s.setIsHistoryOpen)
  const isSaving = useFlowStore((s) => s.isSaving)
  // FIX 1: Subscribe to nodes/edges only for the auto-save trigger.
  // We use shallow equality so reference-equal arrays don't re-trigger.
  const nodes = useFlowStore((s) => s.nodes)
  const edges = useFlowStore((s) => s.edges)
  const undo = useFlowStore((s) => s.undo)
  const redo = useFlowStore((s) => s.redo)
  const exportWorkflow = useFlowStore((s) => s.exportWorkflow)
  const importWorkflow = useFlowStore((s) => s.importWorkflow)
  const setRunHandler = useFlowStore((s) => s.setRunHandler)
  const { getNodes } = useReactFlow()

  const [isRunning, setIsRunning] = useState(false)
  const [currentRunId, setCurrentRunId] = useState<string | null>(null)
  const [savedFlash, setSavedFlash] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  // FIX 1: Track whether a run is active so auto-save skips during polling
  const isRunningRef = useRef(false)

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearTimeout(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }, [])

  const handleSave = useCallback(async () => {
    // FIX 1: Guard against concurrent saves
    if (useFlowStore.getState().isSaving) return
    useFlowStore.getState().setIsSaving(true)
    try {
      const { nodes, edges } = useFlowStore.getState()
      const res = await fetch(`/api/workflows/${workflowId}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes, edges }),
      })
      if (res.ok) {
        useFlowStore.getState().setLastSavedAt(new Date())
        setSavedFlash(true)
        setTimeout(() => setSavedFlash(false), 2000)
      } else {
        const errText = await res.text()
        console.error('Save failed:', errText)
        alert('Failed to save workflow. See console for details.')
      }
    } catch (err) {
      console.error('Save exception:', err)
      alert('Exception while saving: ' + String(err))
    } finally {
      useFlowStore.getState().setIsSaving(false)
    }
  }, [workflowId])

  // FIX 1: Auto-save debounce — skip while a workflow run is active (polling
  // calls setNodeRunStatus which mutates nodes and would reset the timer
  // continuously, preventing the save from ever firing during a run).
  // We also skip if a save is already in flight.
  const nodesLen = nodes.length
  const edgesLen = edges.length
  useEffect(() => {
    if (isRunningRef.current) return           // don't auto-save mid-run
    if (nodesLen === 0 && edgesLen === 0) return // nothing to save yet

    const timer = setTimeout(() => {
      // Re-check isSaving at fire-time, not at schedule-time
      if (!useFlowStore.getState().isSaving) {
        handleSave()
      }
    }, 2000)
    return () => clearTimeout(timer)
    // Depend on the *lengths* + stable handleSave, not the full arrays.
    // Structural changes (add/remove nodes, add/remove edges) trigger a save;
    // run-status patches (which don't change length) do not reset the timer.
  }, [nodesLen, edgesLen, handleSave])

  const pollRunStatus = useCallback(
    (runId: string) => {
      stopPolling()

      const poll = async () => {
        try {
          const res = await fetch(`/api/workflows/${workflowId}/runs/${runId}`)
          if (res.ok) {
            const runData = await res.json()
            runData.nodeRuns?.forEach(
              (nr: {
                nodeId: string
                status: string
                output: unknown
                inputs?: unknown
                durationMs: number
                errorMessage?: string
              }) => {
                useFlowStore.getState().setNodeRunStatus(nr.nodeId, {
                  status: nr.status as 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'SKIPPED',
                  output: nr.output,
                  inputs: nr.inputs,
                  durationMs: nr.durationMs,
                  errorMessage: nr.errorMessage,
                })
              }
            )
            if (runData.status === 'SUCCESS' || runData.status === 'FAILED') {
              isRunningRef.current = false // FIX 1: re-enable auto-save
              setIsRunning(false)
              setCurrentRunId(null)
              const runsRes = await fetch(`/api/workflows/${workflowId}/runs`)
              if (runsRes.ok) useFlowStore.getState().setRuns(await runsRes.json())
              return
            }
          } else {
            isRunningRef.current = false // FIX 1
            setIsRunning(false)
            setCurrentRunId(null)
            return
          }
        } catch {
          // network blip — keep polling
        }

        pollIntervalRef.current = setTimeout(poll, 1500)
      }

      pollIntervalRef.current = setTimeout(poll, 1500)
    },
    [workflowId, stopPolling]
  )

  const handleRun = useCallback(
    async (targetNodeIds?: string[]) => {
      isRunningRef.current = true // FIX 1: block auto-save during run
      setIsRunning(true)
      useFlowStore.getState().clearRunStatuses()
      await handleSave()

      try {
        const res = await fetch(`/api/workflows/${workflowId}/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nodeIds: targetNodeIds }),
        })
        if (res.ok) {
          const data = await res.json()
          useFlowStore.getState().setCurrentRun(data.workflowRunId)
          setCurrentRunId(data.workflowRunId)
          setIsHistoryOpen(true)
          pollRunStatus(data.workflowRunId)
        } else {
          let errorData
          try {
            errorData = await res.json()
          } catch {
            errorData = await res.text()
          }
          console.error(`[handleRun] API error (Status: ${res.status}):`, errorData)
          isRunningRef.current = false // FIX 1
          setIsRunning(false)
        }
      } catch (err) {
        console.error('[handleRun] fetch error:', err)
        isRunningRef.current = false // FIX 1
        setIsRunning(false)
      }
    },
    [workflowId, handleSave, pollRunStatus, setIsHistoryOpen]
  )

  const handleStop = useCallback(async () => {
    if (!currentRunId) return
    stopPolling()
    isRunningRef.current = false // FIX 1
    setIsRunning(false)
    try {
      await fetch(`/api/workflows/${workflowId}/stop`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflowRunId: currentRunId }),
      })
      const runsRes = await fetch(`/api/workflows/${workflowId}/runs`)
      if (runsRes.ok) useFlowStore.getState().setRuns(await runsRes.json())
    } catch (err) {
      console.error('[handleStop] error:', err)
    }
    setCurrentRunId(null)
    useFlowStore.getState().setCurrentRun(null)
  }, [currentRunId, workflowId, stopPolling])

  useEffect(() => {
    setRunHandler(handleRun)
    return () => {
      setRunHandler(null)
      stopPolling()
    }
  }, [handleRun, setRunHandler, stopPolling])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        handleSave()
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo, redo, handleSave])

  const handleRunSelected = () => {
    const selected = getNodes().filter((n) => n.selected).map((n) => n.id)
    if (selected.length > 0) handleRun(selected)
    else handleRun()
  }

  const handleExport = () => {
    const json = exportWorkflow()
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${workflowName.replace(/\s+/g, '-').toLowerCase()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      importWorkflow(reader.result as string)
      handleSave()
    }
    reader.readAsText(file)
    e.target.value = ''
  }

  return (
    <>
      <div className="absolute top-4 left-4 right-4 flex justify-between items-start z-10 pointer-events-none">
        {/* LEFT — back + name + actions */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Brand + name pill */}
          <div className="flex items-center gap-2 toolbar-pill px-2 py-1.5 h-10">
            <Link
              href="/dashboard"
              className="p-1 rounded-full hover:bg-black/5 text-gray-500 hover:text-gray-800 transition-colors"
              title="Back to dashboard"
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>
            <div className="w-px h-4 bg-black/8" />
            <h1 className="font-semibold text-sm text-gray-800 px-1 max-w-[180px] truncate">{workflowName}</h1>
          </div>

          {/* Actions pill */}
          <div className="flex items-center gap-0.5 toolbar-pill px-1.5 h-10">
            <button onClick={undo} className="p-2 rounded-full hover:bg-black/5 text-gray-500 hover:text-gray-800 transition-colors" title="Undo (Ctrl+Z)">
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button onClick={redo} className="p-2 rounded-full hover:bg-black/5 text-gray-500 hover:text-gray-800 transition-colors" title="Redo (Ctrl+Y)">
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <div className="w-px h-4 bg-black/8 mx-0.5" />
            <button onClick={handleExport} className="p-2 rounded-full hover:bg-black/5 text-gray-500 hover:text-gray-800 transition-colors" title="Export JSON">
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button onClick={() => fileInputRef.current?.click()} className="p-2 rounded-full hover:bg-black/5 text-gray-500 hover:text-gray-800 transition-colors" title="Import JSON">
              <Download className="w-3.5 h-3.5" />
            </button>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
          </div>

          {/* Save pill */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            title="Save (Ctrl+S)"
            className={`flex items-center gap-1.5 h-10 px-3.5 text-xs font-medium transition-all rounded-full border shadow-sm ${
              savedFlash
                ? 'bg-green-50 border-green-200 text-green-600 shadow-green-100'
                : isSaving
                  ? 'bg-white border-gray-200 text-gray-400'
                  : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50 hover:border-gray-300'
            } disabled:cursor-not-allowed`}
          >
            {savedFlash ? (
              <><CheckCheck className="w-3.5 h-3.5" /> Saved</>
            ) : isSaving ? (
              <><Save className="w-3.5 h-3.5 animate-spin" /> Saving…</>
            ) : (
              <><Save className="w-3.5 h-3.5" /> Save</>
            )}
          </button>
        </div>

        {/* RIGHT — Run/Stop + History + Avatar */}
        <div className="flex items-center gap-2 pointer-events-auto h-10">
          {/* Run / Stop */}
          {isRunning ? (
            <button
              id="stop-workflow-btn"
              onClick={handleStop}
              className="flex items-center gap-1.5 px-5 h-10 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs font-semibold shadow-lg shadow-red-500/30 transition-all hover:shadow-red-500/50 hover:-translate-y-px active:translate-y-0"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              id="run-workflow-btn"
              onClick={handleRunSelected}
              className="flex items-center gap-1.5 px-5 h-10 bg-violet-600 hover:bg-violet-700 text-white rounded-full text-xs font-semibold shadow-lg shadow-violet-500/30 transition-all hover:shadow-violet-500/50 hover:-translate-y-px active:translate-y-0"
            >
              <Play className="w-3 h-3 fill-current" />
              Run
            </button>
          )}

          {/* History toggle */}
          <button
            id="history-btn"
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            title="Run history"
            className={`flex items-center justify-center w-10 h-10 rounded-full border text-xs font-medium transition-all shadow-sm ${
              isHistoryOpen
                ? 'bg-violet-50 border-violet-200 text-violet-600 shadow-violet-100'
                : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-500 hover:text-gray-800'
            }`}
          >
            <Clock className="w-4 h-4" />
          </button>

          {/* Avatar */}
          <div className="flex items-center justify-center w-10 h-10 border border-gray-200 bg-white rounded-full shadow-sm">
            <UserButton />
          </div>
        </div>
      </div>
    </>
  )
}

export function CanvasClientWrapper({ workflowId, workflowName, initialNodes, initialEdges }: Props) {
  const setWorkflow = useFlowStore((s) => s.setWorkflow)

  useEffect(() => {
    setWorkflow(workflowId, workflowName, initialNodes, initialEdges)
  }, [workflowId, workflowName, initialNodes, initialEdges, setWorkflow])

  return (
    <div className="flex h-screen w-full bg-[#f0f1f5] overflow-hidden">
      <div className="flex flex-1 flex-col relative">
        <ReactFlowProvider>
          <CanvasHeader workflowId={workflowId} workflowName={workflowName} />
          <div className="flex flex-1 overflow-hidden relative">
            <FlowCanvas workflowId={workflowId} />
            <HistorySidebar workflowId={workflowId} />
          </div>
        </ReactFlowProvider>
      </div>
    </div>
  )
}
