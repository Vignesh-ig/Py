'use client'

import { useState } from 'react'

async function pollAssembly(assemblyUrl: string, maxAttempts = 30): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(assemblyUrl)
    const data = await res.json()
    if (data.ok === 'ASSEMBLY_COMPLETED') {
      const results = data.results
      const urls: string[] = []
      for (const step of Object.values(results ?? {}) as Array<Array<{ ssl_url?: string; url?: string }>>) {
        for (const file of step) {
          if (file.ssl_url) urls.push(file.ssl_url)
          else if (file.url) urls.push(file.url)
        }
      }
      if (urls[0]) return urls[0]
      throw new Error('No uploaded URL in assembly result')
    }
    if (data.ok === 'ASSEMBLY_CANCELED' || data.error) {
      throw new Error(data.error || 'Upload failed')
    }
    await new Promise((r) => setTimeout(r, 1500))
  }
  throw new Error('Upload timed out')
}

export async function uploadToTransloadit(file: File): Promise<string> {
  const signRes = await fetch('/api/transloadit/sign')
  if (!signRes.ok) throw new Error('Transloadit not configured')
  const { params, signature } = await signRes.json()

  const formData = new FormData()
  formData.append('params', params)
  formData.append('signature', signature)
  formData.append('file', file)

  const res = await fetch('https://api2.transloadit.com/assemblies', {
    method: 'POST',
    body: formData,
  })
  const data = await res.json()
  if (!data.assembly_ssl_url) throw new Error(data.error || 'Upload failed')
  return pollAssembly(data.assembly_ssl_url)
}

export type UploadType = 'image' | 'video' | 'audio'

const ALLOWED: Record<UploadType, string[]> = {
  image: ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-msvideo', 'video/mpeg'],
  audio: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/aac', 'audio/webm'],
}

export function useTransloaditUpload() {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File, type: UploadType = 'image') => {
    setUploading(true)
    setError(null)
    try {
      const allowed = ALLOWED[type]
      if (!allowed.includes(file.type)) {
        throw new Error(`Unsupported ${type} format: ${file.type}`)
      }
      return await uploadToTransloadit(file)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Upload failed'
      setError(msg)
      throw e
    } finally {
      setUploading(false)
    }
  }

  return { upload, uploading, error }
}
