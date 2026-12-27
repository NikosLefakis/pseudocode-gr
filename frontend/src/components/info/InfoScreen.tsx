import { useEffect, type MouseEvent, type ReactNode } from 'react'
import { IS_DESKTOP } from '../../config'
import { DESKTOP_INFO, INFO, type Section } from '../../infoContent'
import { DESKTOP_PAGES, pageAt, PAGES, type InfoPage } from '../../pages'
import { Logo } from '../icons'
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
    document.title = `${info.title} | pseudocode.gr`
    return () => { document.title = before }
  }, [info.title])
  return (
    <div lang="el" className="one-page info-page">
      <header>
        <PageAnchor path="/" go={go} className="brand"><Logo />pseudocode.gr</PageAnchor>
        {tools ?? <button type="button" data-dense onClick={() => go(null)} className="text-link">Κλείσιμο</button>}
      </header>
      <div className="info-body">
        <nav aria-label="Πληροφορίες" className="info-nav">
          {(IS_DESKTOP ? DESKTOP_PAGES : PAGES).map(({ id, name, path }) => (
            <PageAnchor key={id} path={path} go={go} aria-current={id === page ? 'page' : undefined}>{name}</PageAnchor>
          ))}
        </nav>
        <main key={page} className="info-text">
          <h1 className="display">{info.title}</h1>
          <p className="info-lead">{info.lead}</p>
          {info.short && <ul className="info-short">{info.short.map(line => <li key={line}>{line}</li>)}</ul>}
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
    {text.map(line => <p key={line}><Linked text={line} go={go} /></p>)}
    {list && <ul className="info-list">{list.map(line => <li key={line}><Linked text={line} go={go} /></li>)}</ul>}
    {table && (
      <table>
        <thead><tr>{table.head.map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{table.rows.map(row => <tr key={row[0]}>{row.map((cell, i) => <td key={cell} data-name={table.head[i]}>{cell}</td>)}</tr>)}</tbody>
      </table>
    )}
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
