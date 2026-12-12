"""Independent, definition-based checks of NCL and of the generated campaign."""

import json
import random
from collections import deque
from itertools import pairwise, product

import pytest

from cl_puzzle.generate import OUTPUT, campaign
from cl_puzzle.logic import Graph, StateSpace, solve


def valid(g, s):
    # Deliberately recompute every sum, including the vertex that gains weight.
    incoming = [0] * len(g.minimum)
    for i, (a, b, w) in enumerate(g.edges):
        incoming[a if s & (1 << i) else b] += w
    return all(x >= demand for x, demand in zip(incoming, g.minimum))


def reference_bfs(g, start, goal):
    """Forward search. Count paths on the fly, without the generator's reverse search."""
    distance, count = {start: 0}, {start: 1}
    q = deque([start])
    while q:
        s = q.popleft()
        for i in range(len(g.edges)):
            t = s ^ (1 << i)
            if t not in distance:
                if not valid(g, t):
                    continue
                distance[t] = distance[s] + 1
                count[t] = 0
                q.append(t)
            if distance[t] == distance[s] + 1:
                count[t] += count[s]
    wins = [s for s in distance if (start ^ s) & (1 << goal)]
    par = min((distance[s] for s in wins), default=None)
    return distance, par, sum(count[s] for s in wins if distance[s] == par)


@pytest.mark.parametrize("bits", list(product([False, True], repeat=3)))
def test_gate_truth_tables(bits):
    # 1 means the edge points OUT. The last edge is the blue output.
    s = sum(x << i for i, x in enumerate(bits))

    def gate(weights):
        return Graph((2, 0, 0, 0), tuple((i + 1, 0, w) for i, w in enumerate(weights)))

    left, right, out = bits
    assert gate((1, 1, 2)).legal(s) == (not out or (not left and not right))
    assert gate((2, 2, 2)).legal(s) == (not out or not left or not right)


def test_self_loop_parallel_edges_and_zero_weights():
    g = Graph((5, 0), ((0, 0, 3), (1, 0, 2), (0, 1, 2), (0, 1, 0)))
    assert g.inflow(0) == [5, 2]
    assert list(g.moves(0)) == [0, 2, 3]
    assert solve(g, 1) == [2, 1]
    assert solve(g, 0) == [0]


def test_invalid_data_and_unsolvable_components():
    with pytest.raises(ValueError):
        Graph((2,), ((0, 1, 2),))
    with pytest.raises(ValueError):
        Graph((2,), ((0, 0, -1),))
    g = Graph((2, 2), ((0, 1, 2), (1, 0, 2)))
    assert set(g.legal_states()) == {0, 3}
    assert solve(g, 0) is None
    assert StateSpace(g).to_goal(0) == {}
    with pytest.raises(ValueError):
        solve(g, 0, 1)
    with pytest.raises(ValueError):
        g.legal(4)
    with pytest.raises(ValueError):
        solve(g, 2)


def test_exhaustive_small_multigraphs():
    rng = random.Random(138)
    for _ in range(65):
        n = rng.randint(1, 5)
        m = rng.randint(1, 7)
        g = Graph(
            tuple(rng.randint(-1, 4) for _ in range(n)),
            tuple(
                (rng.randrange(n), rng.randrange(n), rng.randrange(5)) for _ in range(m)
            ),
        )
        legal = {s for s in range(1 << m) if valid(g, s)}
        assert set(g.legal_states()) == legal
        space = StateSpace(g)
        for s in legal:
            assert set(g.moves(s)) == {i for i in range(m) if s ^ (1 << i) in legal}
        if legal:
            gstart = rng.choice(sorted(legal))
            for goal in range(m):
                _, par, paths = reference_bfs(g, gstart, goal)
                answer = solve(g, goal, gstart)
                assert space.to_goal(goal).get(gstart) == par
                if par is None:
                    assert answer is None
                else:
                    assert len(answer) == par
                    assert space.evaluate(gstart, goal)["solutions"] == paths


def graph(b):
    return Graph(tuple(n[2] for n in b["nodes"]), tuple(tuple(e) for e in b["edges"]))


LEVELS = json.loads(OUTPUT.read_text())


def test_reproducible_and_progressive():
    assert json.loads(json.dumps(campaign())) == LEVELS
    pars = [b["stats"]["par"] for b in LEVELS]
    assert sorted(pars) == pars
    assert all(a < b for a, b in pairwise(pars[6:]))
    assert LEVELS[-1]["stats"]["repeats"] >= 5


@pytest.mark.parametrize("b", LEVELS, ids=lambda b: b["name"])
def test_certificates(b):
    g = graph(b)
    goal, stats = b["goal"], b["stats"]
    assert valid(g, 0)
    for v, m in enumerate(g.minimum):
        if b in LEVELS[6:]:
            assert m == 2
        weights = sorted(w for a, c, w in g.edges if v in (a, c))
        if m == 2:
            assert weights in ([1, 1, 2], [2, 2, 2])
        else:
            assert m == 0 and len(weights) == 1
    dist, par, paths = reference_bfs(g, 0, goal)
    assert stats["reachable"] == len(dist)
    assert stats["par"] == par
    assert stats["solutions"] == paths
    path = solve(g, goal)
    assert path[-1] == goal and len(path) == par
    s = 0
    for i in path:
        assert not s & (1 << goal)
        s ^= 1 << i
        assert valid(g, s) and i in g.moves(s)
    assert s & (1 << goal)


def test_latch_locks_the_bit_and_write_requires_relocking():
    g = graph(LEVELS[4])
    # L is edge 2. C is the vertical red edge 5.
    for s in g.legal_states():
        if not s & (1 << 2):
            assert 5 not in g.moves(s)
    assert 5 in g.moves(1 | 1 << 2 | 1 << 3)
    b = LEVELS[5]
    g = graph(b)
    # Any output certifies a switched bit (4) and restored lock (1).
    for s in g.legal_states():
        if s & (1 << b["goal"]):
            assert s & (1 << 4) and not s & (1 << 1)
    assert solve(g, b["goal"]).count(1) == 2
