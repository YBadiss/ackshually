#!/usr/bin/env python3
"""The app's String Catalogs against the code that was just built (#102).

    App/Scripts/strings.py check <DerivedData>   # fails on missing, stale or untranslated strings (CI, Unit job)
    App/Scripts/strings.py sync <DerivedData>    # writes the extracted strings into Localizable.xcstrings

<DerivedData> is the -derivedDataPath of a build of the Ackshually scheme (or ~/Library/Developer/Xcode/DerivedData/
Ackshually-…). The compiler writes every localizable string it sees (Text("…"), String(localized:), Button("…"), …)
to .stringsdata files; `xcstringstool sync` merges them into the catalog exactly as Xcode does when it builds.

`check` fails when:
  - the catalog isn't in sync with the code (a new string not in it yet, or one the code no longer uses: stale);
  - a string has no French translation, or one marked "needs review" / "new";
  - InfoPlist.xcstrings misses French for a key.
Seconds, no simulator: it only reads the build's .stringsdata files. A string compiled only in Release (inside
`#if !DEBUG` / `#else`) isn't seen: keep localized strings outside `#if` (see RouteStatus).
"""
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

APP = pathlib.Path(__file__).resolve().parent.parent
CATALOG = APP / "Sources/Resources/Localizable.xcstrings"
INFO_PLIST_CATALOG = APP / "Sources/Resources/InfoPlist.xcstrings"
LANGUAGES = ["fr"]


def stringsdata(derived: pathlib.Path) -> list[pathlib.Path]:
    """The app target's .stringsdata (not the tests')."""
    sources = {p.stem for p in (APP / "Sources").rglob("*.swift")}
    # Only files whose source still exists: a cached DerivedData (CI starts from main's) keeps the .stringsdata of a
    # file deleted on the branch.
    files = [p for p in derived.glob("Build/Intermediates.noindex/Ackshually.build/*/Ackshually.build/**/*.stringsdata")
             if p.stem in sources]
    if not files:
        sys.exit(f"strings.py: no .stringsdata under {derived}: build the Ackshually scheme with that -derivedDataPath first")
    return sorted(files)


def sync(catalog: pathlib.Path, derived: pathlib.Path) -> None:
    args = ["xcrun", "xcstringstool", "sync", str(catalog)]
    for f in stringsdata(derived):
        args += ["--stringsdata", str(f)]
    subprocess.run(args, check=True)


def translated(unit_or_variations: dict) -> bool:
    """A localization's `stringUnit` is translated, or every one of its plural/device variations is."""
    if "stringUnit" in unit_or_variations:
        return unit_or_variations["stringUnit"].get("state") == "translated"
    variations = unit_or_variations.get("variations", {})
    if not variations:
        return False
    return all(translated(v) for kind in variations.values() for v in kind.values())


def untranslated(catalog: dict) -> list[str]:
    problems = []
    for key, entry in catalog["strings"].items():
        if entry.get("shouldTranslate") is False:
            continue
        for lang in LANGUAGES:
            loc = entry.get("localizations", {}).get(lang)
            if loc is None or not translated(loc):
                problems.append(f"  no {lang} translation: {key!r}")
    return problems


def check(derived: pathlib.Path) -> int:
    problems = []
    with tempfile.TemporaryDirectory() as tmp:
        synced = pathlib.Path(tmp) / CATALOG.name
        shutil.copy(CATALOG, synced)
        sync(synced, derived)
        before = json.loads(CATALOG.read_text())["strings"]
        after = json.loads(synced.read_text())["strings"]
    for key in sorted(after.keys() - before.keys()):
        problems.append(f"  not in the catalog yet: {key!r}")
    for key, entry in sorted(after.items()):
        if entry.get("extractionState") == "stale":
            problems.append(f"  stale (no longer in the code): {key!r}")
    problems += untranslated(json.loads(CATALOG.read_text()))
    problems += [p.replace("translation", "translation in InfoPlist.xcstrings") for p in untranslated(json.loads(INFO_PLIST_CATALOG.read_text()))]
    if problems:
        print("String Catalog check failed (run `App/Scripts/strings.py sync <DerivedData>`, then translate):")
        print("\n".join(problems))
        return 1
    print(f"String Catalog OK: {len(before)} strings, all in {', '.join(LANGUAGES)}.")
    return 0


def main() -> int:
    if len(sys.argv) != 3 or sys.argv[1] not in ("check", "sync"):
        print(__doc__)
        return 2
    derived = pathlib.Path(sys.argv[2]).expanduser()
    if sys.argv[1] == "sync":
        sync(CATALOG, derived)
        return 0
    return check(derived)


if __name__ == "__main__":
    sys.exit(main())
