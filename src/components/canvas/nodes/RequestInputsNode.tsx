import { Handle, Position } from 'reactflow'
import { useFlowStore } from '@/store/useFlowStore'
import { Plus, X, Upload, Settings, Headphones, Loader2, CheckCircle2, XCircle } from 'lucide-react'
import { useState, useRef } from 'react'
import { useTransloaditUpload } from '@/lib/transloaditClient'

export function RequestInputsNode({ id, data }: { id: string; data: Record<string, unknown> }) {
  const updateNodeData = useFlowStore((s) => s.updateNodeData)
  const nodeStatus = useFlowStore((s) => s.nodeRunStatuses[id])
  const isRunning = nodeStatus?.status === 'RUNNING'
  const status = nodeStatus?.status
  const [showPicker, setShowPicker] = useState(false)
  const { upload, uploading } = useTransloaditUpload()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [activeField, setActiveField] = useState<{ id: string; type: string } | null>(null)
  // Track per-field uploading/error state so multiple fields work independently
  const [fieldState, setFieldState] = useState<Record<string, { uploading: boolean; error?: string; preview?: string }>>({})

  const fields = (data.fields as Array<{
    id: string
    type: string
    name: string
    label?: string
    value: string
  }>) || []

  const addField = (type: 'text_field' | 'image_field' | 'video_field' | 'audio_field') => {
    const count = fields.filter((f) => f.type.startsWith(type.split('_')[0])).length + 1
    const name = count === 1 ? type : `${type}_${count}`
    const newField = {
      id: `field_${Date.now()}`,
      type,
      name,
      label: name,
      value: '',
    }
    updateNodeData(id, { fields: [...fields, newField] })
    setShowPicker(false)
  }

  const removeField = (fieldId: string) => {
    updateNodeData(id, { fields: fields.filter((f) => f.id !== fieldId) })
  }

  const updateField = (fieldId: string, key: string, val: string) => {
    updateNodeData(id, {
      fields: fields.map((f) => (f.id === fieldId ? { ...f, [key]: val } : f)),
    })
  }

  const handleFilePick = (fieldId: string, type: string) => {
    setActiveField({ id: fieldId, type })
    fileInputRef.current?.click()
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !activeField) return
    const fieldId = activeField.id
    const uploadType = activeField.type.replace('_field', '') as 'image' | 'video' | 'audio'

    // Show local blob preview immediately — no waiting for upload to finish
    const localPreview = URL.createObjectURL(file)
    setFieldState((s) => ({ ...s, [fieldId]: { uploading: true, preview: localPreview } }))

    try {
      const cdnUrl = await upload(file, uploadType)
      // Store only the CDN URL — never the raw base64 blob
      updateField(fieldId, 'value', cdnUrl)
      setFieldState((s) => ({ ...s, [fieldId]: { uploading: false, preview: cdnUrl } }))
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed'
      // Revoke the local blob and surface the error — do NOT fall back to base64
      URL.revokeObjectURL(localPreview)
      setFieldState((s) => ({ ...s, [fieldId]: { uploading: false, error: msg } }))
      console.error('[RequestInputsNode] Transloadit upload failed:', msg)
    }

    e.target.value = ''
    setActiveField(null)
  }

  const ringClass =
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
    <div
      className={`relative w-[320px] rounded-[16px] bg-white shadow-[0_4px_24px_rgba(0,0,0,0.06)] border-2 transition-all duration-300 ${ringClass}`}
    >
      <input ref={fileInputRef} type="file" accept={activeField?.type === 'video_field' ? 'video/*' : activeField?.type === 'audio_field' ? 'audio/*' : 'image/*'} className="hidden" onChange={handleFileChange} />

      <div className="px-5 py-4 flex justify-between items-center bg-white border-b border-gray-50 rounded-t-[14px]">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-gray-500" />
          <span className="font-semibold text-gray-900 text-sm">Request-Inputs</span>
          <div className="w-3 h-3 rounded-full border border-gray-300 text-[8px] flex items-center justify-center text-gray-400 ml-1">i</div>
        </div>
        <div className="flex items-center gap-1.5">
          {status === 'RUNNING' && <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />}
          {status === 'SUCCESS' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
          {status === 'FAILED' && <XCircle className="w-4 h-4 text-red-500" />}
          <button
            onClick={() => setShowPicker(!showPicker)}
            className="text-gray-400 hover:text-gray-600 transition-colors bg-gray-50 hover:bg-gray-100 rounded-md p-1 border border-dashed border-gray-200 nodrag"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-2 space-y-2 pb-4">
        {fields.map((field) => (
          <div key={field.id} className="relative group bg-[#f8f9fa] rounded-xl p-3 border border-transparent hover:border-gray-100 transition-colors">
            <button
              onClick={() => removeField(field.id)}
              className="absolute top-2 right-2 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity z-10"
            >
              <X className="w-3 h-3" />
            </button>

            <div className="flex items-center gap-2 mb-2">
              <Headphones className="w-3.5 h-3.5 text-gray-400" />
              <input
                className="text-xs font-medium bg-transparent outline-none text-gray-700 w-[80%] placeholder-gray-400"
                value={field.name}
                onChange={(e) => {
                  updateField(field.id, 'name', e.target.value)
                  updateField(field.id, 'label', e.target.value)
                }}
                placeholder="Field name"
              />
            </div>

            {field.type === 'text_field' ? (
              <textarea
                className="w-full bg-transparent border border-gray-200 rounded p-2 text-xs text-gray-600 focus:outline-none nodrag cursor-text resize-y min-h-[40px] placeholder-gray-400"
                placeholder="Enter text..."
                value={field.value}
                onChange={(e) => updateField(field.id, 'value', e.target.value)}
              />
            ) : (
              <div
                className="w-full h-20 border border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center bg-white overflow-hidden relative cursor-pointer hover:border-indigo-400 transition-colors mt-2"
                onClick={() => !fieldState[field.id]?.uploading && handleFilePick(field.id, field.type)}
              >
                {fieldState[field.id]?.uploading ? (
                  <>
                    {fieldState[field.id]?.preview && field.type === 'image_field' && (
                      <img src={fieldState[field.id].preview} alt="Preview" className="absolute inset-0 object-cover w-full h-full opacity-40" />
                    )}
                    <span className="text-[10px] text-indigo-500 animate-pulse z-10">Uploading to CDN...</span>
                  </>
                ) : fieldState[field.id]?.error ? (
                  <>
                    <span className="text-[10px] text-red-500 text-center px-2">{fieldState[field.id].error}</span>
                    <span className="text-[9px] text-gray-400 mt-1">Tap to retry</span>
                  </>
                ) : field.value ? (
                  field.type === 'video_field' ? (
                    <video src={field.value} className="object-cover w-full h-full" controls />
                  ) : field.type === 'audio_field' ? (
                    <audio src={field.value} className="w-full h-10 px-2 nodrag" controls />
                  ) : (
                    <img src={field.value} alt="Uploaded" className="object-cover w-full h-full" />
                  )
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-gray-400 mb-1" />
                    <span className="text-[10px] text-gray-400">
                      {field.type === 'video_field' ? 'Upload Video' : field.type === 'audio_field' ? 'Upload Audio' : 'Upload Image'}
                    </span>
                  </>
                )}
              </div>
            )}

            <Handle
              type="source"
              position={Position.Right}
              id={field.name}
              style={{ top: '50%', right: '-8px', background: '#9333ea', border: '2px solid white', width: '12px', height: '12px' }}
            />
          </div>
        ))}

        {showPicker && (
          <div className="absolute left-6 right-6 mt-1 bg-white border border-gray-100 rounded-xl shadow-xl z-50 p-1 nodrag">
            <button
              onClick={() => addField('text_field')}
              className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 rounded-lg"
            >
              Text Input
            </button>
            <button
              onClick={() => addField('image_field')}
              className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 rounded-lg"
            >
              Image Input
            </button>
            <button
              onClick={() => addField('video_field')}
              className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 rounded-lg"
            >
              Video Input
            </button>
            <button
              onClick={() => addField('audio_field')}
              className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 rounded-lg"
            >
              Audio Input
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
