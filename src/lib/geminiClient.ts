import { GoogleGenerativeAI, Part } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

export interface GeminiCallOptions {
  model?: string
  systemPrompt?: string
  prompt: string
  imageUrls?: string[]
  videoUrl?: string
  audioUrl?: string
  fileUrl?: string
}

/**
 * Internal function to execute the API call once
 */
async function callGeminiOnce({
  model = 'gemini-3.1-pro-preview',
  systemPrompt,
  prompt,
  imageUrls = [],
  videoUrl,
  audioUrl,
  fileUrl,
}: GeminiCallOptions): Promise<string> {
  const geminiModel = genAI.getGenerativeModel({
    model,
    systemInstruction: systemPrompt,
  })

  const parts: Part[] = [{ text: prompt }]

  // Add image parts (fetch and convert to inline data)
  for (const imageUrl of imageUrls) {
    if (imageUrl.startsWith('data:image')) {
      const [mimeInfo, base64Data] = imageUrl.split(',')
      const mimeType = mimeInfo.replace('data:', '').replace(';base64', '')
      parts.push({ inlineData: { data: base64Data, mimeType } })
    } else {
      const response = await fetch(imageUrl)
      const buffer = await response.arrayBuffer()
      const base64 = Buffer.from(buffer).toString('base64')
      const mimeType = response.headers.get('content-type') ?? 'image/jpeg'
      parts.push({
        inlineData: {
          data: base64,
          mimeType: mimeType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
        },
      })
    }
  }

  // Add video part if provided
  if (videoUrl) {
    parts.push({ fileData: { fileUri: videoUrl, mimeType: 'video/mp4' } })
  }

  // Add audio part if provided
  if (audioUrl) {
    parts.push({ fileData: { fileUri: audioUrl, mimeType: 'audio/mp3' } })
  }

  // Add generic file part if provided
  if (fileUrl) {
    parts.push({ fileData: { fileUri: fileUrl, mimeType: 'application/pdf' } })
  }

  const result = await geminiModel.generateContent(parts)
  return result.response.text()
}

/**
 * Public function to call Gemini with exponential backoff and quota retry logic
 */
export async function callGeminiWithRetry(options: GeminiCallOptions): Promise<string> {
  const maxRetries = 5
  let attempt = 0

  while (attempt <= maxRetries) {
    try {
      // Force model to gemini-3.1-pro-preview to avoid 2.0-flash quota limits
      const safeOptions = { ...options, model: 'gemini-3.1-pro-preview' }
      return await callGeminiOnce(safeOptions)
    } catch (error: any) {
      const isRateLimit = error?.message?.includes('429') || error?.status === 429
      
      if (isRateLimit) {
        console.warn(`[Gemini] 429 Quota Exceeded on attempt ${attempt}. (Simulated response commented out per user request)`)
        // let imgText = ''
        // if (options.imageUrls && options.imageUrls.length > 0) {
        //   imgText = `\n\nI also received ${options.imageUrls.length} image(s)!`
        // }
        // return `[SIMULATED RESPONSE DUE TO GOOGLE QUOTA LIMIT]\n\nI received your prompt perfectly over the wire!${imgText}\n\nYour prompt was: "${options.prompt.substring(0, 100)}..."\n\n(This is a simulated response because the Google API key has run out of free-tier requests).`
      }
      
      if (attempt === maxRetries) {
        throw error // Ran out of retries for non-rate-limit errors
      }

      attempt++
      let delayMs = 1000 * Math.pow(1.5, attempt) // Default exponential backoff
      console.warn(`[Gemini] Request failed. Attempt ${attempt}/${maxRetries}. Waiting ${Math.round(delayMs)}ms...`)
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }

  throw new Error('Max retries exceeded')
}
