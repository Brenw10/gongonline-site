// ---- Download ----
// GitHub refuses files over 100 MB, so the zip is stored in parts: they are fetched, checked and joined here.
const FOLDER = new URL('download/', location.protocol === 'file:' ? 'https://brenw10.github.io/gongonline-site/' : document.baseURI)
const buttons = [...document.querySelectorAll('.js-download')]
let game, busy = false

function label(text, small = '') {
  buttons.forEach((b) => { b.querySelector('span').textContent = text; b.querySelector('small').textContent = small })
}
const progress = (part) => buttons.forEach((b) => b.style.setProperty('--done', part))
const ready = () => label('Baixar o jogo', `versão ${game.version}, ${Math.round(game.size / 1e6)} MB`)

async function fetchPart(part, onBytes) {
  const answer = await fetch(new URL(`${part.name}?${part.sha256.slice(0, 12)}`, FOLDER))
  if (!answer.ok) throw new Error(answer.status)
  const reader = answer.body.getReader(), pieces = []
  for (let got = 0; ;) {
    const { done, value } = await reader.read()
    if (done) break
    pieces.push(value)
    onBytes(got += value.length)
  }
  const blob = new Blob(pieces)
  if (blob.size !== part.size) throw new Error('incomplete')
  if (crypto.subtle) {
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))
    if ([...hash].map((n) => n.toString(16).padStart(2, '0')).join('') !== part.sha256) throw new Error('damaged')
  }
  return blob
}

async function download() {
  if (busy || !game) return
  busy = true
  buttons.forEach((b) => b.classList.add('busy'))
  const blobs = []
  let before = 0
  const show = (bytes) => {
    const share = (before + bytes) / game.size
    progress(share)
    label(`Baixando ${Math.floor(share * 100)}%`, 'não feche esta página')
  }
  try {
    show(0)
    for (const part of game.parts) {
      for (let tries = 1; ; tries++) {
        try { blobs.push(await fetchPart(part, show)); break } catch (error) {
          if (tries === 4) throw error
          await new Promise((later) => setTimeout(later, tries * 2000))
        }
      }
      before += part.size
    }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob(blobs, { type: 'application/zip' }))
    link.download = 'GongOnline.zip'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    label('Pronto!', 'veja o GongOnline.zip nos seus downloads')
    setTimeout(ready, 15000)
  } catch {
    label('Tentar de novo', 'a internet falhou no meio do download')
  }
  progress(0)
  busy = false
  buttons.forEach((b) => b.classList.remove('busy'))
}
buttons.forEach((b) => { b.onclick = download })
addEventListener('beforeunload', (e) => { if (busy) e.preventDefault() })
fetch(new URL('game.json', FOLDER), { cache: 'no-cache' }).then((r) => r.json()).then((g) => { game = g; ready() }).catch(() => {
  label('Baixar o jogo', 'não carregou, clique para tentar de novo')
  buttons.forEach((b) => { b.onclick = () => location.reload() })
})

// The film: a button to stop it, and it starts stopped for whoever asked the system for less motion.
const film = document.getElementById('film'), pause = document.getElementById('pause')
const show = () => {
  pause.textContent = film.paused ? 'Tocar vídeo' : 'Pausar vídeo'
  pause.setAttribute('aria-pressed', film.paused)
}
film.addEventListener('play', show)
film.addEventListener('pause', show)
pause.onclick = () => (film.paused ? film.play() : film.pause())
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { film.autoplay = false; film.pause() }
show()
