import { allowed, head, inflows, kind, solve } from './logic.js'
import { drawing, keyArrow, updateDrawing } from './board.js'
import { icon, esc, pad } from './icons.js'
import { lessons, ideas } from './lessons.js'
import { openEditor } from './editor.js'
import { openGuide } from './guide.js'

const $ = (selector) => document.querySelector(selector)
const app = $('#app'),
  modal = $('#modal'),
  notice = $('#notice')
document
  .querySelectorAll('[data-icon]')
  .forEach((el) =>
    el.replaceWith(document.createRange().createContextualFragment(icon(el.dataset.icon))),
  )
const boards = await fetch('./campaign.json').then((r) => r.json())

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('fliplogic.1.' + key)) ?? fallback
  } catch {
    return fallback
  }
}

function save(key, value) {
  try {
    localStorage.setItem('fliplogic.1.' + key, JSON.stringify(value))
  } catch {
    toast('Browser storage is unavailable. Progress will last for this session.')
  }
}

let timer
function toast(text, duration = 3400) {
  clearTimeout(timer)
  notice.textContent = text
  notice.classList.toggle('show', !!text)
  if (text) timer = setTimeout(() => notice.classList.remove('show'), duration)
}

let sound = read('sound', true),
  audio
function tone(type) {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume()
  const notes = {
    ok: [440, 659],
    fail: [146, 110],
    undo: [392, 294],
    win: [523, 659, 784, 1047],
    click: [660],
  }
  notes[type].forEach((f, i) => {
    const osc = audio.createOscillator(),
      volume = audio.createGain()
    const t = audio.currentTime + i * (type === 'win' ? 0.115 : 0.05)
    osc.frequency.value = f
    volume.gain.setValueAtTime(0.0001, t)
    volume.gain.exponentialRampToValueAtTime(0.065, t + 0.008)
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.21)
    osc.connect(volume).connect(audio.destination)
    osc.start(t)
    osc.stop(t + 0.23)
  })
}
function soundButton() {
  const el = $('#audio')
  el.innerHTML = icon(sound ? 'audio' : 'silent')
  el.title = sound ? 'Mute sound' : 'Enable sound'
  el.setAttribute('aria-label', el.title)
}
soundButton()
$('#audio').onclick = () => {
  sound = !sound
  save('sound', sound)
  soundButton()
  tone('click')
}

function popup(html) {
  modal.innerHTML = `<button class="close plain" aria-label="Close">${icon('x')}</button>${html}`
  modal.querySelector('.close').onclick = () => modal.close()
  if (!modal.open) modal.showModal()
}
modal.onclick = (e) => {
  if (e.target === modal && !e.target.closest('button')) {
    const box = modal.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
      modal.close()
  }
}

function help() {
  popup(`<h2>How to play</h2>
    <p>Click an arrow to reverse it. Win by reversing the <b>goal edge</b> inside the yellow dashed box.</p>
    <div class="sample">${keyArrow(1)} Red carries <b>1</b> ${keyArrow(2)} Blue carries <b>2</b></div>
    <p>Each gate needs at least <b>2</b> incoming weight after every move. The counter shows incoming weight / minimum. A round port with a dot needs zero.</p>
    <p>You can reverse the same edge more than once. Click a gate to inspect it, or ask for a hint to see a shortest next move.</p>
    <div class="shortcuts">${[
      ['Z', 'Undo'],
      ['R', 'Reset'],
      ['H', 'Hint'],
      ['F', 'Focus mode'],
      ['?', 'Help'],
    ]
      .map(([k, v]) => `<span><kbd>${k}</kbd> ${v}</span>`)
      .join('')}</div>
    <button class="button yellow wide" id="openGuide">Explore the guide ${icon('arrow')}</button>`)
  $('#openGuide').onclick = () => view('guide')
}
$('#help').onclick = help

let index = read('current', 0),
  board = boards[index],
  page = 'play',
  cleanup
let best = read('best', {}),
  custom = read('custom', []),
  draft = read('draft', null)
let moves = [],
  state = 0,
  focus = false,
  hinted = false,
  winTimer
const won = () => !!((state >> board.goal) & 1)
const lesson = () => (index >= 0 && index < lessons.length ? lessons[index] : null)
const intro = () => index === 0 || index === 1
const puzzleKey = (b) => b.id + '.' + b.revision
const key = () => (index < 0 ? puzzleKey(board) : index)
const group = (i) => (i < 0 ? 'Custom' : i < 6 ? 'Tutorial' : i < 12 ? 'Challenge' : 'Expert')

// Replay a saved prefix against the rules so a changed campaign cannot resume
// in an illegal orientation. Completed levels reopen at their initial position.
const session = read('session', null)
if (session?.index === index && Array.isArray(session.moves)) {
  for (const i of session.moves) {
    if (!Number.isInteger(i) || !board.edges[i] || i === board.goal || !allowed(board, state, i)) break
    state ^= 1 << i
    moves.push(i)
  }
  hinted = !!session.hinted
}

function load(i, puzzle = boards[i]) {
  index = i
  board = puzzle
  moves = []
  state = 0
  hinted = false
  if (i >= 0) save('current', i)
  view('play')
}

function view(name) {
  clearTimeout(winTimer)
  cleanup?.()
  cleanup = null
  page = name
  focus = false
  document.body.classList.remove('focused')
  modal.close()
  toast('')
  document.querySelectorAll('nav button').forEach((button) => {
    if (button.dataset.view === name) button.setAttribute('aria-current', 'page')
    else button.removeAttribute('aria-current')
  })
  if (name === 'play') play()
  if (name === 'levels') levels()
  if (name === 'guide') cleanup = openGuide(app, boards, index, load)
  if (name === 'editor')
    cleanup = openEditor(app, {
      boards,
      draft,
      saveDraft(d) {
        draft = d
        save('draft', d)
      },
      toast,
      popup,
      modal,
      store(b) {
        const i = custom.findIndex((x) => x.id === b.id)
        if (i === -1) custom.push(b)
        else {
          if (custom[i].revision !== b.revision) {
            delete best[puzzleKey(custom[i])]
            save('best', best)
          }
          custom[i] = b
        }
        save('custom', custom)
      },
      test(b) {
        load(-1, b)
      },
    })
  window.scrollTo(0, 0)
}
document.querySelectorAll('[data-view]').forEach((btn) => (btn.onclick = () => view(btn.dataset.view)))

function levelHeader() {
  return `<div class="level-line">
    <div class="title">
      <span class="level-tag">${index < 0 ? 'MY LEVEL' : `LEVEL ${pad(index + 1)}`}</span>
      <h1>${esc(board.name)}</h1><span class="badge badge-${group(index)}">${group(index)}</span>
    </div>
    <div class="switch">
      ${
        index < 0
          ? `<button class="button" id="edit-custom">${icon('pencil')} Edit puzzle</button>`
          : `<button class="button square" id="prev" aria-label="Previous level" ${index === 0 ? 'disabled' : ''}>${icon('left', 23)}</button>
      <button id="all" title="All levels" class="plain">${pad(index + 1)} <span>/</span> ${boards.length}</button>
      <button class="button square" id="next" aria-label="Next level" ${index === boards.length - 1 ? 'disabled' : ''}>${icon('right', 23)}</button>`
      }
    </div>
  </div>`
}

function side() {
  const l = lesson(),
    tip = ideas[index - 6]
  return `<aside class="sidebar">
    <section class="card mission">
      <div class="brief">
        <img class="buddy" src="buddy.svg" alt="">
        <h2>${icon('flag', 23)} Your goal</h2>
        <p>${l ? l.goal : `Reverse the marked ${board.edges[board.goal][2] === 1 ? 'red' : 'blue'} edge.`}</p>
      </div>
      <div class="checklist" id="steps" aria-live="polite"></div>
    </section>
    <section class="card rules">
      <h2>${icon('book', 23)} ${l ? 'Quick lesson' : 'Board key'}</h2>
      <p>${l ? l.rule : 'Keep at least 2 incoming weight at every gate. Ports have no minimum.'}</p>
      <div class="key">
        <div>${keyArrow(1)}<span>Red edge</span><strong>Weight 1</strong></div>
        <div>${keyArrow(2)}<span>Blue edge</span><strong>Weight 2</strong></div>
        ${intro()
          ? '<div id="live-counter"><span class="mini-counter"></span><span></span></div>'
          : '<div><span class="mini-counter">2 / 2</span><span>Inflow</span><strong>Now / Min</strong></div>'}
      </div>
      <button class="textlink" id="more">${l ? 'See how it works' : tip ? 'Explore the state space' : 'Open the guide'} ${icon('arrow', 17)}</button>
    </section>
  </aside>`
}

function play() {
  app.innerHTML = `${levelHeader()}
    <div class="game-layout">
      <section class="board card">
        <div class="stage dots">
          <div class="board-top">
            <div class="counters">
              <span>${icon('moves', 21)}Moves <b id="count">${moves.length}</b></span>
              <span>${icon('target', 20)}Par <b>${board.stats.par}</b></span>
            </div>
            ${intro() ? '<button id="sums" class="plain" aria-controls="drawing">Show sums</button>' : ''}
            <button id="focus" class="plain" title="Focus mode (F)" aria-label="Focus mode">${icon('expand', 23)}</button>
          </div>
          <div id="drawing">${drawing(board, state, { annotate: index === 0 })}</div>
          <div id="feedback" role="status"></div>
        </div>
        <div class="controls">
          <button id="undo" class="button" title="Undo (Z)">${icon('undo')} Undo</button>
          <button id="reset" class="button" title="Reset (R)">${icon('reset')} Reset</button>
          <button id="hint" class="button yellow" title="Hint (H)">${icon('bulb', 22)} Hint</button>
        </div>
      </section>
      ${side()}
    </div>`
  if (index >= 0) {
    $('#prev').onclick = () => load(index - 1)
    $('#next').onclick = () => load(index + 1)
    $('#all').onclick = () => view('levels')
  } else $('#edit-custom').onclick = () => edit(board)
  $('#more').onclick = () => view('guide')
  $('#undo').onclick = undo
  $('#reset').onclick = reset
  $('#hint').onclick = hint
  $('#focus').onclick = toggleFocus
  if (intro()) $('#sums').onclick = toggleSums
  $('#drawing').onclick = (e) => {
    const edge = e.target.closest('[data-edge]'),
      v = e.target.closest('[data-node]')
    if (edge) flip(+edge.dataset.edge)
    else if (v) inspect(+v.dataset.node)
    else feedback()
  }
  sync()
}

function toggleSums() {
  const sums = !$('#drawing .sum')
  const suggested = $('#drawing .suggest')?.dataset.edge
  $('#sums').textContent = sums ? 'Show names' : 'Show sums'
  $('#drawing').innerHTML = drawing(board, state, { annotate: index === 0, sums })
  if (suggested !== undefined) $(`[data-edge="${suggested}"]`).classList.add('suggest')
  sync()
}

function sync() {
  if (index >= 0) save('session', won() ? null : { index, moves, hinted })
  updateDrawing($('#drawing'), board, state)
  if (intro()) {
    const gate = board.edges[board.goal][1]
    const incoming = inflows(board, state)[gate], minimum = board.nodes[gate][2]
    $('#live-counter .mini-counter').textContent = `${incoming} / ${minimum}`
    $('#live-counter span:last-child').textContent =
      `${index === 1 ? 'Middle gate · ' : ''}${incoming} in, ${minimum} needed`
  }
  $('#count').textContent = moves.length
  $('#undo').disabled = !moves.length
  const note = $('.scribble')
  if (note) note.style.opacity = moves.length ? '0' : '1'
  const l = lesson()
  if (l) {
    $('#steps').innerHTML = l.steps
      .map(
        ([test, desc], i) =>
          `<div class="step ${test(state) ? 'done' : ''}"><span>${test(state) ? icon('check', 14) : i + 1}</span>${desc}</div>`,
      )
      .join('')
  } else {
    const [label, text] = ideas[index - 6] || [
      'Your circuit',
      'This puzzle has a verified route. Try to match the minimum number of moves.',
    ]
    $('#steps').innerHTML = `<b>${label}</b><p>${text}</p>`
  }
  $('#hint').innerHTML = won() ? `${icon('trophy')} Solved` : `${icon('bulb', 22)} Hint`
}
let messageTimer
function feedback(text, type = '', time = 3400) {
  clearTimeout(messageTimer)
  $('#feedback').textContent = text || ''
  $('#feedback').className = text ? `visible ${type}` : ''
  if (text && time) messageTimer = setTimeout(() => $('#feedback')?.classList.remove('visible'), time)
}

function inspect(v) {
  const m = board.nodes[v][2],
    flow = inflows(board, state)[v]
  feedback(
    !m
      ? 'Free port · Minimum 0. This end never blocks a flip.'
      : `${kind(board, v)} · ${flow} in, ${m} needed. ${flow === m ? 'No weight to spare.' : `${flow - m} to spare.`}`,
  )
}

function clearHint() {
  $('.suggest')?.classList.remove('suggest')
  feedback()
}

function flip(i) {
  if (won()) {
    victory()
    return
  }
  const flow = inflows(board, state)
  if (!allowed(board, state, i, flow)) {
    const v = head(board, state, i),
      after = flow[v] - board.edges[i][2]
    const el = $(`[data-node="${v}"] .piece`)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      el.animate(
        [0, 8, -8, 6, -6, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        260,
      )
    feedback(
      `Blocked! ${kind(board, v)} would have ${after} in. It needs ${board.nodes[v][2]}.`,
      'blocked',
    )
    tone('fail')
    return
  }
  clearHint()
  moves.push(i)
  state ^= 1 << i
  sync()
  tone(won() ? 'win' : 'ok')
  if (won()) {
    best[key()] = Math.min(best[key()] || Infinity, moves.length)
    save('best', best)
    winTimer = setTimeout(victory, 560)
  }
}

function undo() {
  if (!moves.length) return
  clearTimeout(winTimer)
  clearHint()
  state ^= 1 << moves.pop()
  tone('undo')
  sync()
}
function reset() {
  clearTimeout(winTimer)
  tone('undo')
  clearHint()
  moves = []
  state = 0
  hinted = false
  sync()
}
function hint() {
  if (won()) {
    victory()
    return
  }
  const path = solve(board, state)
  if (!path) {
    feedback('The goal cannot be reached from here.')
    return
  }
  clearHint()
  hinted = true
  const activeHint = path[0]
  const el = $(`[data-edge="${activeHint}"]`)
  el.classList.add('suggest')
  if (focus) el.querySelector('.hit').scrollIntoView({ block: 'nearest', inline: 'center' })
  const v = head(board, state, activeHint),
    w = board.edges[activeHint][2]
  const cost = board.nodes[v][2]
    ? `${kind(board, v)} keeps ${inflows(board, state)[v] - w} in.`
    : 'The port needs 0.'
  feedback(
    path.length === 1
      ? 'The goal is ready. Flip it now!'
      : `Flip the circled edge. ${cost} ${path.length} moves left at best.`,
    'tip',
    0,
  )
  tone('click')
}

function toggleFocus() {
  focus = !focus
  document.body.classList.toggle('focused', focus)
  $('#focus').innerHTML = icon(focus ? 'shrink' : 'expand', 23)
  $('#focus').setAttribute('aria-label', focus ? 'Exit focus mode' : 'Focus mode')
  window.scrollTo(0, 0)
}

function victory() {
  clearTimeout(winTimer)
  const perfect = moves.length === board.stats.par
  const last = index === boards.length - 1 || index < 0
  popup(`<div class="victory">
    <div class="medal">${icon(perfect ? 'star' : 'trophy', 50)}</div>
    <h2>${perfect ? 'Perfect solve!' : 'Circuit solved!'}</h2>
    <p>${esc(board.name)} in <b>${moves.length} ${moves.length === 1 ? 'move' : 'moves'}</b>${hinted ? ' with hints' : ''}. ${perfect ? 'That’s the shortest route.' : `Par is ${board.stats.par}.`}</p>
    ${lesson()?.takeaway ? `<p class="takeaway">${lesson().takeaway}</p>` : ''}
    ${board.stats.reachable ? `<div class="result">${board.stats.reachable.toLocaleString()} reachable states · ${board.stats.solutions.toLocaleString()} shortest ${board.stats.solutions === 1 ? 'solution' : 'solutions'}</div>` : ''}
    <div class="row"><button class="button" id="again">${icon('reset')} Replay</button>
      <button class="button yellow" id="continue">${last ? 'All levels' : 'Next level'} ${icon('arrow')}</button></div></div>`)
  $('#again').onclick = () => {
    modal.close()
    reset()
  }
  $('#continue').onclick = () => (last ? view('levels') : load(index + 1))
  $('#continue').focus()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const medal = modal.querySelector('.medal')
    for (let i = 0; i < 18; i++) {
      const bit = document.createElement('span')
      bit.className = 'confetti'
      bit.style.background = ['#ff634f', '#4685ff', '#a98dfb', '#ffdc54'][i % 4]
      medal.append(bit)
      const a = (i * 2 * Math.PI) / 18
      const dx = Math.cos(a) * (90 + Math.random() * 60),
        dy = Math.sin(a) * 90
      bit
        .animate(
          [
            { transform: 'translate(0,0)', opacity: 0 },
            { transform: `translate(${dx}px,${dy}px) rotate(140deg)`, opacity: 1, offset: 0.45 },
            { transform: `translate(${dx * 1.3}px,${dy + 90}px) rotate(360deg)`, opacity: 0 },
          ],
          900,
        )
        .finished.then(() => bit.remove())
    }
  }
}

function edit(b) {
  draft = structuredClone(b)
  save('draft', draft)
  view('editor')
}

function levels() {
  const done = boards.filter((_, i) => best[i]).length
  const card = (b, i) => `<article class="card level-card">
    <button class="preview dots" data-play="${i}" aria-label="Play ${esc(b.name)}">
      ${drawing(b, 0, { interactive: false })}${best[b.id ? puzzleKey(b) : i] ? `<span class="solved">${best[b.id ? puzzleKey(b) : i] === b.stats.par ? icon('star') : icon('check')}</span>` : ''}
    </button>
    <div class="caption"><b>${b.id ? '' : pad(i + 1) + ' · '}${esc(b.name)}</b>
    <small>Par ${b.stats.par} ${best[b.id ? puzzleKey(b) : i] ? ' · Best ' + best[b.id ? puzzleKey(b) : i] : ''}</small>
    ${
      b.id
        ? `<div class="row"><button class="plain" data-edit="${i}">Edit</button>
    <button class="plain" data-delete="${i}">Delete</button></div>`
        : ''
    }</div></article>`
  app.innerHTML = `<div class="level-line"><h1>Levels</h1><b>${done} / ${boards.length} complete</b></div>
    ${['Tutorial', 'Challenge', 'Expert', 'My puzzles']
      .map(
        (title, j) => `<section class="chapter"><h2>${title}</h2>
      <div class="level-grid">${
        j < 3
          ? boards
              .slice(j * 6, j * 6 + 6)
              .map((b, i) => card(b, i + j * 6))
              .join('')
          : custom.map((b, i) => card(b, -i - 1)).join('') +
            `<button class="button" id="build">${icon('plus')} Open editor</button>`
      }</div></section>`,
      )
      .join('')}`
  app.querySelectorAll('[data-play]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const i = +btn.dataset.play
        if (i < 0) load(-1, custom[-i - 1])
        else load(i)
      }),
  )
  app
    .querySelectorAll('[data-edit]')
    .forEach((btn) => (btn.onclick = () => edit(custom[-btn.dataset.edit - 1])))
  app.querySelectorAll('[data-delete]').forEach(
    (btn) =>
      (btn.onclick = () => {
        const i = -btn.dataset.delete - 1
        popup(
          `<h2>Delete puzzle?</h2><p>${esc(custom[i].name)} will be removed from My puzzles.</p><button class="button" id="confirm">Delete</button>`,
        )
        $('#confirm').onclick = () => {
          const id = custom[i].id
          if (draft?.id === id) {
            draft = null
            save('draft', null)
          }
          delete best[puzzleKey(custom[i])]
          save('best', best)
          custom.splice(i, 1)
          save('custom', custom)
          modal.close()
          levels()
        }
      }),
  )
  $('#build').onclick = () => view('editor')
}

document.addEventListener('keydown', (e) => {
  if (modal.open || e.altKey || e.metaKey || e.ctrlKey || e.target.matches('input, textarea, select'))
    return
  if (e.target.closest('svg [role="button"]') && ['Enter', ' '].includes(e.key)) {
    e.preventDefault()
    e.target.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    return
  }
  if (e.key === '?') help()
  else if (page === 'play' && !e.repeat) {
    const action = {
      z: undo,
      r: reset,
      h: hint,
      f: toggleFocus,
      escape: focus ? toggleFocus : clearHint,
    }[e.key.toLowerCase()]
    action?.()
  }
})
view('play')
