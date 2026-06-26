import { Handle, Position } from 'reactflow'
import { useFlowStore } from '@/store/useFlowStore'
import { CheckCircle2, Loader2 } from 'lucide-react'
import Markdown from 'react-markdown'

export function ResponseNode({ id }: { id: string }) {
  const nodeStatus = useFlowStore((s) => s.nodeRunStatuses[id])
  const status = nodeStatus?.status
  const isRunning = status === 'RUNNING'
  const runOutput = nodeStatus?.output as Record<string, unknown> | undefined

  const ringClass =
    status === 'SUCCESS'
      ? 'border-green-400'
      : status === 'FAILED'
        ? 'border-red-400'
        : status === 'RUNNING'
          ? 'node-running'
          : 'border-gray-100'

  return (
    <div className={`w-[320px] rounded-[16px] bg-white shadow-[0_4px_24px_rgba(0,0,0,0.06)] overflow-hidden border-2 transition-all duration-300 ${ringClass}`}>
      {/* Header */}
      <div className="px-5 py-4 flex justify-between items-center bg-white border-b border-gray-50">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-gray-500" />
          <span className="font-semibold text-gray-900 text-sm">Response</span>
          <div className="w-3 h-3 rounded-full border border-gray-300 text-[8px] flex items-center justify-center text-gray-400 ml-1">i</div>
        </div>
      </div>

      <div className="p-4 pt-6">
        <div className="relative">
          <Handle
            type="target"
            position={Position.Left}
            id="result"
            style={{ top: '12px', left: '-20px', background: '#10b981', border: '2px solid white', width: '12px', height: '12px' }}
          />
          <div className="flex items-center gap-1.5 mb-3">
            <div className="w-2 h-2 rounded-full bg-[#10b981]"></div>
            <div className="text-xs font-medium text-gray-700">result</div>
          </div>
          
          <div className="space-y-3">
            <div className="w-full border-2 border-dashed border-gray-200 rounded-lg p-4 bg-[#f8f9fa] flex flex-col items-center justify-center min-h-[80px] max-h-[500px] overflow-y-auto resize-y gap-4">
              {isRunning ? (
                <div className="flex items-center gap-2 text-indigo-500 font-medium text-xs">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Waiting for workflow to complete…
                </div>
              ) : runOutput?.result ? (
                (Array.isArray(runOutput.result) ? runOutput.result : [runOutput.result]).map((resItem, i) => (
                  <div key={i} className="w-full">
                    {typeof resItem === 'string' && (resItem.startsWith('data:image') || resItem.match(/\.(jpeg|jpg|gif|png|webp)(\?.*)?$/i) || resItem.includes('transloadit.com')) ? (
                      <img src={resItem} alt={`Output ${i}`} className="w-full h-auto rounded shadow-sm border border-gray-100" />
                    ) : typeof resItem === 'string' ? (
                      <div className="text-left text-gray-700 prose prose-sm max-w-none text-xs bg-white p-3 rounded border border-gray-100 shadow-sm overflow-x-auto">
                        <Markdown>{resItem}</Markdown>
                      </div>
                    ) : (
                      <pre className="text-xs text-gray-700 overflow-auto bg-white p-2 rounded border border-gray-100">{JSON.stringify(resItem, null, 2)}</pre>
                    )}
                  </div>
                ))
              ) : (
                <span className="text-gray-400 font-medium text-xs">No output yet</span>
              )}
            </div>

            {/* Fake placeholder block to match screenshot (e.g. gpt_image_2) */}
            <div className="w-full border-2 border-dashed border-gray-200 rounded-lg p-4 bg-[#f8f9fa] flex flex-col items-center justify-center min-h-[60px] opacity-60">
               <span className="text-gray-400 font-medium text-xs">seedance_2.0</span>
               <span className="text-gray-300 text-[10px]">Connect a node</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
