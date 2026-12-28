"""Run the isolated 23-tool browser regression suite against the built dist directory.

Install Playwright and its Chromium browser first, or set CHROMIUM_PATH to an
existing compatible executable. Tests serve dist on loopback and mock all APIs.
"""
import os
from pathlib import Path
import subprocess
import sys
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = [
    "prompt-course-browser.py",
    "appearance-browser.py",
    "translation-studio-browser.py",
    "productivity-browser-audit.py",
    "task-notes-deep-browser.py",
    "project-templates-browser.py",
    "calendar-deep-browser.py",
    "knowledge-deep-browser.py",
    "coding-deep-browser.py",
    "image-studio-deep-browser.py",
    "creation-tools-browser-fixture.py",
    "creation-tools-populated-mobile.py",
    "planning-tools-browser.py",
    "personal-tools-browser.py",
    "export-backup-browser.py",
    "admin-backup-browser.py",
    "standup-race-browser.py",
    "web-reader-review-browser.py",
    "model-picker-browser.py",
    "chat-voice-browser.py",
    "privacy-browser.py",
    "offline-route-browser.py",
    "chat-redesign-browser.py",
    "tool11-13-deep-browser.py",
    "okr-standup-mindmap-deep-browser.py",
    "flashcard-finance-focus-deep-browser.py",
    "private-tools-deep-browser.py",
    "antigravity-canvas-browser.py",
    "tool-catalog-browser.py",
    "midnight-theme-browser.py",
    "unified-discovery-browser.py",
    "learning-roadmap-browser.py",
    "course-practice-browser.py",
    "course-portfolio-browser.py",
    "starter-projects-browser.py",
    "private-feedback-browser.py",
    "chat-reliability-browser.py",
    "getting-started-browser.py",
    "phase6-polish-browser.py",
    "github-export-security-browser.py",
    "account-welcome-browser.py",
]

def main():
    if not (ROOT / "dist/index.html").is_file():
        raise SystemExit("Build first: npm run build:vercel")
    env = os.environ.copy()
    override = env.get("CHROMIUM_PATH") or env.get("CHROMIUM_EXECUTABLE")
    if override:
        chromium = Path(override)
    else:
        with sync_playwright() as playwright:
            chromium = Path(playwright.chromium.executable_path)
    if not chromium.is_file():
        raise SystemExit("No Chromium found. Run python -m playwright install chromium or set CHROMIUM_PATH.")
    env["CHROMIUM_PATH"] = str(chromium.resolve())
    env["CHROMIUM_EXECUTABLE"] = env["CHROMIUM_PATH"]
    for name in SCRIPTS:
        print(f"=== {name} ===", flush=True)
        subprocess.run([sys.executable, "-u", str(ROOT / "scripts" / name)], cwd=ROOT, env=env, check=True)
    print(f"PASS: {len(SCRIPTS)} isolated browser suites", flush=True)

if __name__ == "__main__":
    main()
