// Orientation bits are relative to the stored (tail, head, weight) triples.
// Boards in this UI have at most 21 edges. The Python engine uses arbitrary integers.
export function inflows(board, state) {
  const flow = board.nodes.map(() => 0)
  board.edges.forEach(([a, b, w], i) => (flow[(state >> i) & 1 ? a : b] += w))
  return flow
}

export function head(board, state, i) {
  return board.edges[i][1 - ((state >> i) & 1)]
}

export function allowed(board, state, i, flow = inflows(board, state)) {
  const v = head(board, state, i)
  const [a, b, w] = board.edges[i]
  return a === b || flow[v] - w >= board.nodes[v][2]
}

export function valid(board, state) {
  const flow = inflows(board, state)
  return board.nodes.every(([, , m], i) => flow[i] >= m)
}

export function kind(board, v) {
  if (!board.nodes[v][2]) return 'Port'
  const weights = board.edges
    .filter(([a, b]) => a === v || b === v)
    .map((e) => e[2])
    .sort()
    .join('')
  return weights === '112' ? 'AND' : weights === '222' ? 'OR' : 'Node'
}

// Breadth-first search from the actual play position, including off-course moves.
// Each visited state's incoming edge is sufficient to reconstruct its predecessor.
export function solve(board, start = 0) {
  if (!valid(board, start)) return null
  if ((start >> board.goal) & 1) return []
  const queue = [start],
    parent = new Map([[start, -1]])
  for (let j = 0; j < queue.length; j++) {
    let s = queue[j]
    const flow = inflows(board, s)
    for (let i = 0; i < board.edges.length; i++) {
      const t = s ^ (1 << i)
      if (parent.has(t) || !allowed(board, s, i, flow)) continue
      if (i === board.goal) {
        const path = [i]
        while (s !== start) {
          const k = parent.get(s)
          path.push(k)
          s ^= 1 << k
        }
        return path.reverse()
      }
      parent.set(t, i)
      queue.push(t)
    }
  }
  return null
}
