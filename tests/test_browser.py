"""End-to-end gameplay, plus exhaustive Python / JavaScript conformance."""

import json
import threading
from pathlib import Path

import pytest
from playwright.sync_api import expect, sync_playwright

from cl_puzzle import server
from cl_puzzle.generate import OUTPUT
from cl_puzzle.logic import Graph, StateSpace

LEVELS = json.loads(OUTPUT.read_text())


@pytest.fixture(scope="module")
def browser_server():
    with server(0) as httpd, sync_playwright() as pw:
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            if Path(pw.chromium.executable_path).exists():
                browser = pw.chromium.launch()
            elif Path("/Applications/Google Chrome.app").exists():
                browser = pw.chromium.launch(channel="chrome")
            else:
                pytest.skip(
                    "Run uv run playwright install chromium for the browser tests"
                )
            yield browser, f"http://127.0.0.1:{httpd.server_port}/"
            browser.close()
        finally:
            httpd.shutdown()
            thread.join()


@pytest.fixture
def page(browser_server):
    browser, url = browser_server
    page = browser.new_page(
        viewport={"width": 1320, "height": 830}, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(2500)
    page.goto(url)
    page.wait_for_selector("#drawing")
    page.click("#audio")
    yield page
    page.close()
    assert not errors


def test_every_legal_orientation_matches_python(page):
    for b in LEVELS:
        g = Graph(tuple(n[2] for n in b["nodes"]), tuple(tuple(e) for e in b["edges"]))
        space = StateSpace(g)
        dist = space.to_goal(b["goal"])
        expected = {
            str(s): [list(g.moves(s)), 0 if s & (1 << b["goal"]) else dist.get(s)]
            for s in space.adj
        }
        actual = page.evaluate(
            """async ([b, states]) => {
            const {allowed,valid,solve}=await import('./logic.js')
            return Object.fromEntries(states.map(s=>{
                if (!valid(b,s)) throw Error('Rejected legal state')
                const moves=b.edges.map((_,i)=>i).filter(i=>allowed(b,s,i))
                const path=solve(b,s)
                let state=s
                for (const i of path||[]) {
                    if(!allowed(b,state,i)) throw Error('Illegal hint')
                    state^=1<<i
                }
                if(path && !(state>>b.goal&1)) throw Error('Missed goal')
                return [s,[moves,path?.length??null]]
            }))
        }""",
            [b, list(map(int, expected))],
        )
        assert actual == expected


def test_play_whole_campaign(page):
    for b in LEVELS:
        expect(page.locator("h1")).to_have_text(b["name"])
        for step in range(b["stats"]["par"]):
            page.keyboard.press("h")
            page.locator(".suggest .hit").click()
            assert page.inner_text("#count") == str(step + 1)
        expect(page.locator("dialog h2")).to_have_text("Perfect solve!")
        page.click("#continue")
    expect(page.locator(".solved")).to_have_count(len(LEVELS))
    page.reload()
    page.click('[data-view="levels"]')
    expect(page.locator(".solved")).to_have_count(len(LEVELS))


def test_names_and_sums_are_two_views_of_the_same_rule(page):
    def flip(i):
        page.click(f'[data-edge="{i}"] .hit')

    def check_gate(v, weights):
        gate = page.locator(f'[data-node="{v}"]')
        assert gate.locator(".sum text").all_text_contents() == list(weights)
        assert (
            gate.locator(".count").text_content()
            == f"{sum(map(int, weights.split('+')))} / 2"
        )

    page.click("#hint")
    page.click("#sums")
    expect(page.locator(".suggest")).to_have_count(1)
    check_gate(2, "2")
    flip(0)
    check_gate(2, "1+2")
    expect(page.locator("#live-counter")).to_contain_text("3 in, 2 needed")
    flip(2)
    expect(page.locator("#feedback")).to_contain_text("Blocked")
    page.click("#sums")
    expect(page.locator('[data-node="2"]')).to_contain_text("AND")
    assert page.inner_text("#count") == "1"
    page.click("#sums")
    flip(1)
    check_gate(2, "1+1+2")
    flip(2)
    check_gate(2, "1+1")
    page.click("#continue")

    page.set_viewport_size({"width": 375, "height": 812})
    expect(page.locator(".rules")).to_contain_text(
        "AND and OR are names for the wiring"
    )
    page.click("#sums")
    check_gate(6, "2")
    flip(0)
    flip(4)
    check_gate(6, "2+2")
    page.click("#undo")
    check_gate(6, "2")
    flip(4)
    flip(6)
    check_gate(6, "2")
    expect(page.locator(".takeaway")).to_contain_text("same minimum of 2")
    page.click("#continue")
    expect(page.locator("#sums")).to_have_count(0)


def test_controls_and_mobile(page):
    page.set_viewport_size({"width": 390, "height": 844})
    page.click(".target .hit")
    assert "Blocked" in page.inner_text("#feedback")
    assert page.inner_text("#count") == "0"
    page.click('[data-edge="0"] .hit')
    assert page.text_content(".count") == "3 / 2"
    page.reload()
    assert page.text_content(".count") == "3 / 2"
    page.keyboard.press("z")
    assert page.text_content(".count") == "2 / 2"
    page.click('[data-edge="1"] .hit')
    page.click("#reset")
    assert page.inner_text("#count") == "0"
    page.click("#focus")
    page.keyboard.press("Escape")
    page.click("#help")
    page.click("#openGuide")
    page.click("#forward")
    assert page.text_content(".count") == "3 / 2"
    for tab in ["space", "complexity", "gadgets"]:
        page.click(f'[data-mode="{tab}"]')
        assert page.evaluate("document.body.scrollWidth <= window.innerWidth")
    page.select_option("#diagram", "5")
    for _ in range(8):
        page.click("#forward")
    assert "Replay" in page.inner_text("#forward")
    page.click('[data-mode="space"]')
    page.select_option("#diagram", "17")
    assert "42,000" in page.inner_text(".stats")
    page.click('[data-layer="0"]')
    assert "Initial goal direction" in page.inner_text("#progress")


def test_editor_rejects_invalid_and_unreachable(page):
    page.click('[data-view="editor"]')
    expect(page.locator("#verdict")).to_contain_text("Par 3")
    page.click(".target .hit")
    expect(page.locator("#test")).to_be_disabled()
    page.click("#editUndo")
    page.click('[data-tool="erase"]')
    page.click('[data-edge="0"] .hit')
    expect(page.locator("#verdict")).to_contain_text("Unreachable")
    expect(page.locator("#save")).to_be_disabled()
    page.click("#editUndo")
    page.click("#remix")
    page.select_option("#template", "17")
    page.click("#copy")
    expect(page.locator("#verdict")).to_contain_text("Par 26")


def test_build_and_save_puzzle(page):
    page.click('[data-view="editor"]')
    page.click("#new")
    page.fill(".edit-title input", "My test <circuit>")
    svg = page.locator("#canvas svg")
    box = svg.bounding_box()
    svg.click(position={"x": box["width"] / 2, "y": box["height"] / 2})
    page.click('[data-tool="port"]')
    for x, y in [(0.16, 0.2), (0.16, 0.8), (0.85, 0.5)]:
        svg.click(position={"x": box["width"] * x, "y": box["height"] * y})
    for tool, a, b in [("red", 0, 1), ("red", 0, 2), ("blue", 3, 0)]:
        page.click(f'[data-tool="{tool}"]')
        page.click(f'[data-node="{a}"]')
        page.click(f'[data-node="{b}"]')
    page.click('[data-tool="goal"]')
    page.click('[data-edge="2"] .hit')
    expect(page.locator("#verdict")).to_contain_text("Par 3")
    page.click("#save")
    page.click("#test")
    expect(page.locator("h1")).to_have_text("My test <circuit>")
    page.reload()
    page.click('[data-view="levels"]')
    page.click('[data-play="-1"]')
    expect(page.locator("h1")).to_have_text("My test <circuit>")
    page.click("#edit-custom")
    expect(page.locator("#verdict")).to_contain_text("Par 3")
