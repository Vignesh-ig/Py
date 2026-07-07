'use client'

import { useState } from 'react'
import { Plus, X, Wand2, ArrowRight, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'

const SUGGESTIONS = [
  'Marketing Asset Generator',
  'Product Image Cropper',
  'Social Media Pipeline',
  'AI Content Rewriter',
]

export function CreateWorkflowModal() {
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setLoading(true)
    try {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      const data = await res.json()
      if (res.ok) {
        setIsOpen(false)
        setName('')
        router.push(`/canvas/${data.id}`)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const close = () => { setIsOpen(false); setName('') }

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="group flex items-center gap-2.5 bg-primary hover:bg-primary/90 text-white pl-3.5 pr-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-primary/30 hover:shadow-primary/50 hover:-translate-y-px active:translate-y-0 border border-white/10"
      >
        <span className="flex items-center justify-center w-5 h-5 rounded-lg bg-white/20 group-hover:bg-white/30 transition-colors">
          <Plus className="w-3.5 h-3.5" />
        </span>
        New Workflow
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <div className="bg-card w-full max-w-md rounded-2xl border border-border shadow-2xl shadow-black/60 p-6 relative animate-in fade-in zoom-in-95 duration-200">
            {/* Close */}
            <button
              onClick={close}
              className="absolute top-4 right-4 p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Icon + Title */}
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center border border-primary/25">
                <Wand2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">Create Workflow</h2>
                <p className="text-xs text-muted-foreground">Name your AI automation pipeline</p>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label className="block text-xs font-medium text-muted-foreground mb-1.5 uppercase tracking-wide">
                  Workflow Name
                </label>
                <input
                  autoFocus
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Marketing Asset Generator"
                  className="w-full bg-secondary border border-border rounded-xl px-4 py-2.5 text-foreground text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
                  required
                />
              </div>

              {/* Suggestions */}
              {!name && (
                <div className="mb-5">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-2">Quick ideas</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setName(s)}
                        className="text-xs px-2.5 py-1 rounded-lg bg-secondary hover:bg-primary/15 hover:text-primary border border-border hover:border-primary/30 text-muted-foreground transition-all"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={close}
                  className="px-4 py-2 text-sm font-medium text-foreground bg-secondary hover:bg-secondary/70 rounded-xl transition-colors border border-border"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !name.trim()}
                  className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-primary hover:bg-primary/90 rounded-xl transition-all shadow-md shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating…</>
                  ) : (
                    <>Create <ArrowRight className="w-3.5 h-3.5" /></>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
