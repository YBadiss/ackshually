# Sorter bench (S14)

- Date: 2026-12-31 14:19:47 +0000
- Set: `sort-set.json` · model `claude-haiku-5-5` · api.anthropic.com
- Input per file: name, PDF title, page count, first 2 pages' text (≤1500 chars); no PDF

## Scenario: empty

**11/13 files right** (group 11, role 13, not-a-rulebook flag 11)

| File | Expected | Suggested | Title | Reason | OK |
|---|---|---|---|---|---|
| root-law.pdf | Root · core | new “Root” · core | Law of Root | Root rules reference | ✅ |
| root-learning.pdf | Root · core | new “Root” · core | Learning to Play | Root main learning guide | ✅ |
| root-riverfolk-learning.pdf | Root · add_on | new “Root” · add_on | Riverfolk Learning | Riverfolk expansion learning guide | ✅ |
| root-underworld-learning.pdf | Root · add_on | new “Root” · add_on | Underworld Learning | Underworld expansion learning guide | ✅ |
| root-marauder-learning.pdf | Root · add_on | new “Root” · add_on | Marauder Learning | Marauder expansion learning guide | ✅ |
| root-homeland-learning.pdf | Root · add_on | new “Root” · add_on | Homeland Learning | Homeland expansion learning guide | ✅ |
| root-clockwork-law.pdf | Root · add_on | new “Root” · add_on | Clockwork Law | Bot rules expansion | ✅ |
| root-walkthrough.pdf | Root · add_on | new “Root” · add_on | Walkthrough | Playthrough example booklet | ✅ |
| azul.pdf | Azul · core | new “Azul” · core | Rulebook | Azul base game rules | ✅ |
| dune-imperium.pdf | Dune Imperium · core | new “Dune Imperium” · core | Rulebook | Dune Imperium base game rules | ✅ |
| powergrid.pdf | Power Grid · core | new “Power Grid” · core | Rulebook | Power Grid base game rules | ✅ |
| score-sheet.pdf | not a rulebook | — |  |  | ❌ group, flag |
| player-aid.pdf | not a rulebook | — |  |  | ❌ group, flag |

## Scenario: existing

**12/12 files right** (group 12, role 12, not-a-rulebook flag 12)

| File | Expected | Suggested | Title | Reason | OK |
|---|---|---|---|---|---|
| root-learning.pdf | Root · core | existing root-law-existing.pdf · core | Learning to Play | base game learn-to-play guide | ✅ |
| root-riverfolk-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Riverfolk Learning to Play | Riverfolk expansion guide | ✅ |
| root-underworld-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Underworld Learning to Play | Underworld expansion guide | ✅ |
| root-marauder-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Marauder Learning to Play | Marauder expansion guide | ✅ |
| root-homeland-learning.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Homeland Learning to Play | Homeland expansion guide | ✅ |
| root-clockwork-law.pdf | Root · add_on | existing root-law-existing.pdf · add_on | The Law of Botics | bot rules add-on | ✅ |
| root-walkthrough.pdf | Root · add_on | existing root-law-existing.pdf · add_on | Walkthrough | playthrough example | ✅ |
| azul.pdf | Azul · core | new “Azul” · core | Rulebook | base game rulebook | ✅ |
| dune-imperium.pdf | Dune Imperium · core | new “Dune Imperium” · core | Rulebook | base game rulebook | ✅ |
| powergrid.pdf | Power Grid · core | new “Power Grid” · core | Rulebook | base game rulebook | ✅ |
| score-sheet.pdf | not a rulebook | not a rulebook (new “Score Sheet”) | Score Sheet | score sheet, not a rulebook | ✅ |
| player-aid.pdf | not a rulebook | not a rulebook (new “Player Aid”) | Player Aid | turn summary player aid | ✅ |

