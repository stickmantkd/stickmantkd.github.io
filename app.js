import { firstImage, merge } from './projects.js?v=8'

const $ = s => document.querySelector(s)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const get = async (url, ms = 8000) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json()
}
const ago = d => {
  const s = (Date.now() - new Date(d)) / 1e3, f = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  if (s < 60) return 'just now'
  if (s < 3600) return f.format(-Math.floor(s / 60), 'minute')
  if (s < 86400) return f.format(-Math.floor(s / 3600), 'hour')
  if (s < 5184000) return f.format(-Math.floor(s / 86400), 'day')
  return f.format(-Math.floor(s / 2629800), 'month')
}

// Reads only the repos listed in content.json, so other repo names never reach this page.
// Team repos under another account have an "owner" there.
async function load() {
  const content = await get('content.json?v=8')
  try {
    const repos = await Promise.all(content.projects.map(p => get(`https://api.github.com/repos/${p.owner ?? content.handle}/${p.repo}`)))
    return await withImages(merge(content, repos), true, content.handle)
  } catch { return await withImages(merge(content, await get('saved.json')), false, content.handle) }
}

const withImages = async (list, live, handle) => { await readmeImages(list, handle); return { list, live } }

// A project without its own "img" shows the first image in its repo's README, so it changes when the README does.
async function readmeImages(list, handle) {
  await Promise.all(list.filter(p => p.repo && !p.img).map(async p => {
    const base = `https://raw.githubusercontent.com/${p.owner ?? handle}/${p.repo}/HEAD/`
    try {
      const r = await fetch(base + 'README.md', { signal: AbortSignal.timeout(4000) })
      if (r.ok) Object.assign(p, firstImage(await r.text(), base))
    } catch {}
    p.img ??= p.backup
  }))
}

const detail = p => `<article id="${esc(p.id)}" data-theme="${esc(p.theme)}"><div class="${p.img ? '' : 'plain'}">
<h2>${esc(p.title)}</h2>
<p class="meta">${p.language ? `${esc(p.language)}, updated` : 'Updated'} ${ago(p.updated)}</p>
${p.img ? `<img src="${esc(p.img)}" alt="${esc(p.alt)}" width="${esc(p.w ?? 16)}" height="${esc(p.h ?? 10)}" data-backup="${esc(p.backup)}">` : ''}
${p.text ? `<p>${esc(p.text)}</p>` : ''}
<p class="links">${p.demo ? `<a href="${esc(p.demo)}">Open the demo</a>` : ''}${p.code ? `<a href="${esc(p.code)}">View the code</a>` : '<span>Private repo, code not shown</span>'}</p>
</div></article>`

// Joints as x,y pairs: head, neck, hip, left elbow, hand, right elbow, hand, left knee, foot, right knee, foot.
const POSES = {
  idle: [100, 41, 100, 62, 100, 132, 78, 94, 70, 124, 122, 94, 130, 124, 88, 170, 80, 210, 112, 170, 120, 210],
  dice: [108, 43, 104, 64, 96, 132, 76, 86, 54, 104, 134, 74, 160, 42, 74, 166, 58, 210, 118, 168, 134, 210],
  build: [100, 41, 100, 62, 100, 132, 70, 58, 72, 8, 130, 58, 128, 8, 84, 170, 72, 210, 116, 170, 128, 210],
  share: [100, 41, 100, 62, 100, 132, 68, 86, 40, 66, 132, 86, 160, 66, 86, 170, 76, 210, 114, 170, 124, 210],
  talk: [98, 41, 98, 62, 98, 132, 70, 88, 46, 72, 130, 86, 126, 60, 86, 170, 78, 210, 112, 170, 122, 210]
}
let joints = [...POSES.idle], frame
function draw(j) {
  const at = i => `${j[i]} ${j[i + 1]}`
  $('#head').setAttribute('cx', j[0]); $('#head').setAttribute('cy', j[1])
  $('#body').setAttribute('d', `M${at(2)}L${at(4)}M${at(8)}L${at(6)}L${at(2)}L${at(10)}L${at(12)}M${at(16)}L${at(14)}L${at(4)}L${at(18)}L${at(20)}`)
}
function pose(name) {
  cancelAnimationFrame(frame)
  document.querySelectorAll('.prop').forEach(g => g.classList.toggle('on', g.dataset.p === name))
  const from = [...joints], to = POSES[name] ?? POSES.idle, start = performance.now()
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return draw(joints = [...to])
  const step = t => {
    const k = Math.min(1, Math.max(0, (t - start) / 520)), e = 1 - (1 - k) ** 4
    draw(joints = from.map((v, i) => v + (to[i] - v) * e))
    if (k < 1) frame = requestAnimationFrame(step)
  }
  step(start)
}

draw(joints)
try {
  // Text and image sizes must be settled before anyone clicks, or the scroll lands in the wrong place.
  const fonts = Promise.all([400, 500, 700, 800].map(w => document.fonts.load(`${w} 1em Gabarito`))).catch(() => {})
  const [{ list, live }] = await Promise.all([load(), Promise.race([fonts, new Promise(r => setTimeout(r, 1000))])])
  $('#names').innerHTML = list.map(p => `<li><a href="#${encodeURIComponent(p.id)}" data-id="${esc(p.id)}">${esc(p.title)}<span>${esc(p.language)}</span></a></li>`).join('')
  $('#live').textContent = live
    ? `Read from GitHub at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
    : 'Showing a saved copy, so dates may be old.'

  $('#project').innerHTML = list.map(detail).join('')
  document.querySelectorAll('#project img').forEach(i => {
    i.style.setProperty('--ratio', i.getAttribute('width') / i.getAttribute('height'))
    // A README image can change shape at any time, so its real size wins once it has loaded.
    const settle = () => { i.width = i.naturalWidth; i.height = i.naturalHeight; i.style.setProperty('--ratio', i.naturalWidth / i.naturalHeight) }
    const failed = () => {
      const { backup } = i.dataset
      delete i.dataset.backup
      if (backup && !i.src.endsWith(backup)) i.src = backup
      else i.remove()
    }
    i.addEventListener('load', settle)
    i.addEventListener('error', failed)
    if (i.complete) i.naturalWidth ? settle() : failed()
  })

  // The project crossing the upper part of the screen is the current one.
  const cards = [...document.querySelectorAll('article')]
  let current
  const sync = () => {
    const line = innerHeight * .4
    const atEnd = scrollY > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2
    const i = atEnd ? cards.length - 1 : Math.max(0, cards.findLastIndex(c => c.getBoundingClientRect().top <= line))
    if (i !== current) {
      current = i
      document.querySelectorAll('#names a').forEach((a, n) => n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))
      // Keeps the highlighted name visible if the list itself is long enough to scroll.
      const nav = $('nav'), a = $('#names [aria-current]'), n = nav.getBoundingClientRect(), r = a.getBoundingClientRect()
      if (r.top < n.top) nav.scrollTop -= n.top - r.top
      if (r.bottom > n.bottom) nav.scrollTop += r.bottom - n.bottom
      document.documentElement.dataset.theme = list[i].theme ?? 'pen'
      pose(list[i].pose)
    }
  }
  // Once scrolling has fully stopped, the address points at the current project so it can be shared.
  const remember = () => {
    const hash = '#' + encodeURIComponent(list[current].id)
    if (location.hash !== hash && (location.hash || current)) history.replaceState(null, '', hash)
  }
  const linked = list.findIndex(p => '#' + encodeURIComponent(p.id) === location.hash)
  if (linked > 0) cards[linked].scrollIntoView({ behavior: 'instant' })
  addEventListener('scroll', sync, { passive: true }); addEventListener('resize', sync); addEventListener('scrollend', remember); sync()
} catch {
  $('#live').textContent = 'The projects could not load. Reload the page, or see them on my GitHub.'
}
