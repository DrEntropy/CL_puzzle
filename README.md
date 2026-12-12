# Fliplogic

**[Play Fliplogic in your browser](https://drentropy.github.io/CL_puzzle/)**

A browser puzzle game about nondeterministic constraint logic (NCL). Reverse the marked arrow without starving a gate. Six interactive lessons lead from a single AND gate to a lockable bit of memory. Twelve generated challenges follow.

## Run locally

```sh
uv run cl-puzzle
```

Open [the local game](http://127.0.0.1:8000/). Use `uv run cl-puzzle --port 8042` to choose another port. The server listens on loopback. It serves only static files, with local fonts and no external scripts. Python 3.12 or later is required. After setup, playing needs no network connection. To skip development tools on first install, use `uv run --no-dev cl-puzzle`.

## How to play

- Click an edge to reverse it. Click a gate to inspect it. A counter of **3 / 2** means 3 units of weight point in and the gate needs at least 2.
- In levels 1 and 2, choose **Show sums** to replace the AND and OR labels with the weights of the incoming wires. Flip a wire and watch the sum change. Both gates have the same minimum of 2.
- Use **Z** to undo, **R** to restart, **H** for a hint, **F** for focus mode and **?** for help. Tab to an arrow and press Enter or Space to flip it. On narrow screens, focus mode lets you pan across a larger circuit.
- **Guide → Gadgets** animates the logic one move at a time. **State space** lets you inspect reachable orientations by minimum distance from the starting position. **Complexity** connects the game to quantified Boolean formulas and PSPACE.
- In **Editor**, start from a template or a blank board. Add gates and free ports, then choose red or blue and click two endpoints in order. Flip sets initial directions. Goal picks the winning edge. A background worker verifies legality and solvability before you can test or save.
- Campaign best scores, the current unfinished campaign run, the sound setting, an editor draft and saved puzzles live in local storage for the browser and origin you use. Switching hostnames or ports changes that storage. Saved levels appear under **Levels → My puzzles**.

## Rules and sources

The game implements the unbounded, configuration-to-edge problem of Robert A. Hearn and Erik D. Demaine. See [the original ICALP 2002 paper](https://erikdemaine.org/papers/NCL_ICALP2002/) and [the 2005 journal paper](https://erikdemaine.org/papers/NCL_TCS/paper.pdf), especially sections 2 and 3 and Figure 6.

An orientation is legal when every vertex receives at least its integer demand in incoming edge weight. Reverse one edge per move, preserving legality. The objective is to reverse a designated edge relative to its initial orientation. There is no limit on how many times a wire can turn. Gates never fire automatically.

| Vertex | Incident weights | Minimum | Consequence |
| --- | --- | --- | --- |
| AND | 1, 1, 2 | 2 | Blue can leave only when both reds enter. |
| OR | 2, 2, 2 | 2 | Any one incoming blue suffices. |
| Tutorial port | One red or blue | 0 | This end never blocks a move. |

The tutorial closes loose diagram ends with zero-demand vertices from general NCL. Its fifth level adapts the paper’s latch. The sixth adds a check that forces a write followed by a relock. The challenge boards use exclusively degree-three AND/OR gates. The editor also allows general minimum-2 gates, zero-demand ports, weights 1 and 2, up to two parallel links, 18 vertices and 21 edges. It excludes loops. The Python engine supports general integer demands, nonnegative integer weights, loops and parallel edges.

## Generation and verification

```sh
uv run python -m cl_puzzle.generate
uv run pytest -q
uv run ruff check src tests
```

To run the browser tests on machines without Playwright Chromium or macOS Chrome, first run `uv run playwright install chromium`. Those tests skip when neither browser is installed. Run just the mathematical tests with `uv run pytest tests/test_logic.py`.

- [logic.py](src/cl_puzzle/logic.py) stores a state as one bit per edge. Only the former head can lose inflow. A loop retains its contribution. Forward breadth-first search returns a shortest edge sequence or exhausts the reachable component.
- [generate.py](src/cl_puzzle/generate.py) specifies embedded cubic graph families, OR counts and target distances. It enumerates consistent AND/OR edge colorings. A capacity bound prunes partial orientations that cannot satisfy a vertex. For each possible goal, reverse breadth-first search starts at all states that can flip it immediately and excludes the goal edge from intermediate transitions. The generator selects starts at exactly the requested distance, preferring branching starts and straight goals.
- For every selected board, a second forward search checks the minimum. [campaign.json](src/cl_puzzle/static/campaign.json) stores counts of legal and reachable states, par, number of shortest paths and the fewest extra flips of already-used edges among shortest paths. These are computed before export. The game recomputes hints from the actual position.
- [test_logic.py](tests/test_logic.py) uses direct inflow sums and a separate forward traversal to check the implementation and the exported campaign. [test_browser.py](tests/test_browser.py) compares both engines across every legal campaign orientation and plays all levels via the UI. It also covers invalid edits, unreachable goals, custom saves, mobile controls and undo.

Challenge pars are **8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 26**. These measure optimal length. Perceived difficulty varies with available choices. For example, Double Take has 30 legal positions but only 15 reachable ones. The Last Circuit has 21 edges, 2,097,152 possible orientations, 76 legal positions and 42,000 optimal routes. Even the best route must spend at least five moves reusing edges.

## Assets

The original SVG board, logo, character and icons are local. [DM Sans](https://fontsource.org/fonts/dm-sans), [Space Grotesk](https://fontsource.org/fonts/space-grotesk) and [Caveat](https://fontsource.org/fonts/caveat) are bundled under the SIL Open Font License. Their notices are in [fonts](src/cl_puzzle/static/fonts).

## How Fliplogic was created

Created by **GPT-6.3 Astra "Extra High"**.

### Original prompt

> This folder is set up to use UV so use that.  Just teh default uv init was done. Design and implement a polished browser-based puzzle game based on Hearn and Demaine's nondeterministic constraint logic.
>
> Study the original mathematical formulation and faithfully implement its rules. Create an exact state-space solver and use it to generate puzzles of increasing difficulty.
>
> Develop an interactive tutorial that progresses from simple AND and OR vertices to sophisticated computational gadgets. Include animated transitions, hints, undo, a level editor, and visual explanations of how the gadgets work.
>
> Use automated testing to verify the mathematical correctness of the implementation. Evaluate the generated puzzles computationally before including them.
>
> Make this both a genuinely enjoyable game and an educational introduction to computational complexity.
