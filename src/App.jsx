import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Sparkles } from 'lucide-react'
import Book from './Book'
import OwnerIdeas from './OwnerIdeas'

export default function App() {
  const book = useRef(null)
  const [page, setPage] = useState(0)
  const [shareStatus, setShareStatus] = useState('')
  const isPublicUrl = !['localhost', '127.0.0.1'].includes(window.location.hostname)

  const copyBookLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareStatus('Link copied!')
    } catch {
      setShareStatus('Could not copy the link. Copy it from your address bar.')
    }
  }

  return (
    <main className="app">
      <header className="topbar">
        <a className="brand" href="#"><span>✧</span> THE MEMORY BOOK</a>
        <span className="top-note">A LITTLE WORLD OF OUR MEMORIES</span>
        <div className="share-book">
          <button disabled={!isPublicUrl} onClick={copyBookLink} type="button">
            <Copy size={13} /> Share this book
          </button>
          <span aria-live="polite">{shareStatus || (!isPublicUrl ? 'Publish to get a shareable link.' : '')}</span>
        </div>
        <OwnerIdeas />
      </header>
      <section className="intro">
        <span className="eyebrow"><Sparkles size={13}/> A BOOK OF LITTLE MOMENTS</span>
        <h2>Some memories deserve<br/><em>their own little world.</em></h2>
        <p>Hold a corner, drag a page, and turn through the memories.</p>
      </section>
      <section className="reader" aria-label="3D interactive book">
        <Book ref={book} onPage={setPage}/>
      </section>
      <nav className="controls" aria-label="Book controls">
        <button onClick={() => book.current?.prev()} aria-label="Previous page"><ChevronLeft/></button>
        <span>PAGE {String(page + 1).padStart(2, '0')}</span>
        <button onClick={() => book.current?.next()} aria-label="Next page"><ChevronRight/></button>
      </nav>
      <p className="hint">Drag the page edge or swipe on your phone to turn a page</p>
      <footer>MADE OF MEMORIES <b>✦</b> KEPT WITH LOVE</footer>
    </main>
  )
}