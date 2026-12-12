"""Unbounded NCL, configuration-to-edge. Bit i reverses edge i from its listed direction."""

from collections import deque
from collections.abc import Iterable, Iterator
from dataclasses import dataclass

type Edge = tuple[int, int, int]


@dataclass(frozen=True)
class Graph:
    minimum: tuple[int, ...]
    edges: tuple[Edge, ...]

    def __post_init__(self):
        if any(type(m) is not int for m in self.minimum):
            raise ValueError("Minimum inflows must be integers")
        n = len(self.minimum)
        for edge in self.edges:
            if len(edge) != 3 or any(type(x) is not int for x in edge):
                raise ValueError("Expected an integer edge triple")
            u, v, w = edge
            if not (0 <= u < n and 0 <= v < n and w >= 0):
                raise ValueError("Invalid endpoint or negative edge weight")

    def oriented(self, state: int) -> Iterator[Edge]:
        if type(state) is not int or not 0 <= state < 1 << len(self.edges):
            raise ValueError("Invalid orientation")
        for i, (u, v, w) in enumerate(self.edges):
            yield (v, u, w) if state >> i & 1 else (u, v, w)

    def inflow(self, state: int) -> list[int]:
        result = [0] * len(self.minimum)
        for _, v, w in self.oriented(state):
            result[v] += w
        return result

    def legal(self, state: int) -> bool:
        return all(f >= m for f, m in zip(self.inflow(state), self.minimum))

    def moves(self, state: int) -> Iterator[int]:
        flow = self.inflow(state)
        if any(f < m for f, m in zip(flow, self.minimum)):
            raise ValueError("Illegal configuration")
        # Only the old head loses inflow. A loop always contributes exactly once.
        for i, (u, v, w) in enumerate(self.oriented(state)):
            if u == v or flow[v] - w >= self.minimum[v]:
                yield i

    def legal_states(self) -> Iterator[int]:
        """Enumerate orientations, pruning when even all remaining inflow is too little."""
        capacity = [-m for m in self.minimum]
        for u, v, w in self.edges:
            capacity[u] += w
            if u != v:
                capacity[v] += w

        def visit(i, state):
            if i == len(self.edges):
                yield state
                return
            u, v, w = self.edges[i]
            cost = 0 if u == v else w
            for tail, bit in ((u, 0), (v, 1 << i)):
                if capacity[tail] >= cost:
                    capacity[tail] -= cost
                    yield from visit(i + 1, state | bit)
                    capacity[tail] += cost

        if all(c >= 0 for c in capacity):
            yield from visit(0, 0)


def solve(graph: Graph, goal: int, start: int = 0) -> list[int] | None:
    """Shortest sequence reversing goal relative to start, or None after exhaustion."""
    if not 0 <= goal < len(graph.edges):
        raise ValueError("Unknown goal")
    parent = {start: -1}
    queue = deque([start])
    while queue:
        state = queue.popleft()
        for i in graph.moves(state):
            if i == goal:
                path = [i]
                while state != start:
                    step = parent[state]
                    path.append(step)
                    state ^= 1 << step
                return path[::-1]
            neighbor = state ^ (1 << i)
            if neighbor not in parent:
                parent[neighbor] = i
                queue.append(neighbor)
    return None


def distances(
    adjacency: dict[int, tuple[int, ...]],
    sources: Iterable[int],
    forbidden_bit: int = 0,
) -> dict[int, int]:
    result = dict.fromkeys(sources, 0)
    queue = deque(result)
    while queue:
        state = queue.popleft()
        for neighbor in adjacency[state]:
            if neighbor ^ state != forbidden_bit and neighbor not in result:
                result[neighbor] = result[state] + 1
                queue.append(neighbor)
    return result


class StateSpace:
    """Complete legal-state graph for small instances, shared by generator and audit."""

    def __init__(self, graph: Graph):
        self.adj = {
            s: tuple(s ^ (1 << i) for i in graph.moves(s)) for s in graph.legal_states()
        }

    def to_goal(self, goal: int) -> dict[int, int]:
        # Both sides of each goal transition are possible penultimate states.
        # Walk backwards, never taking the goal itself until the final move.
        bit = 1 << goal
        ready = (s for s in self.adj if s ^ bit in self.adj)
        return {s: d + 1 for s, d in distances(self.adj, ready, bit).items()}

    def evaluate(self, start: int, goal: int) -> dict[str, int]:
        """Count shortest paths and the fewest repeated flips on any shortest path."""
        dist = self.to_goal(goal)
        if start not in dist:
            raise ValueError("Unreachable goal")
        # Track the union of used edges. The orientation alone only gives parity.
        # Each step of a shortest path must decrease the remaining distance by one.
        frontier = {(start, 0): 1}
        for depth in range(dist[start], 1, -1):
            following = {}
            for (state, mask), ways in frontier.items():
                for nxt in self.adj[state]:
                    if dist[nxt] == depth - 1:
                        key = nxt, mask | (state ^ nxt)
                        following[key] = following.get(key, 0) + ways
            frontier = following
        return {
            "par": dist[start],
            "legal": len(self.adj),
            "reachable": len(distances(self.adj, [start])),
            "solutions": sum(frontier.values()),
            "repeats": dist[start] - 1 - max(m.bit_count() for _, m in frontier),
        }
