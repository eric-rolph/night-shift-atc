"""Run with python tests/browser_smoke.py [rescue URL]."""

import argparse
from datetime import datetime, timedelta, timezone

from playwright.sync_api import Page, expect, sync_playwright


def advance(page: Page, seconds: int) -> None:
    # Skip intermediate paints but stay under the game's 150 ms frame cap.
    for _ in range(seconds * 8):
        page.clock.fast_forward(125)


def play_shift(page: Page) -> None:
    page.locator('[data-action="start"]').click()
    expect(page.locator("#watchName")).to_have_text("First contact")
    page.locator('[data-port="BOS"]').click()
    advance(page, 2)
    expect(page.locator('[data-flight="OA17"]')).to_contain_text("En route")
    page.keyboard.press("Space")
    expect(page.locator("#panelTitle")).to_have_text("Paused")
    before = page.locator("#clock").inner_text()
    advance(page, 2)
    expect(page.locator("#clock")).to_have_text(before)
    page.keyboard.press("Space")
    expect(page.locator("#panel")).to_be_hidden()
    page.keyboard.press("r")
    expect(page.locator("#tapes")).to_have_text("1/2")
    expect(page.locator('[data-flight="OA17"]')).to_contain_text("Awaiting route")

    page.keyboard.press("b")
    page.keyboard.press("x")
    expect(page.locator("#rate")).to_have_text("2×")
    advance(page, 2)
    expect(page.locator('[data-flight="NF42"]')).to_be_visible()
    # Drag NF42 north around the storm, then west into Bangor. Coordinates
    # are fractions of the visible desktop map, independent of pixel density.
    box = page.locator("#map").bounding_box()
    assert box
    page.mouse.move(box["x"] + .88 * box["width"], box["y"] + .49 * box["height"])
    page.mouse.down()
    for x, y in [(.71, .22), (.455, .22)]:
        page.mouse.move(box["x"] + x * box["width"], box["y"] + y * box["height"], steps=8)
    page.mouse.up()
    expect(page.locator('[data-flight="NF42"]')).to_contain_text("En route")
    advance(page, 3)
    expect(page.locator('[data-flight="FC02"]')).to_be_visible()
    page.keyboard.press("j")
    advance(page, 3)
    page.locator('[data-flight="ME09"]').click()
    page.locator('[data-port="YHZ"]').click()
    advance(page, 6)
    expect(page.locator("#panelTitle")).to_have_text("Shift complete")
    expect(page.locator('#panel [aria-label="3 stars"]')).to_be_visible()
    expect(page.locator("#panel")).to_contain_text("114 people safe")
    page.locator('[data-action="next"]').click()
    expect(page.locator("#watchName")).to_have_text("Cross traffic")
    page.keyboard.press("j")
    advance(page, 2)
    page.keyboard.press("y")
    advance(page, 3)
    expect(page.locator('[data-flight="TA31"]')).to_contain_text("Crossing in")
    expect(page.locator('[data-flight="DC24"]')).to_contain_text("Crossing in")


def check_progress_and_daily(page: Page) -> None:
    page.reload()
    page.locator('[data-action="shifts"]').click()
    expect(page.locator('[data-shift="0"] [aria-label="3 stars"]')).to_be_visible()
    page.keyboard.press("Escape")
    page.locator('[data-action="start"]').click()
    expect(page.locator("#watchName")).to_have_text("Cross traffic")
    page.locator('[data-action="pause"]').click()
    page.locator('[data-action="menu"]').click()
    page.locator('[data-action="daily"]').click()
    page.locator('[data-action="deal"]').click()
    expect(page.locator("#watchName")).to_have_text("Daily challenge")
    expect(page.locator("#watchNo")).to_have_text("2026-01-01")
    page.locator('[data-port="BOS"]').click()
    advance(page, 1)
    expect(page.locator('[data-action="rewind"]')).to_be_enabled()


def phone(page: Page) -> None:
    page.locator('[data-action="start"]').tap()
    page.locator('[data-flight="OA17"]').tap()
    page.locator("#map").tap()  # A waypoint in the middle of the scope.
    expect(page.locator('[data-action="undo"]')).to_be_visible()
    page.locator('[data-action="undo"]').tap()
    expect(page.locator('[data-action="undo"]')).to_be_hidden()
    page.locator('[data-port="BOS"]').tap()
    advance(page, 2)
    expect(page.locator('[data-flight="OA17"]')).to_contain_text("En route")
    page.locator('[data-action="pause"]').tap()
    page.locator('[data-action="retry"]').tap()
    expect(page.locator('[data-flight="OA17"]')).to_contain_text("Awaiting route")
    expect(page.locator('[data-action="rewind"]')).to_be_disabled()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8764/rescue.html")
    parser.add_argument("--channel", default="chrome", help="Use chromium for Playwright's own browser.")
    args = parser.parse_args()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        for width, height, touch in [(1440, 900, False), (360, 740, True)]:
            page = browser.new_page(viewport={"width": width, "height": height},
                                    has_touch=touch, is_mobile=touch)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
            date = datetime(2026, 1, 1, tzinfo=timezone.utc)
            page.clock.install(time=date)
            page.clock.pause_at(date + timedelta(minutes=1))
            page.goto(args.url)
            if touch:
                phone(page)
            else:
                play_shift(page)
                check_progress_and_daily(page)
            page.close()
            assert not errors, errors
            print(f"{width}x{height} passed")
        browser.close()


if __name__ == "__main__":
    main()
