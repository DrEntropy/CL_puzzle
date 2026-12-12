import { drawing, keyArrow } from './board.js'
import { icon, esc, pad } from './icons.js'
import { inflows } from './logic.js'

const blank = () => ({
  name: 'Untitled circuit',
  nodes: [],
  edges: [],
  goal: -1,
  bends: {},
  scale: 0.56,
})
const tips = {
  flip: 'Click any edge to reverse its starting direction.',
  move: 'Select a vertex, then click an empty spot to move it.',
  gate: 'Click a spot to add a gate. Its minimum inflow is 2.',
  port: 'Click to add a free endpoint. It needs no incoming weight.',
  red: 'Select the start, then the end of a red edge of weight 1.',
  blue: 'Select the start, then the end of a blue edge of weight 2.',
  goal: 'Click the arrow that players will need to reverse.',
  erase: 'Click an edge or a vertex and its links to erase them.',
}
const tools = {
  flip: icon('moves') + ' Flip',
  move: icon('pointer') + ' Move',
  gate: '<span class="gate-dot"></span> Gate',
  port: '<span class="port-dot"></span> Port',
  red: keyArrow(1) + ' Red',
  blue: keyArrow(2) + ' Blue',
  goal: icon('flag') + ' Goal',
  erase: icon('remove') + ' Erase',
}

function removeEdge(b, i) {
  b.edges.splice(i, 1)
  b.bends = Object.fromEntries(
    Object.entries(b.bends)
      .filter(([k]) => +k !== i)
      .map(([k, v]) => [+k > i ? k - 1 : k, v]),
  )
  if (b.goal === i) b.goal = -1
  else if (b.goal > i) b.goal--
}

function remix(src) {
  const b = structuredClone(src)
  delete b.stats
  b.name = src.name + ' remix'
  return b
}

export function openEditor(app, { boards, draft, saveDraft, store, test, toast, popup, modal }) {
  let board = structuredClone(draft || remix(boards[0])),
    mode = 'flip',
    selected = null
  let worker,
    checked = null
  const history = []
  const $ = (selector) => app.querySelector(selector)
  app.innerHTML = `<div class="level-line"><h1>Level editor</h1><div class="row">
      <button class="button" id="new">${icon('plus')} New</button>
      <button class="button" id="remix">${icon('layers')} Remix</button></div></div>
    <div class="game-layout editing">
    <div class="board card">
      <div class="edit-title"><input aria-label="Puzzle name" maxlength="38" value="${esc(board.name)}">
        <button class="plain" id="editUndo">${icon('undo')} Undo</button>
      </div>
      <div id="canvas" class="dots"></div>
      <div class="controls"><span id="verdict" role="status"></span>
        <button class="button" id="save">${icon('save')} Save</button>
        <button class="button yellow" id="test">${icon('play', 17)} Test</button>
      </div>
    </div>
    <aside class="sidebar">
      <section class="card rules">
        <h2>Tools</h2>
        <div class="tools">${Object.entries(tools)
          .map(([k, v]) => `<button data-tool="${k}" class="button">${v}</button>`)
          .join('')}</div>
        <p id="toolTip"></p>
      </section>
      <section class="card notes">
        <h2>Build a circuit</h2>
        <p>Connect gates to each other or to free ports. A gate with two reds and one blue becomes AND. Three blues make OR. Other gates still need 2.</p>
        <p>Set a goal and a legal start. The solver checks every edit. Save to <b>Levels → My puzzles</b> on this browser.</p>
      </section>
    </aside>
    </div>`
  function setTool(k) {
    mode = k
    selected = null
    $('.selected')?.classList.remove('selected')
    app
      .querySelectorAll('[data-tool]')
      .forEach((btn) => btn.setAttribute('aria-pressed', btn.dataset.tool === k))
    $('#toolTip').textContent = tips[k]
  }
  function verdict(msg, ok = false) {
    $('#verdict').textContent = msg
    $('#verdict').classList.toggle('ok', ok)
    $('#save').disabled = $('#test').disabled = !ok
  }
  function check() {
    checked = null
    worker?.terminate()
    if (!board.edges.length) return verdict('Add an edge to begin.')
    const f = inflows(board, 0)
    const lacking = board.nodes.filter((n, i) => n[2] > f[i]).length
    if (lacking) return verdict(`${lacking} ${lacking === 1 ? 'gate needs' : 'gates need'} more inflow.`)
    if (board.goal < 0) return verdict('Choose a goal edge.')
    verdict('Checking reachability…')
    worker = new Worker('./solve-worker.js', { type: 'module' })
    worker.onmessage = ({ data }) => {
      if (!data) return verdict('Unreachable goal. Try another edge.')
      checked = { par: data.length }
      verdict(`Solvable · Par ${data.length}`, true)
    }
    worker.onerror = () => verdict('Solver failed. Reload to try again.')
    worker.postMessage(board)
  }
  function render() {
    $('#canvas').innerHTML = drawing(board, 0, { editor: true })
    $('#editUndo').disabled = !history.length
    $('.edit-title input').value = board.name
    setTool(mode)
    saveDraft(structuredClone(board))
    check()
  }
  function record() {
    history.push(structuredClone(board))
    if (history.length > 80) history.shift()
  }
  function replace(b) {
    record()
    board = b
    setTool(board.edges.length ? 'flip' : 'gate')
    delete board.revision
    render()
  }
  $('#editUndo').onclick = () => {
    board = history.pop()
    render()
  }
  $('#new').onclick = () => replace(blank())
  $('#remix').onclick = () => {
    popup(`<h2>Remix a puzzle</h2><p>Start from a copy of a campaign board.</p>
        <select id="template" aria-label="Template">${boards.map((b, i) => `<option value="${i}">${pad(i + 1)} · ${b.name}</option>`).join('')}</select>
        <button id="copy" class="button yellow">Load copy</button>`)
    modal.querySelector('#copy').onclick = () => {
      replace(remix(boards[+modal.querySelector('#template').value]))
      modal.close()
    }
  }
  $('.edit-title input').oninput = (e) => {
    board.name = e.target.value
    saveDraft(structuredClone(board))
  }
  app.querySelectorAll('[data-tool]').forEach((btn) => (btn.onclick = () => setTool(btn.dataset.tool)))
  function playable() {
    if (!checked) return
    board.name = board.name.trim() || 'Untitled circuit'
    board.id ??= crypto.randomUUID()
    board.revision ??= crypto.randomUUID()
    board.stats = checked
    $('.edit-title input').value = board.name
    saveDraft(structuredClone(board))
    return structuredClone(board)
  }
  $('#save').onclick = () => {
    store(playable())
    toast('Saved in Levels → My puzzles.')
  }
  $('#test').onclick = () => test(playable())

  $('#canvas').onclick = (e) => {
    const svg = $('.circuit')
    const node = e.target.closest('[data-node]'),
      edge = e.target.closest('[data-edge]')
    const v = node ? +node.dataset.node : null,
      i = edge ? +edge.dataset.edge : null
    const pick = () => {
      if (v === null) return false
      if (selected === v) {
        setTool(mode)
        return false
      }
      if (selected === null || mode === 'move') {
        setTool(mode)
        node.classList.add('selected')
        selected = v
        $('#toolTip').textContent =
          mode === 'move' ? 'Click the new position.' : 'Now select the receiving vertex.'
        return false
      }
      return true
    }
    if (mode === 'flip' || mode === 'goal') {
      if (i === null) return toast(tips[mode])
      record()
      if (mode === 'goal') board.goal = i
      else {
        const [a, b, w] = board.edges[i]
        board.edges[i] = [b, a, w]
        if (board.bends[i]) board.bends[i] *= -1
      }
    } else if (mode === 'erase') {
      if (i === null && v === null) return
      record()
      if (i !== null) removeEdge(board, i)
      else {
        for (let k = board.edges.length - 1; k >= 0; k--) {
          const [a, b, w] = board.edges[k]
          if (a === v || b === v) removeEdge(board, k)
          else board.edges[k] = [a > v ? a - 1 : a, b > v ? b - 1 : b, w]
        }
        board.nodes.splice(v, 1)
      }
    } else if (mode === 'red' || mode === 'blue') {
      if (!pick()) return
      if (board.edges.length >= 21) return toast('This editor supports up to 21 edges.')
      const parallels = board.edges.filter(
        ([a, b]) => (a === selected && b === v) || (b === selected && a === v),
      )
      if (parallels.length >= 2) return toast('Use up to two edges between the same vertices.')
      record()
      if (parallels.length) {
        const j = board.edges.indexOf(parallels[0])
        board.bends[j] = parallels[0][0] === selected ? 53 : -53
        board.bends[board.edges.length] = -53
      }
      board.edges.push([selected, v, mode === 'red' ? 1 : 2])
    } else {
      if (mode === 'move' && v !== null) {
        pick()
        return
      }
      if (mode === 'move' && selected === null) return toast(tips.move)
      if (mode !== 'move' && board.nodes.length >= 18)
        return toast('This editor supports up to 18 vertices.')
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
      const x = Math.min(750, Math.max(50, Math.round(p.x / 10) * 10))
      const y = Math.min(370, Math.max(50, Math.round(p.y / 10) * 10))
      if (board.nodes.some(([a, b], j) => j !== selected && Math.hypot(a - x, b - y) < 95))
        return toast('Leave more room between vertices.')
      record()
      board.scale = 0.56
      if (mode === 'move') board.nodes[selected] = [x, y, board.nodes[selected][2]]
      else board.nodes.push([x, y, mode === 'gate' ? 2 : 0])
    }
    delete board.revision
    render()
  }
  render()
  return () => worker?.terminate()
}
