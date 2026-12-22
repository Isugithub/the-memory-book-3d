import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import HTMLFlipBook from 'react-pageflip'
import { pages } from './pages'
import { saveIdea, sharingEnabled } from './sharing'

const Sheet = forwardRef(function Sheet({ children, className = '' }, ref) {
  return <div className={`sheet ${className}`} ref={ref}>{children}</div>
})

const FrontCover = forwardRef(function FrontCover({ onOpen }, ref) {
  return (
    <Sheet ref={ref} className="cover-sheet">
      <section className="hard-cover front-cover">
        <div className="cover-inner-border">
          <div className="cover-topline">A KEEPSAKE OF FRIENDSHIP</div>
          <div className="cover-symbol">✧</div>
          <h1>The Memory<br/><em>Book</em></h1>
          <p>Every page holds a memory.<br/>Every memory holds a little magic.</p>
          <button className="open-button" onClick={(event) => { event.stopPropagation(); onOpen?.() }}>
            Open the book <span>↗</span>
          </button>
          <div className="cover-bottomline">EST. IN MOMENTS · MADE WITH LOVE</div>
        </div>
      </section>
    </Sheet>
  )
})

const BackCover = forwardRef(function BackCover(_, ref) {
  return (
    <Sheet ref={ref} className="cover-sheet">
      <section className="hard-cover back-cover">
        <div className="cover-inner-border back-inner">
          <span className="back-star">✧</span>
          <p>THE END…<br/>OR JUST THE BEGINNING</p>
        </div>
      </section>
    </Sheet>
  )
})

const ContentPage = forwardRef(function ContentPage({ page, pageNumber }, ref) {
  return (
    <Sheet ref={ref} className="inside-sheet">
      <article className="paper-page">
        <div className="paper-image" style={{ backgroundImage: `url("${page.image}")` }} />
        <div className="paper-grain" />
        <div className="paper-content">
          {page.kicker && <span className="kicker">{page.kicker}</span>}
          {page.number && <span className="chapter">{page.number}</span>}
          <h2>{page.title.split('\n').map((line, i) => <React.Fragment key={i}>{i > 0 && <br/>}{line}</React.Fragment>)}</h2>
          <div className="ornament">✧ ───── ✧</div>
          <p>{page.body}</p>
          {page.prompt && <div className="prompt">{page.prompt}</div>}
          {page.quote && <blockquote>“{page.quote}”</blockquote>}
        </div>
        <span className="folio">{String(pageNumber).padStart(2, '0')}</span>
      </article>
    </Sheet>
  )
})

function WritingPageContent({ pageNumber, value, onChange }) {
  const [text, setText] = useState(value)
  const [hasEdited, setHasEdited] = useState(false)
  const [status, setStatus] = useState('')
  const editRevision = useRef(0)
  const saveQueue = useRef(Promise.resolve())

  useEffect(() => {
    if (!hasEdited) return undefined
    if (!sharingEnabled) {
      setStatus('Online saving is not set up yet.')
      return undefined
    }

    setStatus('Saving...')
    const revision = editRevision.current
    const timer = setTimeout(() => {
      const save = saveQueue.current.catch(() => {}).then(() => saveIdea(pageNumber, text))
      saveQueue.current = save
      save
        .then(() => {
          if (revision === editRevision.current) setStatus('Saved')
        })
        .catch((error) => {
          if (revision === editRevision.current) {
            setStatus(error instanceof Error ? error.message : 'Could not save your idea.')
          }
        })
    }, 700)
    return () => clearTimeout(timer)
  }, [hasEdited, pageNumber, text])

  return (
    <article className="paper-page">
      <div className="paper-grain" />
      <div className="paper-content writing-page-content">
        <span className="kicker">A page for your thoughts</span>
        <h2>What do you think about me?</h2>
        <div className="ornament">✧ ───── ✧</div>
        <p>Write a memory, a kind word, or anything you would like me to remember.</p>
        <textarea
          aria-label={`Your thoughts, page ${pageNumber}`}
          className="writing-area"
          value={text}
          onChange={(event) => {
            editRevision.current += 1
            setText(event.target.value)
            setHasEdited(true)
            onChange(pageNumber, event.target.value)
          }}
          onMouseDownCapture={(event) => event.stopPropagation()}
          onTouchStartCapture={(event) => event.stopPropagation()}
          maxLength={2000}
          placeholder="Your words go here..."
        />
        <p aria-live="polite" className="share-entry-status">
          {status || (!sharingEnabled && hasEdited ? 'Online saving is not set up yet.' : '')}
        </p>
      </div>
      <span className="folio">{String(pageNumber).padStart(2, '0')}</span>
    </article>
  )
}

const WritingPage = forwardRef(function WritingPage({ pageNumber, value, onChange }, ref) {
  return (
    <Sheet ref={ref} className="inside-sheet">
      <WritingPageContent pageNumber={pageNumber} value={value} onChange={onChange} />
    </Sheet>
  )
})

function createWritingPage(pageNumber, onChange) {
  const sheet = document.createElement('div')
  sheet.className = 'sheet inside-sheet'

  const article = document.createElement('article')
  article.className = 'paper-page'
  article.innerHTML = `
    <div class="paper-grain"></div>
    <div class="paper-content writing-page-content">
      <span class="kicker">A page for your thoughts</span>
      <h2>What do you think about me?</h2>
      <div class="ornament">✧ ───── ✧</div>
      <p>Write a memory, a kind word, or anything you would like me to remember.</p>
      <textarea class="writing-area" maxlength="2000" placeholder="Your words go here..."></textarea>
      <p aria-live="polite" class="share-entry-status"></p>
    </div>
    <span class="folio"></span>
  `

  const textarea = article.querySelector('textarea')
  const status = article.querySelector('.share-entry-status')
  let editRevision = 0
  let saveQueue = Promise.resolve()
  let saveTimer
  textarea.setAttribute('aria-label', `Your thoughts, page ${pageNumber}`)
  textarea.addEventListener('input', (event) => {
    editRevision += 1
    const revision = editRevision
    onChange(pageNumber, event.currentTarget.value)
    if (!sharingEnabled) {
      status.textContent = 'Online saving is not set up yet.'
      return
    }

    clearTimeout(saveTimer)
    status.textContent = 'Saving...'
    saveTimer = setTimeout(() => {
      const save = saveQueue.catch(() => {}).then(() => saveIdea(pageNumber, textarea.value))
      saveQueue = save
      save
        .then(() => {
          if (revision === editRevision) status.textContent = 'Saved'
        })
        .catch((error) => {
          if (revision === editRevision) {
            status.textContent = error instanceof Error ? error.message : 'Could not save your idea.'
          }
        })
    }, 700)
  })
  textarea.addEventListener('mousedown', (event) => event.stopPropagation())
  textarea.addEventListener('touchstart', (event) => event.stopPropagation())
  article.querySelector('.folio').textContent = String(pageNumber).padStart(2, '0')
  sheet.appendChild(article)
  return sheet
}

const Book = forwardRef(function Book({ onPage }, ref) {
  const flipRef = useRef(null)
  const bookPages = useRef([])
  const writingPageCount = useRef(1)
  const writingValues = useRef({})
  const refreshingPages = useRef(false)

  const handleBookInit = () => {
    const block = flipRef.current?.pageFlip()?.getUI()?.getDistElement()
    if (!block) throw new Error('Unable to initialize the book pages')
    bookPages.current = Array.from(block.querySelectorAll('.stf__item'))
  }

  const handlePageFlip = (event) => {
    if (!refreshingPages.current && event.data >= pages.length + writingPageCount.current - 1) {
      const pageFlip = flipRef.current?.pageFlip()
      if (!pageFlip || bookPages.current.length === 0) throw new Error('Unable to add a writing page to the book')

      const backCoverIndex = bookPages.current.findIndex((element) => element.querySelector('.back-cover'))
      if (backCoverIndex < 0) throw new Error('Unable to find the book back cover')

      for (let index = 0; index < 2; index += 1) {
        const pageNumber = pages.length + writingPageCount.current + index + 1
        const sheet = createWritingPage(pageNumber, (number, value) => {
          writingValues.current[number] = value
        })
        bookPages.current.splice(backCoverIndex + index, 0, sheet)
      }
      refreshingPages.current = true
      try {
        pageFlip.updateFromHtml(bookPages.current)
      } finally {
        refreshingPages.current = false
      }
      writingPageCount.current += 2
    }
    onPage?.(event.data)
  }

  useImperativeHandle(ref, () => ({
    next: () => flipRef.current?.pageFlip()?.flipNext(),
    prev: () => flipRef.current?.pageFlip()?.flipPrev(),
    flipTo: (page) => flipRef.current?.pageFlip()?.flip(page),
  }))

  return (
    <div className="book-stage">
      <div className="book-shadow" />
      <div className="book-object">
        <div className="book-spine" />
        <HTMLFlipBook
          ref={flipRef}
          width={420}
          height={570}
          size="stretch"
          minWidth={280}
          maxWidth={840}
          minHeight={380}
          maxHeight={1140}
          showCover
          usePortrait
          renderOnlyPageLengthChange
          drawShadow
          maxShadowOpacity={0.62}
          flippingTime={1100}
          showPageCorners
          mobileScrollSupport
          swipeDistance={30}
          clickEventForward
          useMouseEvents
          className="memory-flipbook"
          onFlip={handlePageFlip}
          onInit={handleBookInit}
        >
          <FrontCover onOpen={() => flipRef.current?.pageFlip()?.flipNext()} />
          {pages.map((page, index) => <ContentPage key={index} page={page} pageNumber={index + 1} />)}
          <WritingPage
            pageNumber={pages.length + 1}
            value={writingValues.current[pages.length + 1] || ''}
            onChange={(number, value) => { writingValues.current[number] = value }}
          />
          <BackCover />
        </HTMLFlipBook>
      </div>
    </div>
  )
})

export default Book