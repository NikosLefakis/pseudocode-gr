import { useEffect, useLayoutEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { IS_DESKTOP } from '../../config'
import { DESKTOP_INFO, INFO, type Section } from '../../infoContent'
import { DESKTOP_PAGES, pageAt, PAGES, type InfoPage } from '../../pages'
import { Icon, Logo } from '../icons'
import { ContactForm } from './ContactForm'

type Go = (page: InfoPage | null) => void
const LINK = /\[([^\]]+)\]\(([^)]+)\)/

/** Σύνδεσμος του site. Αφήνει στον browser το άνοιγμα σε νέα καρτέλα. */
export function PageAnchor({ path, go, children, ...rest }: { path: string; go: Go; children: ReactNode; className?: string; 'aria-current'?: 'page' }) {
  const open = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return
    e.preventDefault()
    go(pageAt(path))
  }
  return <a href={path} onClick={open} {...rest}>{children}</a>
}

/** Όροι, απόρρητο και οι υπόλοιπες σελίδες πληροφοριών. */
export function InfoScreen({ page, go, tools }: { page: InfoPage; go: Go; tools?: ReactNode }) {
  const info = (IS_DESKTOP && DESKTOP_INFO[page]) || INFO[page]
  useEffect(() => {
    const before = document.title
    document.title = `${info.title} | PseudocodeGR`
    return () => { document.title = before }
  }, [info.title])
  // Σε στενή οθόνη οι καρτέλες δεν χωράνε όλες· η ανοιχτή έρχεται στη μέση
  const nav = useRef<HTMLElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  // Το σημάδι της ανοιχτής καρτέλας γλιστρά ως τη νέα. Την πρώτη φορά απλώς βρίσκεται εκεί
  useLayoutEffect(() => {
    const place = () => {
      const mark = thumb.current, open = nav.current?.querySelector<HTMLElement>('[aria-current]')
      if (!mark || !open) return
      mark.style.width = `${open.offsetWidth}px`
      mark.style.transform = `translateX(${open.offsetLeft}px)`
    }
    place()
    const frame = requestAnimationFrame(() => thumb.current?.classList.add('is-sliding'))
    const watch = new ResizeObserver(place)      // η γραμματοσειρά και το μέγεθος της οθόνης αλλάζουν τα πλάτη
    if (nav.current?.firstElementChild) watch.observe(nav.current.firstElementChild)
    return () => { cancelAnimationFrame(frame); watch.disconnect() }
  }, [page])
  useEffect(() => {
    const center = () => {
      const bar = nav.current, open = bar?.querySelector<HTMLElement>('[aria-current]')
      if (bar && open) bar.scrollLeft += open.getBoundingClientRect().left + open.offsetWidth / 2 - innerWidth / 2
    }
    center()
    document.fonts.ready.then(center)      // με τη γραμματοσειρά αλλάζουν τα πλάτη
  }, [page])
  return (
    <div lang="el" className="one-page info-page">
      <header>
        <PageAnchor path="/" go={go} className="brand"><Logo />PseudocodeGR</PageAnchor>
        {tools ?? <button type="button" data-dense onClick={() => go(null)} className="text-link">Κλείσιμο</button>}
      </header>
      <div className="info-body">
        <nav ref={nav} aria-label="Πληροφορίες" className="info-nav">
          <div>
            <span ref={thumb} aria-hidden="true" className="info-thumb" />
            {(IS_DESKTOP ? DESKTOP_PAGES : PAGES).map(({ id, name, path }) => (
              <PageAnchor key={id} path={path} go={go} aria-current={id === page ? 'page' : undefined}>{name}</PageAnchor>
            ))}
          </div>
        </nav>
        <main key={page} className="info-text">
          <h1 className="display">{info.title}</h1>
          <p className="info-lead">{info.lead}</p>
          {info.short && <ul className="info-short">{info.short.map(line => <li key={line}><i>{Icon.check}</i>{line}</li>)}</ul>}
          {page === 'contact' ? <ContactForm go={go} /> : info.sections.map(section => <TextSection key={section.title} section={section} go={go} />)}
          {info.updated && <p className="info-updated">Τελευταία ενημέρωση: {info.updated}</p>}
        </main>
      </div>
    </div>
  )
}

const TextSection = ({ section: { title, text = [], list, table }, go }: { section: Section; go: Go }) => (
  <section>
    <h2>{title}</h2>
    <div>
      {text.map(line => <p key={line}><Linked text={line} go={go} /></p>)}
      {list && <ul className="info-list">{list.map(line => <li key={line}><Linked text={line} go={go} /></li>)}</ul>}
      {table && (
        <table>
          <thead><tr>{table.head.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{table.rows.map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={cell} data-name={table.head[i]}>{cell}</td>)}</tr>)}</tbody>
        </table>
      )}
    </div>
  </section>
)

function Linked({ text, go }: { text: string; go: Go }) {
  const [before, name, address, ...after] = text.split(LINK)
  if (!address) return <>{text}</>
  const rest = text.slice(before.length + name.length + address.length + 4)
  return (
    <>
      {before}
      {address.startsWith('/') ? <PageAnchor path={address} go={go}>{name}</PageAnchor> : <a href={address} target="_blank" rel="noopener noreferrer">{name}</a>}
      {after.length > 0 && <Linked text={rest} go={go} />}
    </>
  )
}
