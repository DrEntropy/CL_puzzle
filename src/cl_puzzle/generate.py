"""Build the campaign from teaching diagrams and parameterized cubic graphs."""

import json
from math import cos, pi, sin
from pathlib import Path

from .logic import Graph, StateSpace, solve

OUTPUT = Path(__file__).parent / "static" / "campaign.json"


def lessons():
    # Port vertices (demand zero) close the open ends in the paper's diagrams.
    # Coordinates use an 800 x 420 drawing area. A bend is a perpendicular
    # displacement of the midpoint relative to the listed edge direction.
    yield (
        "The AND Gate",
        [(126, 71), (126, 349), (391, 210, 2), (690, 210)],
        [(2, 0, 1), (2, 1, 1), (3, 2, 2)],
        2,
        {},
    )
    yield (
        "Either Way",
        [
            (80, 45),
            (80, 155),
            (80, 265),
            (80, 375),
            (261, 102, 2),
            (261, 318, 2),
            (510, 210, 2),
            (729, 210),
        ],
        [(4, 0, 2), (4, 1, 2), (5, 2, 2), (5, 3, 2), (6, 4, 2), (6, 5, 2), (7, 6, 2)],
        6,
        {},
    )
    yield (
        "Signal Split",
        [(65, 210), (269, 210, 2), (531, 210, 2), (735, 210)],
        [(1, 0, 2), (2, 1, 1), (2, 1, 1), (3, 2, 2)],
        3,
        {1: 101, 2: -101},
    )
    yield (
        "Color Converter",
        [
            (66, 94),
            (66, 326),
            (233, 210, 2),
            (416, 210, 2),
            (416, 55),
            (589, 210, 2),
            (589, 365),
            (743, 210),
        ],
        [(2, 0, 1), (2, 1, 1), (3, 2, 2), (4, 3, 1), (5, 3, 1), (6, 5, 1), (7, 5, 2)],
        6,
        {},
    )
    yield (
        "The Latch",
        [
            (53, 103),
            (53, 317),
            (190, 210, 2),
            (360, 210, 2),
            (536, 76, 2),
            (536, 344, 2),
            (730, 76),
            (730, 344),
        ],
        [
            (2, 0, 2),
            (2, 1, 2),
            (3, 2, 2),
            (4, 3, 2),
            (3, 5, 2),
            (5, 4, 1),
            (6, 4, 1),
            (5, 7, 1),
        ],
        4,
        {},
    )
    yield (
        "Write & Lock",
        [
            (94, 207, 2),
            (94, 359),
            (287, 207, 2),
            (428, 145, 2),
            (428, 347, 2),
            (593, 347),
            (593, 145, 2),
            (765, 145),
        ],
        [
            (1, 0, 1),
            (2, 0, 2),
            (3, 2, 2),
            (2, 4, 2),
            (4, 3, 1),
            (5, 4, 1),
            (6, 3, 1),
            (6, 0, 1),
            (7, 6, 2),
        ],
        8,
        {7: 145},
    )


def prism(k):
    # Two nested regular polygons and k spokes.
    angles = [2 * pi * i / k - pi / 2 for i in range(k)]
    points = [
        (round(400 + r * 1.7 * cos(a)), round(215 + r * sin(a)), 2)
        for r in (186, 87)
        for a in angles
    ]
    edges = (
        [(i, i + 1) for i in range(k - 1)]
        + [(i, i + k) for i in range(k)]
        + [(i + k, (i + 1) % k + k) for i in range(k)]
        + [(k - 1, 0)]
    )
    return points, edges, {}


def ladder(k, left, right):
    """Ladder with parallel ends (0), a diamond (1), or paired triangles (2)."""
    edges = (
        [(i, i + 1) for i in range(k - 1)]
        + [(i + k, i + k + 1) for i in range(k - 1)]
        + [(i, i + k) for i in range(k)]
    )
    points = [(i, y) for y in (-1, 1) for i in range(k)]
    bends = {}
    for u, cap, sign in ((0, left, -1), (k - 1, right, 1)):
        j = len(points)
        if not cap:
            bends[len(edges)] = -sign * 80
            edges.append((u, u + k))
        elif cap == 1:
            points.extend(
                (u + sign * x, y) for x, y in [(1, -1), (1, 1), (1, 0), (2, 0)]
            )
            edges.extend(
                [
                    (u, j),
                    (u + k, j + 1),
                    (j, j + 2),
                    (j, j + 3),
                    (j + 1, j + 2),
                    (j + 1, j + 3),
                    (j + 2, j + 3),
                ]
            )
        elif cap == 2:
            points.extend(
                (u + sign * x, y)
                for x, y in [
                    (1, -1),
                    (1, 1),
                    (2, -1.3),
                    (2, -0.45),
                    (2, 1.3),
                    (2, 0.45),
                ]
            )
            edges.extend(
                [
                    (u, j),
                    (u + k, j + 1),
                    (j, j + 2),
                    (j, j + 3),
                    (j + 1, j + 4),
                    (j + 1, j + 5),
                    (j + 2, j + 3),
                    (j + 4, j + 5),
                    (j + 2, j + 4),
                    (j + 3, j + 5),
                ]
            )
            bends[len(edges) - 2] = -sign * 82
    lo = min(p[0] for p in points)
    hi = max(p[0] for p in points)
    x0 = 58 if left == 1 else 130
    x1 = 742 if right == 1 else 670
    scale = 121 if 2 in (left, right) else 133
    return (
        [
            (round(x0 + (x - lo) * (x1 - x0) / (hi - lo)), round(210 + y * scale), 2)
            for x, y in points
        ],
        edges,
        bends,
    )


# Design parameters only: title, embedded cubic topology, OR count, target par.
# Search determines the edge weights, goal and initial orientation.
CHALLENGES = [
    ("Double Take", ladder(4, 0, 0), 2, 8),
    ("Diamond Rush", ladder(2, 0, 1), 3, 9),
    ("Tightrope", ladder(5, 0, 0), 4, 10),
    ("Twin Peaks", ladder(2, 1, 1), 4, 11),
    ("Switchyard", ladder(4, 0, 1), 3, 12),
    ("Sidewinder", ladder(1, 1, 2), 3, 13),
    ("Inner Orbit", prism(6), 4, 14),
    ("Feedback", ladder(2, 0, 2), 4, 15),
    ("Slipstream", ladder(3, 0, 2), 4, 16),
    ("Cross Talk", ladder(2, 1, 2), 5, 17),
    ("Pentagonal Drift", prism(5), 3, 20),
    ("The Last Circuit", prism(7), 3, 26),
]


def colorings(n, pairs, or_count):
    """Enumerate AND/OR colorings, assigning each vertex's remaining edges together."""
    incident = [[] for _ in range(n)]
    for j, (u, v) in enumerate(pairs):
        incident[u].append(j)
        incident[v].append(j)

    def visit(i, remaining, weights):
        if not 0 <= remaining <= n - i:
            return
        if i == n:
            yield tuple(weights)
            return
        a, b, c = incident[i]
        for x, y, z in ((1, 1, 2), (1, 2, 1), (2, 1, 1), (2, 2, 2)):
            if weights[a] in (0, x) and weights[b] in (0, y) and weights[c] in (0, z):
                new = weights.copy()
                new[a], new[b], new[c] = x, y, z
                yield from visit(i + 1, remaining - (x + y + z == 6), new)

    yield from visit(0, or_count, [0] * len(pairs))


def generate_challenge(name, layout, or_count, distance):
    points, pairs, bends = layout
    n = len(points)

    def candidates():
        for weights in colorings(n, pairs, or_count):
            graph = Graph(
                (2,) * n, tuple((*p, w) for p, w in zip(pairs, weights, strict=True))
            )
            space = StateSpace(graph)
            for goal, (u, v) in enumerate(pairs):
                (x, y, _), (a, b, _) = points[u], points[v]
                for state, d in space.to_goal(goal).items():
                    if d == distance:
                        # Prefer branching starts and straight targets. Break ties
                        # by canonical coloring, then by target length.
                        rank = (
                            len(space.adj[state]),
                            goal not in bends,
                            weights,
                            (x - a) ** 2 + (y - b) ** 2,
                        )
                        yield rank, graph, goal, state

    _, graph, goal, start = max(candidates(), key=lambda candidate: candidate[0])
    bends = {i: -d if start >> i & 1 else d for i, d in bends.items()}
    return name, points, list(graph.oriented(start)), goal, bends


def campaign():
    levels = []
    for name, points, edges, goal, bends in [
        *lessons(),
        *(generate_challenge(*c) for c in CHALLENGES),
    ]:
        nodes = [(p[0], p[1], p[2] if len(p) > 2 else 0) for p in points]
        graph = Graph(tuple(p[2] for p in nodes), tuple(edges))
        stats = StateSpace(graph).evaluate(0, goal)
        path = solve(graph, goal)
        if not path or len(path) != stats["par"]:
            raise ValueError(f"Cannot certify {name}")
        levels.append(
            {
                "name": name,
                "nodes": nodes,
                "edges": edges,
                "bends": bends,
                "goal": goal,
                "stats": stats,
            }
        )
    return levels


if __name__ == "__main__":
    levels = campaign()
    for level in levels:
        print(f"{level['name']:20}", level["stats"])
    OUTPUT.write_text(json.dumps(levels, indent=2) + "\n")
