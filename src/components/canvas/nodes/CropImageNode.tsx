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
      <div className="relative mb-2 flex items-center justify-between">
        <Handle
          type="target"
          position={Position.Left}
          id={idStr}
          style={{ top: '50%', left: '-20px', background: '#9ca3af', border: '2px solid white', width: '12px', height: '12px' }}
        />
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-[#9ca3af]" />
          <span className="text-xs font-medium text-gray-700">{label}</span>
        </div>
        <input
          type="number"
          min="0"
          max="100"
          className="w-16 bg-[#f8f9fa] border border-gray-100 rounded-lg px-2 py-1 text-xs text-right text-gray-700 focus:outline-none focus:border-indigo-400 disabled:opacity-50 nodrag cursor-text"
          value={String(data[idStr] ?? defaultVal)}
          onChange={(e) => updateField(idStr, e.target.value)}
          disabled={connected || isRunning}
        />
      </div>
    )
  }

  const croppedUrl = runOutput?.croppedUrl as string | undefined

  const wrapperClass =
    status === 'SUCCESS'
      ? 'border-green-400'
      : status === 'FAILED'
        ? 'border-red-400'
        : status === 'RUNNING'
          ? 'node-running'
          : status === 'PENDING'
            ? 'border-yellow-400'
            : 'border-gray-100'

  return (
    <div className={`relative w-[280px] rounded-[16px] bg-white shadow-[0_4px_24px_rgba(0,0,0,0.06)] overflow-hidden border-2 transition-all duration-300 ${wrapperClass}`}>
      {/* Header */}
      <div className="px-5 py-4 flex justify-between items-center bg-white border-b border-gray-50 relative z-10">
        <div className="flex items-center gap-2">
          <Crop className="w-4 h-4 text-emerald-400" />
          <span className="font-semibold text-gray-900 text-sm">Crop Image</span>
          <div className="w-3 h-3 rounded-full border border-gray-300 text-[8px] flex items-center justify-center text-gray-400 ml-1">i</div>
        </div>
        <div className="flex items-center gap-2">
          {status === 'RUNNING' && <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />}
          {status === 'SUCCESS' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
          {status === 'FAILED' && <XCircle className="w-4 h-4 text-red-500" />}
          {(!status || status === 'PENDING') && (
            <button
              onClick={handleRun}
              className="flex items-center gap-1 bg-green-50 hover:bg-green-100 text-green-600 px-2.5 py-1 rounded-md text-xs font-medium transition-colors border border-green-200"
            >
              <Play className="w-3 h-3 fill-current" />
              Run
            </button>
          )}
          <button className="text-gray-400 hover:text-gray-600 transition-colors p-1">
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
            style={{ top: '50%', left: '-20px', background: '#3b82f6', border: '2px solid white', width: '12px', height: '12px' }}
          />
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#3b82f6]" />
            <div className="text-xs font-medium text-gray-700">Input Image</div>
          </div>
          <div className="text-[10px] text-gray-400">URL (req)</div>
        </div>

        {/* Input Image Display */}
        {!!(runInputs?.['input-image'] || runInputs?.imageUrl || runInputs?.image) && (
          <div className="w-full rounded-lg overflow-hidden border border-gray-100 mb-4 bg-black flex items-center justify-center min-h-[40px]">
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

        <div className="h-px bg-gray-100 my-4" />

        {/* Output Image */}
        <div className="relative">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-medium text-gray-700">Output Image</div>
            <div className="flex items-center gap-1.5">
              <div className="text-[10px] text-gray-400">Output URL</div>
              <div className="w-2 h-2 rounded-full bg-[#10b981]" />
            </div>
          </div>

          {/* Cropped image preview after success */}
          {isRunning ? (
            <div className="w-full h-16 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
              <span className="text-xs text-blue-400">Cropping…</span>
            </div>
          ) : croppedUrl ? (
            <div className="w-full rounded-lg overflow-hidden border border-gray-100">
              <img
                src={croppedUrl}
                alt="Cropped output"
                className="w-full h-auto object-contain max-h-32"
              />
            </div>
          ) : status === 'FAILED' ? (
            <div className="w-full h-12 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center">
              <span className="text-xs text-red-400">Crop failed</span>
            </div>
          ) : null}

          <Handle
            type="source"
            position={Position.Right}
            id="output-image"
            style={{ top: croppedUrl ? '50%' : '12px', right: '-20px', background: '#10b981', border: '2px solid white', width: '12px', height: '12px' }}
          />
        </div>
      </div>
    </div>
  )
}
