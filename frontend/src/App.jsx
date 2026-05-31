import { useState, useRef, useCallback, useEffect } from 'react'
import EditorPane from './components/EditorPane'
import ToastContainer, { useToast } from './components/Toast'
import useWebSocket from './hooks/useWebSocket'

const API = 'http://localhost:8000'

function LoginPage({ onAuth }) {
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const containerRef = useRef(null)
  const spotlightRef = useRef(null)
  const inputRef = useRef(null)
  const rafRef = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [mode])

  const handleMouse = (e) => {
    if (!containerRef.current || !spotlightRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      spotlightRef.current.style.left = x + '%'
      spotlightRef.current.style.top = y + '%'
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const res = await fetch(`${API}/api/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      if (!res.ok) {
        const text = await res.text()
        throw new Error(text)
      }
      const data = await res.json()
      localStorage.setItem('token', data.token)
      localStorage.setItem('username', data.username)
      onAuth(data.token, data.username)
    } catch (err) {
      setError(err.message)
    }
  }

  const parsedError = error
    ? (error.includes('{"detail":') ? (() => { try { return JSON.parse(error).detail } catch { return error } })() : error)
    : ''

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouse}
      className="h-screen w-screen flex items-center justify-center relative overflow-hidden bg-[#0a0a0a]"
    >
      <div
        ref={spotlightRef}
        className="absolute pointer-events-none will-change-[left,top]"
        style={{
          left: '50%',
          top: '50%',
          width: '550px',
          height: '550px',
          transform: 'translate(-50%, -50%)',
          background: 'radial-gradient(circle at center, rgba(255,255,255,0.04) 0%, transparent 60%)',
        }}
      />

      <div className="absolute left-10 top-0 bottom-0 flex flex-col justify-center gap-20 pointer-events-none opacity-25">
        <div className="w-px h-20 bg-white/10 animate-float-1" />
        <div className="w-px h-28 bg-white/10 animate-float-2" />
        <div className="w-px h-12 bg-white/10 animate-float-3" />
      </div>

      <div className="absolute right-14 top-1/3 pointer-events-none opacity-20">
        <div className="w-40 h-px bg-white/10 animate-float-4" />
      </div>

      <form onSubmit={handleSubmit} className="relative flex flex-col items-center gap-8 w-64 animate-fade-in">
        <div className="text-[10px] tracking-[0.2em] text-zinc-600 uppercase select-none">
          code_refactor
        </div>

        <div className="w-full flex flex-col gap-5">
          <input
            ref={inputRef}
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full bg-transparent border-b border-zinc-800 pb-2 pl-0 text-sm text-zinc-200 outline-none placeholder-zinc-600 transition-all duration-300 focus:border-zinc-400"
            placeholder="username"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-transparent border-b border-zinc-800 pb-2 pl-0 text-sm text-zinc-200 outline-none placeholder-zinc-600 transition-all duration-300 focus:border-zinc-400"
            placeholder="password"
          />
        </div>

        <div className="w-full flex flex-col items-center gap-3.5">
          <button
            type="submit"
            className="w-full py-2.5 text-xs tracking-widest text-zinc-400 border border-zinc-800 hover:border-zinc-500 hover:text-zinc-200 transition-all duration-300"
          >
            {mode === 'login' ? 'sign in' : 'create account'}
          </button>
          <button
            type="button"
            onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }}
            className="text-[11px] text-zinc-700 hover:text-zinc-400 transition-colors duration-300"
          >
            {mode === 'login' ? 'create account →' : '← sign in'}
          </button>
        </div>
      </form>

      {error && (
        <div
          className="absolute inset-0 bg-black/70 flex items-center justify-center z-40 animate-fade-in"
          onClick={() => setError('')}
        >
          <div
            className="bg-[#141414] border border-zinc-800 p-6 w-64 flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-xs text-zinc-400 text-center leading-relaxed">{parsedError}</div>
            <button
              onClick={() => setError('')}
              className="text-xs text-zinc-500 border border-zinc-800 px-4 py-1.5 hover:border-zinc-500 hover:text-zinc-200 transition-all duration-300"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function ChatMessage({ msg }) {
  const [expanded, setExpanded] = useState(false)
  const lines = msg.content.split('\n')
  const preview = lines.length > 4 ? lines.slice(0, 4).join('\n') + '\n...' : msg.content

  return (
    <div className="border-b border-zinc-800/30 last:border-b-0">
      <div className="px-4 py-2.5">
        <div className="flex items-center gap-2 mb-1.5">
          <span className={`text-[11px] font-medium ${msg.role === 'user' ? 'text-zinc-400' : 'text-zinc-400'}`}>
            {'>'} {msg.role === 'user' ? 'input' : 'refactored'}
          </span>
          {lines.length > 4 && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="text-[10px] text-zinc-600 hover:text-zinc-400 transition-colors"
            >
              [{expanded ? 'collapse' : 'expand'}]
            </button>
          )}
        </div>
        <pre className="text-[12px] text-zinc-300 leading-relaxed font-mono whitespace-pre-wrap overflow-x-auto">
          {expanded ? msg.content : preview}
        </pre>
      </div>
    </div>
  )
}

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'))
  const [username, setUsername] = useState(localStorage.getItem('username') || '')
  const [sessions, setSessions] = useState([])
  const [activeSession, setActiveSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [inputCode, setInputCode] = useState('')
  const [language, setLanguage] = useState('python')
  const [isStreaming, setIsStreaming] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { toasts, notify, dismiss } = useToast()
  const outputRef = useRef(null)
  const wsRef = useRef(null)
  const { connect } = useWebSocket()
  const chatRef = useRef(null)

  const api = useCallback(async (path, options = {}) => {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers['Authorization'] = `Bearer ${token}`
    const res = await fetch(`${API}${path}`, { ...options, headers: { ...headers, ...options.headers } })
    if (!res.ok) {
      const text = await res.text()
      if (res.status === 401) {
        localStorage.removeItem('token')
        localStorage.removeItem('username')
        setToken(null)
        setUsername('')
      }
      throw new Error(text)
    }
    return res.json()
  }, [token])

  const fetchSessions = useCallback(async () => {
    try {
      const data = await api('/api/sessions')
      setSessions(data)
    } catch (err) {
      if (token) notify(err.message, 'error')
    }
  }, [api, token, notify])

  const fetchMessages = useCallback(async (sessionId) => {
    try {
      const data = await api(`/api/sessions/${sessionId}/messages`)
      setMessages(data)
    } catch (err) {
      notify(err.message, 'error')
    }
  }, [api])

  useEffect(() => {
    if (token) fetchSessions()
  }, [token, fetchSessions])

  useEffect(() => {
    if (activeSession) {
      fetchMessages(activeSession.id)
      setInputCode('')
      setLanguage(activeSession.language || 'python')
      outputRef.current?.clear()
    }
  }, [activeSession, fetchMessages])

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages])

  const handleAuth = (newToken, newUsername) => {
    setToken(newToken)
    setUsername(newUsername)
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    setToken(null)
    setUsername('')
    setSessions([])
    setActiveSession(null)
    setMessages([])
  }

  const handleNewSession = async () => {
    try {
      const data = await api('/api/sessions', {
        method: 'POST',
        body: JSON.stringify({ language, title: 'New Chat' }),
      })
      setActiveSession(data)
      setInputCode('')
      outputRef.current?.clear()
      setMessages([])
      await fetchSessions()
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleSelectSession = (session) => {
    setActiveSession(session)
  }

  const handleDeleteSession = async (e, sessionId) => {
    e.stopPropagation()
    try {
      await api(`/api/sessions/${sessionId}`, { method: 'DELETE' })
      if (activeSession?.id === sessionId) {
        setActiveSession(null)
        setMessages([])
        setInputCode('')
        outputRef.current?.clear()
      }
      await fetchSessions()
      notify('chat deleted', 'success')
    } catch (err) {
      notify(err.message, 'error')
    }
  }

  const handleRefactor = useCallback(async () => {
    if (!inputCode.trim() || isStreaming) return

    let session = activeSession
    if (!session) {
      try {
        const data = await api('/api/sessions', {
          method: 'POST',
          body: JSON.stringify({ language, title: 'New Chat' }),
        })
        setActiveSession(data)
        session = data
        await fetchSessions()
      } catch (err) {
        notify(err.message, 'error')
        return
      }
    }

    setIsStreaming(true)
    outputRef.current?.clear()

    const ws = connect(
      (chunk) => outputRef.current?.append(chunk),
      () => {
        setIsStreaming(false)
        fetchMessages(session.id)
        fetchSessions()
      },
      (err) => {
        notify(err, 'error')
        setIsStreaming(false)
      }
    )

    ws.onopen = () => {
      ws.send(JSON.stringify({
        source_code: inputCode,
        language,
        session_id: session.id,
        token,
      }))
    }

    wsRef.current = ws
  }, [inputCode, language, isStreaming, activeSession, token, connect, api, fetchSessions, fetchMessages, notify])

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        handleRefactor()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleRefactor])

  if (!token) {
    return <LoginPage onAuth={handleAuth} />
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden">
      {sidebarOpen && (
        <div className="w-56 flex-shrink-0 flex flex-col bg-[#18181b] border-r border-zinc-800/50">
          <div className="p-3 border-b border-zinc-800/30">
            <button
              onClick={handleNewSession}
              className="btn-ghost w-full text-center text-xs py-1.5 border border-zinc-700/30 hover:border-zinc-600/50 transition-colors"
            >
              + new chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto scroll-thin">
            {sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => handleSelectSession(s)}
                className={`px-3 py-2 cursor-pointer border-b border-zinc-800/20 hover:bg-zinc-800/30 transition-colors group ${
                  activeSession?.id === s.id
                    ? 'bg-zinc-800/40 border-l-2 border-l-zinc-400'
                    : 'border-l-2 border-l-transparent'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-300 truncate flex-1">{s.title}</span>
                  <button
                    onClick={(e) => handleDeleteSession(e, s.id)}
                    className="text-[10px] text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity ml-2"
                  >
                    del
                  </button>
                </div>
                <span className="text-[10px] text-zinc-600">{s.language}</span>
              </div>
            ))}
            {sessions.length === 0 && (
              <p className="text-xs text-zinc-600 text-center py-4">no chats yet</p>
            )}
          </div>
          <div className="p-3 border-t border-zinc-800/30">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-500 truncate">{'>'} {username}</span>
              <button onClick={handleLogout} className="btn-ghost text-[10px]">
                logout
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between px-4 py-1.5 border-b border-zinc-800/30 shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="btn-ghost text-xs"
            >
              {sidebarOpen ? '[' : ']'}
            </button>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="select-terminal"
            >
              <option value="python">python</option>
              <option value="javascript">javascript</option>
              <option value="typescript">typescript</option>
              <option value="java">java</option>
              <option value="cpp">c++</option>
              <option value="c">c</option>
              <option value="rust">rust</option>
              <option value="go">go</option>
              <option value="r">r</option>
              <option value="sql">sql</option>
              <option value="html">html</option>
              <option value="css">css</option>
              <option value="json">json</option>
              <option value="markdown">markdown</option>
              <option value="mongodb">mongodb</option>
            </select>
            <span className="text-xs text-zinc-600 truncate max-w-40">
              {activeSession ? `/${activeSession.title}` : '/—'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {isStreaming && (
              <span className="text-xs text-zinc-400/70 animate-pulse">streaming…</span>
            )}
            <span className="text-[10px] text-zinc-600">⌘↵</span>
            <button
              onClick={handleRefactor}
              disabled={isStreaming || !inputCode.trim() || !activeSession}
              className="btn-accent text-xs px-3 py-1"
            >
              refactor →
            </button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0">
          <div className="w-1/2 h-full editor-divider">
            <EditorPane
              value={inputCode}
              onChange={setInputCode}
              language={language}
            />
          </div>
          <div className="w-1/2 h-full">
            <EditorPane
              ref={outputRef}
              readOnly
              language={language}
            />
          </div>
        </div>

        <div
          ref={chatRef}
          className="h-44 shrink-0 overflow-y-auto border-t border-zinc-800/30 bg-[#18181b]/30 scroll-thin"
        >
          {messages.length === 0 ? (
            <p className="text-xs text-zinc-600 text-center py-4">no messages yet</p>
          ) : (
            messages.map((m) => <ChatMessage key={m.id} msg={m} />)
          )}
        </div>
      </div>

      <ToastContainer toasts={toasts} dismiss={dismiss} />
    </div>
  )
}

export default App
