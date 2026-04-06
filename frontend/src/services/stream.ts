export interface StreamOptions {
  onChunk?: (chunk: string) => void
  onComplete?: (data: any) => void
  onError?: (error: Error) => void
  signal?: AbortSignal
}

export class StreamService {
  static async streamFromSSE(url: string, options: StreamOptions = {}): Promise<void> {
    return new Promise((resolve, reject) => {
      const eventSource = new EventSource(url)
      let completed = false

      eventSource.addEventListener('message', (event) => {
        try {
          const data = JSON.parse(event.data)

          if (data.type === 'chunk' && options.onChunk) {
            options.onChunk(data.content)
          } else if (data.type === 'complete') {
            completed = true
            if (options.onComplete) {
              options.onComplete(data.result || data.artifact)
            }
            eventSource.close()
            resolve()
          } else if (data.type === 'error') {
            throw new Error(data.message || 'Stream error')
          }
        } catch (error) {
          if (options.onError) {
            options.onError(error instanceof Error ? error : new Error(String(error)))
          }
          eventSource.close()
          reject(error)
        }
      })

      eventSource.addEventListener('error', () => {
        if (!completed) {
          const error = new Error('EventSource connection failed')
          if (options.onError) {
            options.onError(error)
          }
          eventSource.close()
          reject(error)
        }
      })

      if (options.signal) {
        options.signal.addEventListener('abort', () => {
          eventSource.close()
          reject(new Error('Stream aborted'))
        })
      }
    })
  }

  static async streamFromFetch(
    url: string,
    options: StreamOptions & { method?: string; body?: any } = {},
  ): Promise<void> {
    const response = await fetch(url, {
      method: options.method || 'GET',
      body: options.body ? JSON.stringify(options.body) : undefined,
      headers: {
        'Content-Type': 'application/json',
      },
      signal: options.signal,
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    if (!response.body) {
      throw new Error('Response has no body')
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()

        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')

        for (let i = 0; i < lines.length - 1; i++) {
          const line = lines[i].trim()
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6))

              if (data.type === 'chunk' && options.onChunk) {
                options.onChunk(data.content)
              } else if (data.type === 'complete') {
                if (options.onComplete) {
                  options.onComplete(data.result || data.artifact)
                }
                return
              } else if (data.type === 'error') {
                throw new Error(data.message || 'Stream error')
              }
            } catch (error) {
              if (error instanceof SyntaxError) {
                console.warn('Failed to parse SSE data:', line)
              } else {
                throw error
              }
            }
          }
        }

        buffer = lines[lines.length - 1]
      }

      if (buffer.trim()) {
        const line = buffer.trim()
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6))
          if (data.type === 'complete' && options.onComplete) {
            options.onComplete(data.result || data.artifact)
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }
}

export async function parseServerSentEvents(
  response: Response,
  onData: (data: any) => void,
): Promise<void> {
  if (!response.body) {
    throw new Error('Response has no body')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')

      for (let i = 0; i < lines.length - 1; i++) {
        const line = lines[i].trim()
        if (line.startsWith('data: ')) {
          try {
            const data = JSON.parse(line.slice(6))
            onData(data)
          } catch (error) {
            console.warn('Failed to parse SSE data:', line)
          }
        }
      }

      buffer = lines[lines.length - 1]
    }
  } finally {
    reader.releaseLock()
  }
}
