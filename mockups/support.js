// Μικρός renderer ώστε τα .dc.html του καμβά να τρέχουν αυτόνομα στο localhost.
(() => {
  const HOLE = /\{\{\s*([^}]+?)\s*\}\}/g
  const WHOLE = /^\{\{\s*([^}]+?)\s*\}\}$/
  const lookup = (scope, path) =>
    path === 'true' ? true : path === 'false' ? false : path.split('.').reduce((v, k) => v?.[k], scope)
  const fill = (text, scope) => text.replace(HOLE, (_, path) => lookup(scope, path) ?? '')
  const EVENTS = { onclick: 'click', onsubmit: 'submit', onchange: 'input' }

  function build(node, scope) {
    if (node.nodeType === Node.TEXT_NODE) return [document.createTextNode(fill(node.data, scope))]
    if (node.nodeType !== Node.ELEMENT_NODE) return []
    const children = (s) => [...node.childNodes].flatMap((c) => build(c, s))
    const attr = (name) => lookup(scope, node.getAttribute(name).match(WHOLE)[1])
    if (node.localName === 'sc-if') return attr('value') ? children(scope) : []
    if (node.localName === 'sc-for') return attr('list').flatMap((item) => children({ ...scope, [node.getAttribute('as')]: item }))

    const el = node.cloneNode(false)
    el.handlers = {}
    for (const { name, value } of [...node.attributes]) {
      const whole = value.match(WHOLE)
      if (EVENTS[name]) { el.removeAttribute(name); el.handlers[EVENTS[name]] = lookup(scope, whole[1]) }
      else if (whole && name === 'disabled') el.toggleAttribute(name, Boolean(lookup(scope, whole[1])))
      else if (whole || value.includes('{{')) el.setAttribute(name, fill(value, scope))
    }
    el.append(...children(scope))
    return [el]
  }

  function listen(el) {
    for (const type of Object.values(EVENTS)) el.addEventListener?.(type, (e) => el.handlers?.[type]?.(e))
    el.childNodes.forEach(listen)
  }

  // Ενημερώνει το υπάρχον DOM αντί να το αντικαθιστά, ώστε να μη χάνεται η εστίαση.
  function patch(parent, next) {
    const old = [...parent.childNodes]
    next.forEach((n, i) => {
      const o = old[i]
      if (!o || o.nodeName !== n.nodeName) { listen(n); o ? o.replaceWith(n) : parent.append(n); return }
      if (o.nodeType === Node.TEXT_NODE) { if (o.data !== n.data) o.data = n.data; return }
      o.handlers = n.handlers
      for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name)
      for (const { name, value } of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value)
      if (o.localName === 'input') o.value = n.getAttribute('value') ?? ''
      patch(o, [...n.childNodes])
    })
    old.slice(next.length).forEach((o) => o.remove())
  }

  window.DCLogic = class {
    props = {}
    setState(change) { Object.assign(this.state, change); this.render() }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const template = document.querySelector('x-dc')
    const helmet = template.querySelector('helmet')
    document.head.append(...helmet.children)
    helmet.remove()
    const source = document.querySelector('script[data-dc-script]').textContent
    const Component = new Function('DCLogic', `${source}\nreturn Component`)(window.DCLogic)
    const mount = document.createElement('div')
    template.replaceWith(mount)
    const app = new Component()
    const draw = () => patch(mount, [...template.childNodes].flatMap((c) => build(c, app.renderVals())))
    app.render = () => { draw(); app.componentDidUpdate?.() }
    draw()
    app.componentDidMount?.()
  })
})()
