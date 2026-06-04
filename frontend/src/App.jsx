import { useState, useEffect, useRef } from 'react'
import { fetchSession, postQuestion, postGuess } from './api'
import './App.css'

function App() {
  const [questions, setQuestions] = useState([])
  const [session, setSession] = useState(null)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [initializing, setInitializing] = useState(true)
  const [guessInput, setGuessInput] = useState('')
  const [guessLoading, setGuessLoading] = useState(false)
  const [guessFeedback, setGuessFeedback] = useState(null)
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

  async function handleGuess(e) {
    e.preventDefault()
    const g = guessInput.trim()
    if (!g || guessLoading) return
    setGuessLoading(true)
    setGuessFeedback(null)
    try {
      const { correct } = await postGuess(g)
      if (correct) {
        setGuessFeedback('correct')
        setSession(prev => ({ ...prev, solved: true, solved_at: new Date().toISOString() }))
      } else {
        setGuessFeedback('wrong')
        setGuessInput('')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setGuessLoading(false)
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

      <div className="game-bottom">
        {isSolved && (
          <div className="game-solved">You solved it!</div>
        )}

        {guessFeedback && (
          <p className={`guess-feedback guess-feedback--${guessFeedback}`}>
            {guessFeedback === 'correct' ? 'Correct!' : 'Wrong, try again'}
          </p>
        )}

        <form className="game-form" onSubmit={handleGuess}>
          <input
            className="game-input"
            type="text"
            value={guessInput}
            onChange={e => setGuessInput(e.target.value)}
            placeholder="Guess the word…"
            disabled={guessLoading || isSolved}
          />
          <button
            className="game-submit"
            type="submit"
            disabled={guessLoading || !guessInput.trim() || isSolved}
          >
            {guessLoading ? '…' : 'Guess'}
          </button>
        </form>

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
    </div>
  )
}

export default App
