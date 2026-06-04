import { useState, useEffect, useRef } from 'react'
import { fetchSession, postQuestion, postGuess, fetchLeaderboard } from './api'
import './App.css'

const MAX_WORDS = 30
const RATE_LIMIT = 30

function wordCount(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0
}

function formatTime(seconds) {
  if (seconds == null || seconds < 0) return '—'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function Leaderboard() {
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetchLeaderboard()
      .then(({ leaderboard }) => setEntries(leaderboard))
      .catch(() => setError('Failed to load leaderboard'))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div className="game-loading">Loading…</div>
  if (error) return <p className="game-error">{error}</p>

  return (
    <div className="leaderboard">
      <h2 className="leaderboard-title">Today's Leaderboard</h2>
      {entries.length === 0 ? (
        <p className="empty-hint">No solvers yet today. Be the first!</p>
      ) : (
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Attempts</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.rank} className={entry.rank <= 3 ? `leaderboard-row--top-${entry.rank}` : ''}>
                <td className="leaderboard-rank">{entry.rank}</td>
                <td className="leaderboard-name">{entry.display_name || 'Anonymous'}</td>
                <td className="leaderboard-attempts">{entry.attempts}</td>
                <td className="leaderboard-time">{formatTime(Number(entry.time_to_solve))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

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
  const [questionsRemaining, setQuestionsRemaining] = useState(RATE_LIMIT)
  const [view, setView] = useState('game')
  const listEndRef = useRef(null)

  useEffect(() => {
    fetchSession()
      .then(({ session, questions, questionsRemaining }) => {
        setSession(session)
        setQuestions(questions)
        if (questionsRemaining !== undefined) setQuestionsRemaining(questionsRemaining)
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
    if (wordCount(q) > MAX_WORDS) {
      setError(`Question must be ${MAX_WORDS} words or fewer`)
      return
    }
    setInput('')
    setLoading(true)
    setError(null)
    try {
      const { answer, questionsRemaining: remaining } = await postQuestion(q)
      setQuestions(prev => [...prev, { question: q, answer, asked_at: new Date().toISOString() }])
      if (remaining !== undefined) setQuestionsRemaining(remaining)
      if (!session) {
        const { session: s } = await fetchSession()
        setSession(s)
      }
    } catch (err) {
      if (err.retryAfter) {
        const mins = Math.ceil(err.retryAfter / 60)
        setError(`Rate limit reached. Try again in ${mins} minute${mins !== 1 ? 's' : ''}.`)
        setQuestionsRemaining(0)
      } else {
        setError(err.message)
      }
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
        <nav className="game-tabs">
          <button
            className={`game-tab ${view === 'game' ? 'game-tab--active' : ''}`}
            onClick={() => setView('game')}
          >
            Game
          </button>
          <button
            className={`game-tab ${view === 'leaderboard' ? 'game-tab--active' : ''}`}
            onClick={() => setView('leaderboard')}
          >
            Leaderboard
          </button>
        </nav>
      </header>

      {view === 'leaderboard' ? (
        <Leaderboard />
      ) : (
        <>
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
                onChange={e => { setInput(e.target.value); setError(null) }}
                placeholder="Ask a yes/no question…"
                disabled={loading || isSolved || questionsRemaining === 0}
                autoFocus
              />
              <button
                className="game-submit"
                type="submit"
                disabled={loading || !input.trim() || isSolved || questionsRemaining === 0 || wordCount(input) > MAX_WORDS}
              >
                {loading ? '…' : 'Ask'}
              </button>
            </form>

            <div className="question-meta">
              <span className={`word-count ${wordCount(input) > MAX_WORDS ? 'word-count--over' : ''}`}>
                {wordCount(input)}/{MAX_WORDS} words
              </span>
              <span className={`rate-limit ${questionsRemaining === 0 ? 'rate-limit--exhausted' : ''}`}>
                {questionsRemaining} question{questionsRemaining !== 1 ? 's' : ''} left this hour
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default App
