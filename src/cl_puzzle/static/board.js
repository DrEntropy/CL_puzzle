import { allowed, head, inflows, kind } from './logic.js'

const ink = '#191a17'
const color = [null, '#ff634f', '#4685ff']
const arrow = 'M-23 -11 H-5 V-24 L26 0 -5 24 V11 H-23 Z'
const point = (x, y) => `translate(${x} ${y})`
const turn = (angle) => `rotate(${angle})`

export function keyArrow(w) {
  return `<svg width="48" height="26" viewBox="-49 -26 98 52" aria-hidden="true" stroke="${ink}" stroke-width="4" stroke-linejoin="round">
    <path fill="${color[w]}" d="M-45 -${w * 5 + 1} H5 V-23 L37 0 5 23 V${w * 5 + 1} H-45Z"/></svg>`
}

function scaleOf(b) {
  const n = b.nodes.length
  if (b.scale) return b.scale
  if (n <= 4) return n === 4 && b.edges.length === 3 ? 1 : 0.84
  if (n <= 8) return 0.68
  if (n <= 10) return 0.53
  return 0.43
}

function edgeSVG(board, state, i, scale, editor, flow, interactive) {
  const [a, b, w] = board.edges[i]
  const [x, y] = board.nodes[a],
    [u, v] = board.nodes[b]
  const len = Math.hypot(u - x, v - y)
  const bend = board.bends?.[i] || 0
  const angle = (Math.atan2(v - y, u - x) * 180) / Math.PI
  const mx = (x + u) / 2 - (bend * (v - y)) / len,
    my = (y + v) / 2 + (bend * (u - x)) / len
  const d = `M${-len / 2} 0 Q0 ${2 * bend} ${len / 2} 0`
  const target = board.goal === i
  const size = Math.min(scale, (len + Math.abs(bend) * 1.6) / 149)
  const width = (w === 1 ? 10 : 18) * scale
  const reversed = (state >> i) & 1
  const flip = reversed ? 180 : 0
  const arrowScale = size * (w === 1 ? 0.97 : 1.17)
  const goalSize = Math.min(size, 0.88)
  const can = allowed(board, state, i, flow)
  const label = `${target ? 'Goal, ' : ''}${w === 1 ? 'red' : 'blue'} edge ${i + 1}, weight ${w}, ${reversed ? b + 1 : a + 1} to ${head(board, state, i) + 1}${editor ? '' : can ? ', can flip' : ', blocked'}`
  const targetRing = `<rect x="-68" y="-45" width="136" height="90" rx="30" stroke="#171815" stroke-width="3" stroke-dasharray="8 7" fill="#ffe584"/>`
  return `<g data-edge="${i}" class="edge ${target ? 'target' : ''}" ${interactive ? `role="button" aria-label="${label}" tabindex="0"` : ''}>
    <g transform="${point((x + u) / 2, (y + v) / 2)} ${turn(angle)}" fill="none" stroke-linecap="round">
      <path class="hotspot" d="${d}" stroke="transparent" stroke-width="${Math.max(38, scale * 58)}"/>
      <path d="${d}" stroke="${ink}" stroke-width="${width + Math.max(4, 6 * scale)}"/>
      <path d="${d}" stroke="${color[w]}" stroke-width="${width}"/>
    </g>
    <g transform="${point(mx, my)}">
      <g transform="${turn(angle)} scale(${goalSize})">
        ${target ? targetRing : ''}
      </g>
      <g transform="${turn(angle)} scale(${arrowScale})">
        <circle class="halo" r="46" fill="none" stroke="#191a17" stroke-width="3" stroke-dasharray="4 6"/>
        <g class="direction" style="transform:rotate(${flip}deg)">
          <g class="tip" stroke="${ink}" stroke-width="3.4" stroke-linejoin="round">
            <path d="${arrow}" fill="${ink}" transform="translate(0 2)"/>
            <path d="${arrow}" fill="${color[w]}"/>
          </g>
        </g>
      </g>
      ${
        target && scale >= 0.67 && Math.abs(y - v) < 5
          ? `<g class="goal-tag" transform="scale(${goalSize}) translate(0 -82)">
        <path d="M0 19v16" stroke="${ink}" stroke-width="3"/>
        <rect x="-56" y="-19" width="112" height="38" rx="12" fill="#ffdb53" stroke="${ink}" stroke-width="2.7"/>
        <path d="M-39 11V-9q5-4 9-1t8 0V2q-5 3-9 0t-8 0" stroke="${ink}" stroke-width="2.6" fill="${ink}"/>
        <text x="15" y="7" font-weight="950" font-size="19" letter-spacing="1">GOAL</text></g>`
          : ''
      }
      <circle class="hit" r="${Math.max(23, 36 * scale)}" fill="transparent"/>
    </g>
  </g>`
}

function incomingSum(board, state, v) {
  const weights = board.edges.filter((_, i) => head(board, state, i) === v).map((e) => e[2])
  return weights.map((w, i) => {
    const x = (i - (weights.length - 1) / 2) * 39
    return `<g transform="${point(x, -20)}">
      ${i ? '<text x="-19.5" y="6" font-size="17">+</text>' : ''}
      <circle r="13" fill="${color[w]}" stroke="${ink}" stroke-width="2"/>
      <text y="6" font-size="18">${w}</text>
    </g>`
  }).join('')
}

function nodeSVG(board, v, flow, scale, editor, interactive, sums, state) {
  const [x, y, m] = board.nodes[v],
    type = kind(board, v)
  const port = !m,
    or = !sums && type === 'OR'
  const fill = sums ? '#ffffff' : or ? '#86e2be' : type === 'AND' ? '#bfa5ff' : '#ffffff'
  const shape = port
    ? '<circle r="33"/>'
    : or
      ? '<circle r="57"/>'
      : '<rect x="-59" y="-53" width="118" height="106" rx="21"/>'
  const label = `${type} ${v + 1}, inflow ${flow[v]}, minimum ${m}`
  return `<g data-node="${v}" class="vertex" transform="${point(x, y)} scale(${scale})" ${interactive ? `role="button" tabindex="0" aria-label="${label}"` : ''}>
    <g class="piece">
      <g stroke="${ink}" stroke-width="${scale < 0.6 ? 4.5 : 3.6}">
        <g transform="translate(3 5)" fill="${ink}">${shape}</g>
        <g fill="${fill}">${shape}</g>
      </g>
      ${
        port
          ? `<circle r="12" fill="${ink}"/>`
          : `
        ${sums
          ? `<g class="sum" font-weight="900">${incomingSum(board, state, v)}</g>`
          : `<text font-size="30" font-weight="950" y="-7">${type.toUpperCase()}</text>`}
        <rect x="-35" y="3" width="70" height="34" rx="17" stroke-width="2.6" stroke="${ink}" fill="${flow[v] < m ? '#ff947f' : '#fffdf6'}"/>
        <text class="count" y="28" font-weight="850" font-size="22">${flow[v]} / ${m}</text>`
      }
    </g>
    ${editor ? `<circle fill="transparent" r="${m ? 57 : 39}"/>` : ''}
  </g>`
}

const note = `<g class="scribble" transform="translate(353 45) rotate(-6)" pointer-events="none">
  <text font-family="Caveat, cursive" font-size="34" font-weight="650">Click to flip!</text>
  <path d="M-5 12 Q-19 54 -73 53 M-61 42 L-76 53 -62 65" fill="none" stroke="#191a17" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</g>`

export function drawing(
  board,
  state = 0,
  { editor = false, annotate = false, interactive = true, sums = false } = {},
) {
  const flow = inflows(board, state),
    scale = scaleOf(board)
  return `<svg class="circuit" viewBox="0 0 800 420" aria-label="Constraint graph" text-anchor="middle" fill="${ink}">
    ${board.edges.map((_, i) => edgeSVG(board, state, i, scale, editor, flow, interactive)).join('')}
    ${board.nodes.map((_, v) => nodeSVG(board, v, flow, scale, editor, interactive, sums, state)).join('')}
    ${annotate ? note : ''}
  </svg>`
}

// Keep SVG elements and keyboard focus stable across flips.
export function updateDrawing(root, board, state) {
  const flow = inflows(board, state)
  root.querySelectorAll('[data-edge]').forEach((el, i) => {
    const flip = (state >> i) & 1
    el.querySelector('.direction').style.transform = `rotate(${flip * 180}deg)`
    const [a, b, w] = board.edges[i]
    if (el.hasAttribute('role'))
      el.setAttribute(
        'aria-label',
        `${board.goal === i ? 'Goal, ' : ''}${w === 1 ? 'red' : 'blue'} edge ${i + 1}, weight ${w}, ${flip ? b + 1 : a + 1} to ${flip ? a + 1 : b + 1}, ${allowed(board, state, i, flow) ? 'can flip' : 'blocked'}`,
      )
  })
  root.querySelectorAll('[data-node]').forEach((el, v) => {
    const m = board.nodes[v][2],
      num = el.querySelector('.count'),
      sum = el.querySelector('.sum')
    if (sum) sum.innerHTML = incomingSum(board, state, v)
    if (el.hasAttribute('role'))
      el.setAttribute('aria-label', `${sum ? 'Gate' : kind(board, v)} ${v + 1}, inflow ${flow[v]}, minimum ${m}`)
    if (!num) return
    const t = `${flow[v]} / ${m}`
    if (num.textContent !== t) {
      num.textContent = t
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        el.querySelector('.piece').animate(
          [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }],
          290,
        )
    }
  })
}
