"""Run with python tests/atc_smoke.py [game URL]."""

import argparse
from datetime import datetime, timedelta, timezone

from playwright.sync_api import Locator, Page, expect, sync_playwright


def action(page: Page, name: str, value=None) -> Locator:
    selector = f'[data-act="{name}"]'
    if value is not None:
        selector += f'[data-value="{value}"]'
    return page.locator(selector + ":visible")


def advance(page: Page, seconds: int = 1) -> None:
    # Let animation frames run without skipping over the simulation's frame cap.
    for _ in range(seconds * 10):
        page.clock.fast_forward(100)


def wait_for_call(page: Page, target: Locator) -> None:
    # Wait for the strip or clearance, as a player would. The assist can
    # temporarily reduce the rate of play when a crew needs an answer.
    for _ in range(45):
        if target.is_visible():
            return
        advance(page)
    expect(target).to_be_visible(timeout=500)


def first_watch(page: Page) -> None:
    action(page, "start").click()
    expect(page.locator("#watchName")).to_have_text("First snow")
    page.locator("#forecast").click()
    expect(page.locator("#panel")).to_contain_text("FN02")
    page.keyboard.press("Escape")
    page.keyboard.press("ArrowUp")
    page.keyboard.press("Enter")
    expect(page.locator("#undo")).to_be_visible()
    page.keyboard.press("Backspace")
    expect(page.locator("#undo")).to_be_hidden()

    for callsign in ("OA17", "FN02", "MB46", "GW03"):
        strip = action(page, "flight", callsign)
        wait_for_call(page, strip)
        strip.click()
        expect(page.locator("#callsign")).to_contain_text(callsign)
        action(page, "level", 3000).click()
        page.locator("#send").click()
        expect(page.locator("#hold")).to_be_enabled()
        if callsign == "OA17":
            advance(page, 2)
            page.keyboard.press("Space")
            expect(page.locator("#panelTitle")).to_have_text("Paused")
            frozen = page.locator("#clock").inner_text()
            advance(page, 2)
            expect(page.locator("#clock")).to_have_text(frozen)
            page.keyboard.press("Space")
            expect(page.locator("#panel")).to_be_hidden()
            action(page, "time").click()
        clear = page.locator("#send.confirm")
        wait_for_call(page, clear)
        expect(page.locator("#callsign")).to_contain_text(callsign)
        expect(page.locator("#status")).to_contain_text("ASSIST")
        clear.click()
        expect(page.locator("#msg")).to_contain_text("Cleared to land")

    wait_for_call(page, page.locator("#panel[open]"))
    expect(page.locator("#panelTitle")).to_have_text("Perfect watch")
    expect(page.locator('#panel [aria-label="3 stars"]')).to_be_visible()
    expect(page.locator("#panel .ticket").filter(has_text="People through")).to_contain_text("191")
    page.locator("#panel summary").click()
    expect(page.locator("#panel details .ticket")).to_have_count(4)


def next_watch(page: Page) -> None:
    page.reload()
    action(page, "roster").click()
    expect(action(page, "brief", 0).locator('[aria-label="3 stars"]')).to_be_visible()
    page.keyboard.press("Escape")
    action(page, "start").click()
    expect(page.locator("#panelTitle")).to_have_text("Outbound mail")
    action(page, "begin").click()
    action(page, "level", 9000).click()
    page.locator("#send").click()
    wait_for_call(page, action(page, "flight", "HW31"))
    action(page, "flight", "PM11").click()
    handoff = page.locator("#send.confirm")
    wait_for_call(page, handoff)
    handoff.click()
    expect(page.locator("#msg")).to_contain_text("Changing over")
    wait_for_call(page, page.locator("#count").filter(has_text="1 / 4"))
    expect(action(page, "flight", "PM11")).to_have_count(0)
    action(page, "pause").click()
    action(page, "menu").click()
    action(page, "custom").click()
    action(page, "daily").click()
    expect(page.locator("#panel")).to_contain_text("2026-01-01")
    action(page, "begin").click()
    expect(page.locator("#watchName")).to_have_text("Daily watch")


def free_play(page: Page) -> None:
    action(page, "pause").click()
    action(page, "menu").click()
    action(page, "custom").click()
    page.locator("#size").select_option("5")
    page.locator("#conditions").select_option("0")
    page.locator("#seed").fill("1963")
    action(page, "deal").click()
    expect(page.locator("#panelTitle")).to_have_text("Free play")
    expect(page.locator("#panel")).to_contain_text("4 of 5")
    expect(page.locator("#panel")).to_contain_text("Clear scope")
    action(page, "begin").click()
    expect(page.locator("#watchNo")).to_contain_text("1963")
    first_call = page.locator("#callsign").inner_text()
    page.reload()
    action(page, "start").click()
    expect(page.locator("#watchName")).to_have_text("Free play")
    expect(page.locator("#callsign")).to_have_text(first_call, use_inner_text=True)


def phone(page: Page) -> None:
    action(page, "start").tap()
    action(page, "flight", "OA17").tap()
    page.locator("#map").tap()
    expect(page.locator("#undo")).to_be_visible()
    page.locator("#undo").tap()
    expect(page.locator("#undo")).to_be_hidden()
    action(page, "level", 3000).tap()
    action(page, "speed", 0.8).tap()
    page.locator("#send").tap()
    advance(page, 2)
    page.locator("#hold").tap()
    action(page, "time").tap()
    action(page, "pause").tap()
    frozen = page.locator("#clock").inner_text()
    page.reload()
    expect(page.locator("#startLabel")).to_have_text("Resume watch")
    action(page, "start").tap()
    expect(page.locator("#clock")).to_have_text(frozen)
    expect(action(page, "level", 3000)).to_have_attribute("aria-pressed", "true")
    expect(action(page, "speed", 0.8)).to_have_attribute("aria-pressed", "true")
    expect(page.locator("#hold.held")).to_be_visible()
    expect(page.locator("#rate")).to_have_text("2×")
    page.locator("#hold").tap()
    page.locator("#tape").tap()
    expect(page.locator("#clock")).to_have_text("21:00:00")
    expect(page.locator("#send")).to_be_enabled()
    expect(page.locator("#hold")).to_be_disabled()
    page.locator("#tune").tap()
    expect(page.locator("#panelTitle")).to_have_text("Radio log")
    action(page, "voices").tap()
    expect(action(page, "voices")).to_contain_text("Off")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url", nargs="?", default="http://127.0.0.1:8764/")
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
            start = datetime(2026, 1, 1, tzinfo=timezone.utc)
            page.clock.install(time=start)
            page.clock.pause_at(start + timedelta(minutes=1))
            page.goto(args.url)
            if touch:
                phone(page)
            else:
                first_watch(page)
                next_watch(page)
                free_play(page)
            page.close()
            assert not errors, errors
            print(f"{width}x{height} passed")
        browser.close()


if __name__ == "__main__":
    main()
