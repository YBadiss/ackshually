# Sorter bench (S14)

- Date: 2026-12-31 14:19:37 +0000
- Set: `sort-set.json` · model `gemini-helium` · 127.0.0.1
- Input per file: name, PDF title, page count, first 2 pages' text (≤1500 chars); no PDF

## Scenario: empty

**13/13 files right** (group 13, role 13, not-a-rulebook flag 13)

| File | Expected | Suggested | Title | Reason | OK |
|---|---|---|---|---|---|
| root-law.pdf | Root · core | new “Root” · core | Law of Root | Main formal rules reference | ✅ |
| root-learning.pdf | Root · core | new “Root” · core | Learning to Play | Main learning guide | ✅ |
| root-riverfolk-learning.pdf | Root · add_on | new “Root” · add_on | Riverfolk Expansion | Expansion learning guide | ✅ |
| root-underworld-learning.pdf | Root · add_on | new “Root” · add_on | Underworld Expansion | Expansion learning guide | ✅ |
| root-marauder-learning.pdf | Root · add_on | new “Root” · add_on | Marauder Expansion | Expansion learning guide | ✅ |
| root-homeland-learning.pdf | Root · add_on | new “Root” · add_on | Homeland Expansion | Expansion learning guide | ✅ |
| root-clockwork-law.pdf | Root · add_on | new “Root” · add_on | Law of Botics | Solo and bot rules | ✅ |
| root-walkthrough.pdf | Root · add_on | new “Root” · add_on | Walkthrough | Extended example of play | ✅ |
| azul.pdf | Azul · core | new “Azul” · core | Rulebook | Base game rulebook | ✅ |
| dune-imperium.pdf | Dune Imperium · core | new “Dune: Imperium” · core | Rulebook | Base game rulebook | ✅ |
| powergrid.pdf | Power Grid · core | new “Power Grid” · core | Rulebook | Base game rulebook | ✅ |
| score-sheet.pdf | not a rulebook | not a rulebook (new “Azul”) | Score Sheet | Score sheet, not rules | ✅ |
| player-aid.pdf | not a rulebook | not a rulebook (new “Unknown”) | Player Aid | Player aid summary | ✅ |

## Scenario: existing

**12/12 files right** (group 12, role 12, not-a-rulebook flag 12)

| File | Expected | Suggested | Title | Reason | OK |
|---|---|---|---|---|---|
| root-learning.pdf | Root · core | existing root-law-existing.pdf · core | Learning to Play | Main learning guide for the base game of Root | ✅ |
| root-riverfolk-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Riverfolk | Expansion learning guide for Lizard Cult and Riverfolk Company | ✅ |
| root-underworld-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Underworld | Expansion learning guide for Underground Duchy and Corvid Conspiracy | ✅ |
| root-marauder-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Marauder | Expansion learning guide for Lord of the Hundreds and Keepers in Iron | ✅ |
| root-homeland-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Homeland | Expansion learning guide for Lilypad Diaspora and Twilight Council | ✅ |
| root-clockwork-law.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Law of Botics | Bot rules for Root Clockwork expansion | ✅ |
| root-walkthrough.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Walkthrough | Two-turn extended example of play walkthrough | ✅ |
| azul.pdf | Azul · core | new “Azul” · core | Rulebook | Core rulebook for Azul | ✅ |
| dune-imperium.pdf | Dune Imperium · core | new “Dune: Imperium” · core | Rulebook | Core rulebook for Dune: Imperium | ✅ |
| powergrid.pdf | Power Grid · core | new “Power Grid” · core | Rulebook | Core rulebook for Power Grid | ✅ |
| score-sheet.pdf | not a rulebook | not a rulebook (new “Azul”) | Score Sheet | Score sheet, not a rulebook | ✅ |
| player-aid.pdf | not a rulebook | not a rulebook (new “Unknown”) | Player Aid | Player aid turn summary, not a rulebook | ✅ |

