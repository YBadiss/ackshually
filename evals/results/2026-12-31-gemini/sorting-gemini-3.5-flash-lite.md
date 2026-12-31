# Sorter bench (S14)

- Date: 2026-12-31 14:19:28 +0000
- Set: `sort-set.json` · model `gemini-3.5-flash-lite` · 127.0.0.1
- Input per file: name, PDF title, page count, first 2 pages' text (≤1500 chars); no PDF

## Scenario: empty

**13/13 files right** (group 13, role 13, not-a-rulebook flag 13)

| File | Expected | Suggested | Title | Reason | OK |
|---|---|---|---|---|---|
| root-law.pdf | Root · core | new “Root” · core | Law of Root | Comprehensive rules reference for Root | ✅ |
| root-learning.pdf | Root · core | new “Root” · core | Learning to Play | Main learning guide for Root | ✅ |
| root-riverfolk-learning.pdf | Root · add_on | new “Root” · add_on | The Riverfolk Expansion Learning to Play | Learning guide for the Riverfolk expansion | ✅ |
| root-underworld-learning.pdf | Root · add_on | new “Root” · add_on | The Underworld Expansion Learning to Play | Learning guide for the Underworld expansion | ✅ |
| root-marauder-learning.pdf | Root · add_on | new “Root” · add_on | The Marauder Expansion Learning to Play | Learning guide for the Marauder expansion | ✅ |
| root-homeland-learning.pdf | Root · add_on | new “Root” · add_on | Homeland Expansion Learning to Play | Learning guide for the Homeland expansion | ✅ |
| root-clockwork-law.pdf | Root · add_on | new “Root” · add_on | Law of Botics | Solo and bot rules reference for Root | ✅ |
| root-walkthrough.pdf | Root · add_on | new “Root” · add_on | Walkthrough | Extended gameplay walkthrough for Root | ✅ |
| azul.pdf | Azul · core | new “Azul” · core | Rulebook | Core rulebook for Azul | ✅ |
| dune-imperium.pdf | Dune Imperium · core | new “Dune: Imperium” · core | Rulebook | Core rulebook for Dune: Imperium | ✅ |
| powergrid.pdf | Power Grid · core | new “Power Grid” · core | Rulebook | Core rulebook for Power Grid | ✅ |
| score-sheet.pdf | not a rulebook | not a rulebook (new “Azul”) | Score Sheet | Not a rulebook, just a score sheet | ✅ |
| player-aid.pdf | not a rulebook | not a rulebook (new “Unknown”) | Player Aid | Not a rulebook, just a player aid summary | ✅ |

## Scenario: existing

**12/12 files right** (group 12, role 12, not-a-rulebook flag 12)

| File | Expected | Suggested | Title | Reason | OK |
|---|---|---|---|---|---|
| root-learning.pdf | Root · core | existing root-law-existing.pdf · core | Learning to Play | Base game learning guide | ✅ |
| root-riverfolk-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | The Riverfolk Expansion Learning to Play | Expansion learning guide | ✅ |
| root-underworld-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | The Underworld Expansion Learning to Play | Expansion learning guide | ✅ |
| root-marauder-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | The Marauder Expansion Learning to Play | Expansion learning guide | ✅ |
| root-homeland-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Homeland Expansion Learning to Play | Expansion learning guide | ✅ |
| root-clockwork-law.pdf | Root · add_on | existing root-law-existing.pdf · add_on | The Law of Botics | Solo and bot rules expansion | ✅ |
| root-walkthrough.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Walkthrough | Walkthrough and example of play | ✅ |
| azul.pdf | Azul · core | new “Azul” · core | Rulebook | Core rulebook for Azul | ✅ |
| dune-imperium.pdf | Dune Imperium · core | new “Dune: Imperium” · core | Rulebook | Core rulebook for Dune: Imperium | ✅ |
| powergrid.pdf | Power Grid · core | new “Power Grid” · core | Rulebook | Core rulebook for Power Grid | ✅ |
| score-sheet.pdf | not a rulebook | not a rulebook (new “Azul”) | Score Sheet | Score sheet is not a rulebook | ✅ |
| player-aid.pdf | not a rulebook | not a rulebook (new “Unknown”) | Player Aid | Player aid is not a rulebook | ✅ |

