"""Verify tutorial journeys on a staged website or a throwaway public build."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile

from prepare_pages import prepare

ROOT = Path(__file__).resolve().parents[1]


def verify(site, scratch, engine):
    def node(*args):
        subprocess.run(["node", *map(str, args)], cwd=ROOT, check=True,
                       env=dict(os.environ, TUTORIAL_ROOT=str(site), STORY_REVIEW_TEST_BROWSER=engine))

    node("--test", "tests/browser/tutorial.test.mjs", "tests/browser/tutorial-maintenance.test.mjs")
    if engine == "chromium":
        node("scripts/record-tutorial.mjs", site / "tutorial.html", "--check")
        kit = scratch / "workshop"
        node("scripts/package-tutorial.mjs", kit, site)
        node("tests/browser/offline-tutorial.mjs", kit)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public", nargs="?", type=Path, help="Existing public output to verify in place")
    parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="story-review-lessons-") as folder:
        scratch = Path(folder)
        if args.public:
            site = args.public.resolve(strict=True)
        else:
            prepare(scratch / "pages", "00000000-0000-0000-0000-000000000000", "1", "practice")
            site = scratch / "pages" / "public"
        verify(site, scratch, args.browser)


if __name__ == "__main__":
    main()
