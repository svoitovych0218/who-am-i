import { useState, useEffect, useRef } from 'react'
import { fetchSession, postQuestion } from './api'
import './App.css'

function App() {
  const [questions, setQuestions] = useState([])
  const [session, setSession] = useState(null)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [initializing, setInitializing] = useState(true)
  const listEndRef = useRef(null)

  useEffect(() => {
    fetchSession()
      .then(({ session, questions }) => {
        setSession(session)
        setQuestions(questions)
      })
      .catch(() => setError('Failed to load session'))
      .finally(() => setInitializing(false))
  }, [])

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [questions])

  async function handleSubmit(e) {
    e.preventDefault()
    const q = input.trim()
    if (!q || loading) return
    setInput('')
    setLoading(true)
    setError(null)
    try {
      const { answer } = await postQuestion(q)
      setQuestions(prev => [...prev, { question: q, answer, asked_at: new Date().toISOString() }])
      if (!session) {
        const { session: s } = await fetchSession()
        setSession(s)
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (initializing) {
    return <div className="game-loading">Loading…</div>
  }

  const isSolved = session?.solved

  return (
    <div className="game">
      <header className="game-header">
        <h1>Who Am I?</h1>
        <p className="game-subtitle">Ask yes/no questions to guess today's secret word.</p>
      </header>

      <div className="qa-list">
        {questions.length === 0 && (
          <p className="empty-hint">No questions yet. Ask something!</p>
        )}
        {questions.map((item, i) => (
          <div key={i} className="qa-item">
            <span className="qa-q">{item.question}</span>
            <span className={`qa-a qa-a--${item.answer === "Don't Know" ? 'unknown' : item.answer.toLowerCase()}`}>
              {item.answer}
            </span>
          </div>
        ))}
        <div ref={listEndRef} />
      </div>

      {isSolved && (
        <div className="game-solved">You solved it!</div>
      )}

      {error && <p className="game-error">{error}</p>}

      <form className="game-form" onSubmit={handleSubmit}>
        <input
          className="game-input"
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Ask a yes/no question…"
          disabled={loading || isSolved}
          autoFocus
        />
        <button
          className="game-submit"
          type="submit"
          disabled={loading || !input.trim() || isSolved}
        >
          {loading ? '…' : 'Ask'}
        </button>
      </form>
    </div>
  )
}

export default App
