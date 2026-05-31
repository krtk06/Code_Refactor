import { useCallback } from 'react'

export default function useWebSocket() {
  const connect = useCallback((onChunk, onEnd, onError) => {
    const ws = new WebSocket('ws://localhost:8000/api/stream-refactor')

    ws.onmessage = (e) => {
      if (e.data.startsWith('ERROR:')) {
        onError?.(e.data.replace('ERROR:', ''))
        ws.close()
        return
      }
      onChunk?.(e.data)
    }

    ws.onclose = () => {
      onEnd?.()
    }

    ws.onerror = () => {
      onError?.('WebSocket connection error')
      ws.close()
    }

    return ws
  }, [])

  return { connect }
}
