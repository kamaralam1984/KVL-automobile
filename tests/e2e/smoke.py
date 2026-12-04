"""
KVL AUTO STUDIO end-to-end smoke test (Python Playwright).

Starts nothing itself: run the app first (`npm run build && npm start`, default port 3000),
then:  python3 tests/e2e/smoke.py [base_url]
Checks every route on desktop and mobile for console/page errors and horizontal overflow,
and runs a light accessibility scan (unnamed controls, duplicate ids, one <h1>, lang).
Exits non-zero on any failure. Install once with: pip install playwright && playwright install chromium
(or point CHROMIUM_PATH at an existing Chromium binary).
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
ROUTES = ["/", "/dashboard", "/engine", "/ev", "/customizer", "/driving", "/finance", "/maintenance", "/compare", "/garage", "/knob-playground", "/settings"]
IGNORE = ("Download the React DevTools", "WebGL", "GPU stall", "THREE.WebGLRenderer")
A11Y = """() => {
  const unnamed = [...document.querySelectorAll('button, [role=button], [role=slider], [role=switch], input:not([type=hidden]), select, a[href]')]
    .filter(e => e.offsetParent !== null && !(e.getAttribute('aria-label') || e.textContent.trim() || e.getAttribute('title') || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.closest('label') || e.getAttribute('aria-labelledby')))
    .map(e => e.outerHTML.slice(0, 80));
  const ids = [...document.querySelectorAll('[id]')].map(e => e.id); const dup = ids.filter((v, i) => ids.indexOf(v) !== i);
  return { unnamed, dup: [...new Set(dup)], h1: document.querySelectorAll('h1').length, lang: document.documentElement.lang };
}"""

failures = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None, args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    for tag, vp in (("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})):
        ctx = browser.new_context(viewport=vp)
        ctx.add_init_script("localStorage.setItem('kvl-tour-seen', JSON.stringify(['/', '/dashboard', '/customizer']))")
        page = ctx.new_page()
        for route in ROUTES:
            errors = []
            page.on("pageerror", lambda e, errors=errors: errors.append(str(e)[:200]))
            page.on("console", lambda m, errors=errors: errors.append(m.text[:200]) if m.type == "error" and not any(s in m.text for s in IGNORE) else None)
            page.goto(BASE + route, wait_until="networkidle", timeout=120000)
            page.wait_for_timeout(1500)
            overflow = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
            problems = []
            if errors: problems.append(f"console: {errors[:2]}")
            if overflow > 1: problems.append(f"horizontal overflow {overflow}px")
            if tag == "desktop":
                a = page.evaluate(A11Y)
                if a["unnamed"]: problems.append(f"unnamed controls: {a['unnamed'][:2]}")
                if a["dup"]: problems.append(f"duplicate ids: {a['dup'][:3]}")
                if a["h1"] != 1: problems.append(f"{a['h1']} h1 elements")
                if not a["lang"]: problems.append("missing lang")
            print(f"{'FAIL' if problems else 'ok  '} {tag:7} {route} {'; '.join(problems)}")
            if problems: failures.append((tag, route, problems))
        ctx.close()
    browser.close()

print(f"\n{len(ROUTES) * 2 - len(failures)} / {len(ROUTES) * 2} route checks passed")
sys.exit(1 if failures else 0)
