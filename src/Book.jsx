import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import HTMLFlipBook from 'react-pageflip'
import { pages } from './pages'
import { getBookIdeas, saveIdea, sharingEnabled } from './sharing'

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

function WritingPageContent({ pageNumber, value, idea, onChange }) {
  const [text, setText] = useState(value)
  const [hasEdited, setHasEdited] = useState(false)
  const [status, setStatus] = useState(idea && !idea.is_mine ? 'Shared by a friend' : '')
  const editRevision = useRef(0)
  const saveQueue = useRef(Promise.resolve())
  const assignedPage = useRef(idea ? pageNumber : null)

  useEffect(() => {
    if (!hasEdited) return undefined
    if (!sharingEnabled) {
      setStatus('Online saving is not set up yet.')
      return undefined
    }
    if (!text.trim() && assignedPage.current === null) {
      setStatus('')
      return undefined
    }

    setStatus('Saving...')
    const revision = editRevision.current
    const timer = setTimeout(() => {
      const save = saveQueue.current.catch(() => {}).then(() => saveIdea(assignedPage.current, text))
      saveQueue.current = save
      save
        .then((savedPage) => {
          if (revision === editRevision.current) {
            assignedPage.current = savedPage
            setStatus(savedPage === null ? '' : `Saved on page ${savedPage}`)
          }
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
          readOnly={Boolean(idea && !idea.is_mine)}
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

const WritingPage = forwardRef(function WritingPage({ pageNumber, value, idea, onChange }, ref) {
  return (
    <Sheet ref={ref} className="inside-sheet">
      <WritingPageContent pageNumber={pageNumber} value={value} idea={idea} onChange={onChange} />
    </Sheet>
  )
})

function createWritingPage(pageNumber, idea, onChange) {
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
  textarea.value = idea?.message || ''
  textarea.readOnly = Boolean(idea && !idea.is_mine)
  if (idea && !idea.is_mine) status.textContent = 'Shared by a friend'
  let editRevision = 0
  let saveQueue = Promise.resolve()
  let saveTimer
  let assignedPage = idea ? pageNumber : null
  const folio = article.querySelector('.folio')
  textarea.setAttribute('aria-label', `Your thoughts, page ${pageNumber}`)
  textarea.addEventListener('input', (event) => {
    editRevision += 1
    const revision = editRevision
    onChange(pageNumber, event.currentTarget.value)
    if (!sharingEnabled) {
      status.textContent = 'Online saving is not set up yet.'
      return
    }
    if (!textarea.value.trim() && assignedPage === null) {
      status.textContent = ''
      return
    }

    clearTimeout(saveTimer)
    status.textContent = 'Saving...'
    saveTimer = setTimeout(() => {
      const save = saveQueue.catch(() => {}).then(() => saveIdea(assignedPage, textarea.value))
      saveQueue = save
      save
        .then((savedPage) => {
          if (revision === editRevision) {
            assignedPage = savedPage
            if (savedPage !== null) {
              folio.textContent = String(savedPage).padStart(2, '0')
              textarea.setAttribute('aria-label', `Your thoughts, page ${savedPage}`)
              status.textContent = `Saved on page ${savedPage}`
            } else {
              status.textContent = ''
            }
          }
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
  folio.textContent = String(pageNumber).padStart(2, '0')
  sheet.appendChild(article)
  return sheet
}

const Book = forwardRef(function Book({ onPage }, ref) {
  const flipRef = useRef(null)
  const bookPages = useRef([])
  const writingPageCount = useRef(0)
  const writingValues = useRef({})
  const refreshingPages = useRef(false)
  const [ideas, setIdeas] = useState(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    getBookIdeas()
      .then((savedIdeas) => {
        if (active) setIdeas(savedIdeas)
      })
      .catch((error) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load shared ideas.')
      })
    return () => { active = false }
  }, [])

  const firstWritingPage = pages.length + 1
  const lastIdeaPage = ideas?.reduce((lastPage, idea) => Math.max(lastPage, idea.page_number), pages.length) ?? pages.length
  const initialWritingPageCount = Math.max(1, lastIdeaPage - pages.length + 1)
  if (ideas && writingPageCount.current === 0) writingPageCount.current = initialWritingPageCount

  const handleBookInit = () => {
    const pageFlip = flipRef.current?.pageFlip()
    const block = pageFlip?.getUI()?.getDistElement()
    if (!block) throw new Error('Unable to initialize the book pages')
    bookPages.current = Array.from(block.querySelectorAll('.stf__item'))

    if (writingPageCount.current > 1) {
      const backCoverIndex = bookPages.current.findIndex((element) => element.querySelector('.back-cover'))
      if (backCoverIndex < 0) throw new Error('Unable to find the book back cover')

      for (let index = 1; index < writingPageCount.current; index += 1) {
        const pageNumber = firstWritingPage + index
        const sheet = createWritingPage(pageNumber, ideasByPage.get(pageNumber), (number, value) => {
          writingValues.current[number] = value
        })
        bookPages.current.splice(backCoverIndex + index - 1, 0, sheet)
      }

      refreshingPages.current = true
      try {
        pageFlip.updateFromHtml(bookPages.current)
      } finally {
        refreshingPages.current = false
      }
    }
  }

  const handlePageFlip = (event) => {
    if (!refreshingPages.current && event.data >= pages.length + writingPageCount.current - 1) {
      const pageFlip = flipRef.current?.pageFlip()
      if (!pageFlip || bookPages.current.length === 0) throw new Error('Unable to add a writing page to the book')

      const backCoverIndex = bookPages.current.findIndex((element) => element.querySelector('.back-cover'))
      if (backCoverIndex < 0) throw new Error('Unable to find the book back cover')

      for (let index = 0; index < 2; index += 1) {
        const pageNumber = pages.length + writingPageCount.current + index + 1
        const sheet = createWritingPage(pageNumber, null, (number, value) => {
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

  if (loadError) return <p role="alert" className="share-entry-status">{loadError}</p>
  if (!ideas) return <p className="share-entry-status">Loading shared ideas...</p>

  const ideasByPage = new Map(ideas.map((idea) => [idea.page_number, idea]))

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
            pageNumber={firstWritingPage}
            value={ideasByPage.get(firstWritingPage)?.message || ''}
            idea={ideasByPage.get(firstWritingPage)}
            onChange={(number, value) => { writingValues.current[number] = value }}
          />
          <BackCover />
        </HTMLFlipBook>
      </div>
    </div>
  )
})

export default Book