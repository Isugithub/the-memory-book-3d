import { useEffect, useState } from 'react'
import { deleteFriendIdea, getOwnerIdeas, sharingEnabled, supabase } from './sharing'

export default function OwnerIdeas() {
  const [isOpen, setIsOpen] = useState(false)
  const [ownerSignedIn, setOwnerSignedIn] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [ideas, setIdeas] = useState([])
  const [status, setStatus] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [deletingPage, setDeletingPage] = useState(null)

  useEffect(() => {
    if (!supabase) return undefined

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (error) {
          setStatus(`Could not check the owner account: ${error.message}`)
          return
        }
        setOwnerSignedIn(Boolean(data.session?.user && !data.session.user.is_anonymous))
      })
      .catch((error) => {
        setStatus(error instanceof Error ? `Could not check the owner account: ${error.message}` : 'Could not check the owner account.')
      })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setOwnerSignedIn(Boolean(session?.user && !session.user.is_anonymous))
      if (!session?.user || session.user.is_anonymous) setIdeas([])
      setStatus('')
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!isOpen || !ownerSignedIn) return undefined
    let active = true
    setIsLoading(true)
    setStatus('')
    getOwnerIdeas()
      .then((savedIdeas) => {
        if (active) setIdeas(savedIdeas)
      })
      .catch((error) => {
        if (active) setStatus(error instanceof Error ? error.message : 'Could not load friends’ ideas.')
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => { active = false }
  }, [isOpen, ownerSignedIn])

  const signIn = async (event) => {
    event.preventDefault()
    setStatus('')
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setStatus(`Could not sign in: ${error.message}`)
      else setPassword('')
    } catch (error) {
      setStatus(error instanceof Error ? `Could not sign in: ${error.message}` : 'Could not sign in.')
    }
  }

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) setStatus(`Could not sign out: ${error.message}`)
    } catch (error) {
      setStatus(error instanceof Error ? `Could not sign out: ${error.message}` : 'Could not sign out.')
    }
  }

  const removeIdea = async (idea) => {
    if (!window.confirm(`Remove the message on page ${idea.page_number}?`)) return
    setStatus('')
    setDeletingPage(idea.page_number)
    try {
      await deleteFriendIdea(idea.page_number)
      const savedIdeas = await getOwnerIdeas()
      setIdeas(savedIdeas)
      setStatus(`Removed the message on page ${idea.page_number}.`)
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not remove this idea.')
    } finally {
      setDeletingPage(null)
    }
  }

  return (
    <div className="owner-ideas">
      <button
        aria-expanded={isOpen}
        className="owner-ideas-toggle"
        disabled={!sharingEnabled}
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        {isOpen ? 'Close friends’ ideas' : 'My friends’ ideas'}
      </button>
      {isOpen && (
        <section aria-label="Friends’ ideas" className="owner-ideas-panel">
          {!sharingEnabled ? (
            <p>Connect Supabase to save and view friends’ ideas.</p>
          ) : !ownerSignedIn ? (
            <form className="owner-login" onSubmit={signIn}>
              <h2>Owner sign in</h2>
              <p>Sign in to view the ideas your friends have saved.</p>
              <label>
                Email
                <input
                  autoComplete="username"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </label>
              <label>
                Password
                <input
                  autoComplete="current-password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </label>
              <button type="submit">Sign in</button>
            </form>
          ) : (
            <div className="owner-ideas-content">
              <div className="owner-ideas-heading">
                <h2>Your friends’ ideas</h2>
                <button onClick={signOut} type="button">Sign out</button>
              </div>
              {isLoading ? <p>Loading saved ideas...</p> : ideas.length === 0 ? (
                <p>No ideas have been shared yet.</p>
              ) : (
                <ul>
                  {ideas.map((idea) => (
                    <li key={idea.id}>
                      <strong>Page {idea.page_number}</strong>
                      <p>{idea.message}</p>
                      <time dateTime={idea.updated_at}>
                        {new Date(idea.updated_at).toLocaleString()}
                      </time>
                      <button
                        disabled={deletingPage === idea.page_number}
                        onClick={() => removeIdea(idea)}
                        type="button"
                      >
                        {deletingPage === idea.page_number ? 'Removing...' : 'Remove message'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {status && <p aria-live="polite" className="owner-ideas-status">{status}</p>}
        </section>
      )}
    </div>
  )
}
