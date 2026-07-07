import { Handle, Position } from 'reactflow'
import { useFlowStore } from '@/store/useFlowStore'
import { Crop, MoreHorizontal, Play, Loader2, CheckCircle2, XCircle } from 'lucide-react'



export function CropImageNode({ id, data }: { id: string; data: Record<string, unknown> }) {
  const updateNodeData = useFlowStore((s) => s.updateNodeData)
  const nodeStatus = useFlowStore((s) => s.nodeRunStatuses[id])
  const runHandler = useFlowStore((s) => s.runHandler)
  const edges = useFlowStore((s) => s.edges)

  const status = nodeStatus?.status
  const runOutput = nodeStatus?.output as Record<string, unknown> | undefined
  const runInputs = nodeStatus?.inputs as Record<string, unknown> | undefined
  const isRunning = status === 'RUNNING'

  const handleRun = () => runHandler?.([id])

  const isConnected = (handleId: string) =>
    edges.some((e) => e.target === id && e.targetHandle === handleId)

  const updateField = (key: string, val: string) => updateNodeData(id, { [key]: val })

  const renderField = (label: string, idStr: string, defaultVal: string) => {
    const connected = isConnected(idStr)
    return (
      <div className="relative mb-2.5 flex items-center justify-between group">
        <Handle
          type="target"
          position={Position.Left}
          id={idStr}
          className="react-flow__handle opacity-0 group-hover:opacity-100 transition-opacity"
        />
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-muted-foreground" />
          <span className="text-xs font-medium text-foreground">{label}</span>
        </div>
        <div className="flex items-center bg-secondary/50 border border-border/50 rounded-lg px-2 py-1 focus-within:border-primary/50 focus-within:ring-1 focus-within:ring-primary/20 transition-all">
          <input
            type="number"
            min="0"
            max="100"
            className="w-10 bg-transparent text-xs text-right text-foreground focus:outline-none disabled:opacity-50 nodrag cursor-text placeholder:text-muted-foreground"
            value={String(data[idStr] ?? defaultVal)}
            onChange={(e) => updateField(idStr, e.target.value)}
            disabled={connected || isRunning}
          />
          <span className="text-xs text-muted-foreground ml-1">%</span>
        </div>
      </div>
    )
  }

  const croppedUrl = runOutput?.croppedUrl as string | undefined

  const wrapperClass =
    status === 'SUCCESS'
      ? 'border-green-500/50 shadow-[0_0_15px_rgba(34,197,94,0.2)]'
      : status === 'FAILED'
        ? 'border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.2)]'
        : status === 'RUNNING'
          ? 'node-running'
          : status === 'PENDING'
            ? 'border-yellow-500/50 shadow-[0_0_15px_rgba(234,179,8,0.2)]'
            : 'border-border'

  return (
    <div className={`relative w-[280px] rounded-2xl bg-card shadow-2xl overflow-hidden border transition-all duration-300 ${wrapperClass}`}>
      {/* Header */}
      <div className="px-5 py-3.5 flex justify-between items-center bg-secondary/50 border-b border-border relative z-10">
        <div className="flex items-center gap-2">
          <Crop className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold text-foreground text-sm tracking-tight">Crop Image</span>
          <div className="w-3.5 h-3.5 rounded-full border border-border bg-secondary flex items-center justify-center text-muted-foreground ml-1 text-[9px] font-bold">i</div>
        </div>
        <div className="flex items-center gap-2">
          {status === 'RUNNING' && <Loader2 className="w-4 h-4 text-primary animate-spin" />}
          {status === 'SUCCESS' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
          {status === 'FAILED' && <XCircle className="w-4 h-4 text-red-500" />}
          {(!status || status === 'PENDING') && (
            <button
              onClick={handleRun}
              className="flex items-center gap-1.5 bg-primary/10 hover:bg-primary/20 text-primary px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border border-primary/20"
            >
              <Play className="w-3 h-3 fill-current" />
              Run
            </button>
          )}
          <button className="text-muted-foreground hover:text-foreground transition-colors p-1">
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-4 pt-5 relative z-10">
        {/* Input Image */}
        <div className="relative mb-4 flex items-center justify-between">
          <Handle
            type="target"
            position={Position.Left}
            id="input-image"
            className="react-flow__handle"
          />
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
            <div className="text-xs font-semibold text-foreground">Input Image</div>
          </div>
          <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">URL (req)</div>
        </div>

        {/* Input Image Display */}
        {!!(runInputs?.['input-image'] || runInputs?.imageUrl || runInputs?.image) && (
          <div className="w-full rounded-xl overflow-hidden border border-border mb-4 bg-black/50 flex items-center justify-center min-h-[40px]">
            <img
              src={String(runInputs?.['input-image'] || runInputs?.imageUrl || runInputs?.image)}
              alt="Input image"
              className="w-full h-auto object-contain max-h-32"
            />
          </div>
        )}

        {renderField('X Position (%)', 'x', '0')}
        {renderField('Y Position (%)', 'y', '0')}
        {renderField('Width (%)', 'width', '100')}
        {renderField('Height (%)', 'height', '100')}

        <div className="h-px bg-border/50 my-4" />

        {/* Output Image */}
        <div className="relative">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-semibold text-foreground">Output Image</div>
            <div className="flex items-center gap-1.5">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">Output URL</div>
              <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />
            </div>
          </div>

          {/* Cropped image preview after success */}
          {isRunning ? (
            <div className="w-full h-16 rounded-xl bg-primary/5 border border-primary/20 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
              <span className="text-xs font-medium text-primary">Cropping…</span>
            </div>
          ) : croppedUrl ? (
            <div className="w-full rounded-xl overflow-hidden border border-border bg-black/50">
              <img
                src={croppedUrl}
                alt="Cropped output"
                className="w-full h-auto object-contain max-h-32"
              />
            </div>
          ) : status === 'FAILED' ? (
            <div className="w-full h-12 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
              <span className="text-xs font-medium text-red-400">Crop failed</span>
            </div>
          ) : null}

          <Handle
            type="source"
            position={Position.Right}
            id="output-image"
            className="react-flow__handle"
          />
        </div>
      </div>
    </div>
  )
}
