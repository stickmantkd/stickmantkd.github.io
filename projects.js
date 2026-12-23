// Combines the text you write (content.json) with what GitHub reports.
const safe = u => /^https:\/\//.test(u ?? '') ? u : undefined

// The first image in a README, as a full address. It may sit on any branch of the same repo.
// Badges and images hosted elsewhere are skipped.
export function firstImage(readme, base) {
  const repo = new URL('..', base).href
  for (const [, alt, path] of readme.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)) {
    try {
      const url = new URL(path, base)
      if (url.href.startsWith(repo) && /\.(png|jpe?g|webp|gif)$/i.test(url.pathname)) return { img: url.href, alt }
    } catch {}
  }
}

export function merge(content, repos) {
  // "order" comes first; anything not listed there follows, newest first.
  const place = p => { const i = (content.order ?? []).indexOf(p.id); return i < 0 ? Infinity : i }
  const written = new Map(content.projects.map(p => [p.repo, p]))
  return repos.map(r => {
    const p = written.get(r.name)
    return {
      id: r.name, title: r.name.replace(/[-_]+/g, ' '), text: r.description, demo: safe(r.homepage), pose: 'idle', repo: r.name,
      ...p, language: r.language, updated: r.pushed_at, code: safe(r.html_url)
    }
  }).concat(content.private).sort((a, b) => place(a) === place(b) ? b.updated.localeCompare(a.updated) : place(a) - place(b))
}
