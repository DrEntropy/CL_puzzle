import { drawing, updateDrawing } from './board.js'
import { lessons } from './lessons.js'
import { allowed, inflows, solve } from './logic.js'
import { icon, pad } from './icons.js'

// Every column contains exactly the positions first discovered at that distance.
export function layers(board) {
  const seen = new Set([0]),
    result = [[0]]
  for (let d = 0; d < result.length; d++) {
    const next = []
    for (const state of result[d]) {
      const flow = inflows(board, state)
      board.edges.forEach((_, i) => {
        const n = state ^ (1 << i)
        if (!seen.has(n) && allowed(board, state, i, flow)) {
          seen.add(n)
          next.push(n)
        }
      })
    }
    if (next.length) result.push(next)
  }
  return result
}

export function openGuide(app, boards, current, load) {
  const $ = (sel) => app.querySelector(sel)
  let id = Math.max(current, 0),
    mode = id < 6 ? 'gadgets' : 'space'
  app.innerHTML = `<div class="level-line"><h1>Field guide</h1></div>
    <div class="guide-tabs">
      <button data-mode="gadgets">${icon('layers')} Gadgets</button>
      <button data-mode="space">${icon('moves')} State space</button>
      <button data-mode="complexity">${icon('book')} Complexity</button>
    </div><div id="lesson" class="guide"></div>`
  const choices = (n) => `<select id="diagram" aria-label="Choose a circuit">
    ${boards
      .slice(0, n)
      .map(
        (b, i) =>
          `<option value="${i}" ${i === id ? 'selected' : ''}>${pad(i + 1)} · ${b.name}</option>`,
      )
      .join('')}</select>`

  function render() {
    app
      .querySelectorAll('[data-mode]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode))
    if (mode === 'complexity') {
      $('#lesson').innerHTML = `<article class="card reading">
        <h2>How can flipping arrows compute anything?</h2>
        <p>Picture every legal arrangement as a dot. Join two dots when one edge flip takes you between them. The puzzle asks whether your starting dot connects to any dot where the goal points the other way.</p>
        <h3>Many choices, one rule</h3>
        <p>Hearn and Demaine call this <b>nondeterministic constraint logic</b> (NCL). At each step you choose one legal move. Nothing flips automatically. The question is whether <em>some</em> sequence works. You may reuse edges as often as needed.</p>
        <p>In general NCL, edges carry nonnegative integer weights and each vertex specifies its own minimum incoming weight. Our purple AND and green OR gates use minimum 2. The dotted ports in the lessons are vertices with minimum 0. The twelve challenges use only AND and OR.</p>
        <h3>How big is the search?</h3>
        <label for="bits">Choose the number of edges</label>
        <input id="bits" type="range" min="1" max="40" value="21">
        <div class="growth" aria-live="polite"></div>
        <p>Each arrow takes one bit to store. Many arrangements fail the inflow rule. Even legal ones can be unreachable. Breadth-first search visits reachable positions in layers and remembers which ones it has seen. This gives an exact shortest solution but can use exponential memory.</p>
        <h3>Why PSPACE?</h3>
        <p>PSPACE is the class of yes/no problems solvable with memory polynomial in the input size. Given <i>m</i> edges, a shortest path never repeats a state, so guessing up to 2<sup>m</sup> moves only takes an orientation and a counter. Nondeterministic polynomial space equals deterministic polynomial space by Savitch’s theorem.</p>
        <p>The harder direction is proving NCL can express every problem in PSPACE. Hearn and Demaine translate quantified Boolean formulas into graphs. An existential choice (∃) needs a successful assignment, while a universal choice (∀) needs both cases to succeed. A latch can remember the first success while the second is checked. The designated edge becomes reversible exactly for true formulas.</p>
        <p>Together these facts make the general reachability question <b>PSPACE-complete</b>, even for planar AND/OR graphs. This statement is about families of boards of unbounded size. Individual instances can be easy.</p>
        <h3>Go deeper</h3>
        <p>Robert A. Hearn and Erik D. Demaine, <a href="https://erikdemaine.org/papers/NCL_TCS/paper.pdf" target="_blank" rel="noopener">PSPACE-Completeness of Sliding-Block Puzzles and Other Problems through the Nondeterministic Constraint Logic Model of Computation</a> (2005). See Section 2 for the rules and split, Figure 6 for the latch, and Section 3 for the reduction.</p>
      </article>`
      const update = () => {
        const n = Number($('#bits').value)
        $('.growth').innerHTML =
          `${n} ${n === 1 ? 'edge' : 'edges'} → <b>${(2 ** n).toLocaleString()}</b> possible orientations`
      }
      $('#bits').oninput = update
      update()
      return
    }

    const demo = mode === 'gadgets'
    if (demo && id >= 6) id = 0
    const board = boards[id]
    $('#lesson').innerHTML = `<div class="game-layout">
      <div class="card demo">
        <div class="guide-top">${choices(demo ? 6 : boards.length)}
          <button id="try" class="button yellow">${icon('play', 16)} Play level</button></div>
        <div class="demo-graph dots">${drawing(board, 0, { interactive: false })}</div>
        <div class="controls" id="transport"></div>
      </div><aside class="card explanation"></aside>
    </div>`
    $('#diagram').onchange = (e) => {
      id = +e.target.value
      render()
    }
    $('#try').onclick = () => load(id)
    if (demo) {
      const l = lessons[id],
        path = solve(board)
      let step = 0
      $('.explanation').innerHTML = `<h2>${l.title}</h2><p>${l.rule}</p>
        <div class="callout" aria-live="polite"></div><p>Use the arrows to step through a shortest solution. The dashed circle marks the next move.</p>`
      $('#transport').innerHTML =
        `<button class="button" id="back" aria-label="Previous step">${icon('left')}</button>
        <span id="progress"></span><button class="button yellow" id="forward"></button>`
      const update = () => {
        updateDrawing(
          $('.demo-graph'),
          board,
          path.slice(0, step).reduce((n, i) => n ^ (1 << i), 0),
        )
        $('.suggest')?.classList.remove('suggest')
        $(`[data-edge="${path[step]}"]`)?.classList.add('suggest')
        $('.callout').textContent = l.demo[step]
        $('#progress').textContent = `Step ${step} of ${path.length}`
        $('#forward').innerHTML =
          step === path.length ? `Replay ${icon('reset')}` : `Next ${icon('right')}`
        $('#back').disabled = !step
      }
      $('#back').onclick = () => {
        step--
        update()
      }
      $('#forward').onclick = () => {
        step = (step + 1) % (path.length + 1)
        update()
      }
      update()
    } else {
      const bins = layers(board),
        stats = board.stats
      const sizes = bins.map((b) => b.length),
        max = Math.max(...sizes)
      const won = (s) => !!((s >> board.goal) & 1)
      $('.explanation').innerHTML = `<h2>Search layers</h2>
        <p>Each bar counts positions first reached in that many flips from the start. Green marks positions with the goal reversed.</p>
        <div class="histogram">${bins
          .map((layer, d) => {
            const wins = layer.filter(won).length
            return `<button data-layer="${d}" aria-label="${d} flips, ${layer.length} positions, ${wins} goals">
            <span style="height:${(100 * layer.length) / max}%"><em style="height:${(100 * wins) / layer.length}%"></em></span></button>`
          })
          .join('')}</div>
        <p class="detail" aria-live="polite"></p>
        <div class="stats">${[
          [2 ** board.edges.length, 'Possible'],
          [stats.legal, 'Legal'],
          [stats.reachable, 'Reachable'],
          [stats.solutions, 'Shortest routes'],
        ]
          .map(([x, t]) => `<span><b>${x.toLocaleString()}</b>${t}</span>`)
          .join('')}</div>`
      $('#transport').innerHTML =
        `<button class="button" id="back" aria-label="Previous position">${icon('left')}</button><span id="progress"></span>
        <button class="button" id="forward" aria-label="Next position">${icon('right')}</button>`
      let d = stats.par,
        i = bins[d].findIndex(won)
      const update = () => {
        const layer = bins[d]
        updateDrawing($('.demo-graph'), board, layer[i])
        app
          .querySelectorAll('[data-layer]')
          .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.layer === d))
        $('.detail').innerHTML =
          `<b>${d} ${d === 1 ? 'flip' : 'flips'}</b> · ${layer.filter(won).length} of ${layer.length} positions reach the goal here. The first green appears at ${stats.par}.`
        $('#progress').textContent =
          `Position ${i + 1} / ${layer.length} · ${won(layer[i]) ? 'Goal reversed' : 'Initial goal direction'}`
        $('#back').disabled = $('#forward').disabled = layer.length === 1
      }
      app.querySelectorAll('[data-layer]').forEach(
        (btn) =>
          (btn.onclick = () => {
            d = +btn.dataset.layer
            i = 0
            update()
          }),
      )
      $('#back').onclick = () => {
        i = (i + bins[d].length - 1) % bins[d].length
        update()
      }
      $('#forward').onclick = () => {
        i = (i + 1) % bins[d].length
        update()
      }
      update()
    }
  }
  app.querySelectorAll('[data-mode]').forEach(
    (btn) =>
      (btn.onclick = () => {
        mode = btn.dataset.mode
        render()
      }),
  )
  render()
}
