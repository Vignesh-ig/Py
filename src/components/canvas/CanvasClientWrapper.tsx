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
  Menu,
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

  const stopPolling = useCallback(() => {
    if (pollIntervalRef.current) {
      clearTimeout(pollIntervalRef.current)
      pollIntervalRef.current = null
    }
  }, [])

  const handleSave = useCallback(async () => {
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

  const pollRunStatus = useCallback(
    (runId: string) => {
      stopPolling()
      
      const poll = async () => {
        try {
          const res = await fetch(`/api/workflows/${workflowId}/runs/${runId}`)
          if (res.ok) {
            const runData = await res.json()
            runData.nodeRuns?.forEach(
              (nr: { nodeId: string; status: string; output: unknown; inputs?: unknown; durationMs: number; errorMessage?: string }) => {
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
              setIsRunning(false)
              setCurrentRunId(null)
              const runsRes = await fetch(`/api/workflows/${workflowId}/runs`)
              if (runsRes.ok) useFlowStore.getState().setRuns(await runsRes.json())
              return // Stop polling
            }
          } else {
            setIsRunning(false)
            setCurrentRunId(null)
            return // Stop polling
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
          setIsRunning(false)
        }
      } catch (err) {
        console.error('[handleRun] fetch error:', err)
        setIsRunning(false)
      }
    },
    [workflowId, handleSave, pollRunStatus, setIsHistoryOpen]
  )

  const handleStop = useCallback(async () => {
    if (!currentRunId) return
    stopPolling()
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
        {/* LEFT — back + name + undo/redo/export */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="flex items-center gap-3 bg-white border border-gray-200 rounded-full shadow-sm px-1 py-1 h-10">
            <Link
              href="/dashboard"
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>
            <h1 className="font-medium text-sm text-gray-900 pr-4">{workflowName}</h1>
          </div>
          <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-full shadow-sm px-2 h-10">
            <button onClick={undo} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500" title="Undo (Ctrl+Z)">
              <Undo2 className="w-4 h-4" />
            </button>
            <button onClick={redo} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500" title="Redo (Ctrl+Y)">
              <Redo2 className="w-4 h-4" />
            </button>
            <button onClick={handleExport} className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500" title="Export JSON">
              <Upload className="w-4 h-4" />
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-1.5 rounded-full hover:bg-gray-100 text-gray-500"
              title="Import JSON"
            >
              <Download className="w-4 h-4" />
            </button>
            <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleImport} />
          </div>

          {/* Save button */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className={`flex items-center gap-1.5 h-10 px-3 rounded-full border shadow-sm text-xs font-medium transition-all ${
              savedFlash
                ? 'bg-green-50 border-green-200 text-green-600'
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            } disabled:opacity-50`}
            title="Save (Ctrl+S)"
          >
            {savedFlash ? (
              <>
                <CheckCheck className="w-3.5 h-3.5" />
                Saved
              </>
            ) : isSaving ? (
              <>
                <Save className="w-3.5 h-3.5 animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                Save
              </>
            )}
          </button>
        </div>

        {/* RIGHT — cost display + Run/Stop + History */}
        <div className="flex items-center gap-2 pointer-events-auto h-10">
          <div className="flex items-center gap-4 bg-white border border-gray-200 rounded-full shadow-sm px-4 h-full text-xs font-medium text-gray-600">
            <div className="flex items-center gap-1.5">
              <Menu className="w-3.5 h-3.5" />
              <span>Est 1.72 M</span>
            </div>
            <div className="w-px h-3 bg-gray-200" />
            <div className="flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" />
              <span>Bal 0.00 M</span>
            </div>
          </div>

          {/* Run / Stop toggle */}
          {isRunning ? (
            <button
              id="stop-workflow-btn"
              onClick={handleStop}
              className="flex items-center justify-center gap-1.5 px-4 h-10 bg-red-500 hover:bg-red-600 text-white rounded-full shadow-sm transition-colors text-xs font-medium"
              title="Stop workflow"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop
            </button>
          ) : (
            <button
              id="run-workflow-btn"
              onClick={handleRunSelected}
              className="flex items-center justify-center gap-1.5 px-4 h-10 bg-indigo-500 hover:bg-indigo-600 text-white rounded-full shadow-sm transition-colors text-xs font-medium"
              title="Run workflow (or selected nodes)"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Run
            </button>
          )}

          {/* History toggle */}
          <button
            id="history-btn"
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            className={`flex items-center justify-center w-10 h-10 border rounded-full shadow-sm transition-colors ${
              isHistoryOpen
                ? 'bg-indigo-50 border-indigo-200 text-indigo-600'
                : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-600'
            }`}
            title="Run history"
          >
            <Clock className="w-4 h-4" />
          </button>
          
          <div className="flex items-center justify-center w-10 h-10 border border-gray-200 bg-white rounded-full shadow-sm pointer-events-auto">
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
    <div className="flex h-screen w-full bg-[#f8f9fa] overflow-hidden">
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
