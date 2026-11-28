# OCR on scanned rulebooks (offline)

Each rulebook is rasterised (every page becomes a picture; no text layer), then the server's pipeline runs:
detection → OCR of the flagged pages at 300 dpi → words written back as an invisible text layer. The engine then
reads the OCR'd PDF like any other. Compared with the real text PDF:

- **Pages OCR'd**: flagged by detection / all pages (detection time for the book).
- **Words**: recall / precision of the OCR'd words against the text PDF's own text layer (bag of words, ≥ 2 letters,
  case and accents folded). The text layer also holds text the scan can't show well (tiny print in illustrations),
  so recall under 100% isn't all OCR error.
- **Per page**: median render + OCR time on this Mac (one worker / one thread).
- **Quotes located**: recorded quotes (every quote in the kept runs for the game, plus the matcher regression set)
  that get a spotlight. **Same place**: located on both, with the outlines' bounding boxes overlapping (IoU > 0.5).
- **Page selection**: M1 questions whose expected page is among the 4 pages page selection picks.

| Game | PDF | OCR | Pages OCR'd | Words recall / precision | Per page | Quotes located | Same place | Page selection |
|---|---|---|---|---|---|---|---|---|
| azul | text PDF | — | — | — | — | 80/80 | — | 7/7 |
| azul | scan200 (clean scan, 200 dpi grey) | tesseract.js (eng, best_int) | 6/6 (425 ms) | 94.3% / 99.1% | 3.9 s | 80/80 | 78 | 7/7 |
| azul | scan200 (clean scan, 200 dpi grey) | tesseract (eng) | 6/6 (425 ms) | 93.6% / 99.0% | 3.0 s | 79/80 | 74 | 7/7 |
| azul | scan100n (rough: 100 dpi, ±40 grey-level noise) | tesseract.js (eng, best_int) | 6/6 (66 ms) | 91.0% / 97.3% | 2.7 s | 78/80 | 75 | 7/7 |
| azul | scan100n (rough: 100 dpi, ±40 grey-level noise) | tesseract (eng) | 6/6 (66 ms) | 90.6% / 97.3% | 2.5 s | 80/80 | 74 | 7/7 |
| powergrid | text PDF | — | — | — | — | 120/121 | — | 6/7 |
| powergrid | scan200 (clean scan, 200 dpi grey) | tesseract.js (eng, best_int) | 12/12 (463 ms) | 96.9% / 99.0% | 4.0 s | 121/121 | 119 | 7/7 |
| powergrid | scan200 (clean scan, 200 dpi grey) | tesseract (eng) | 12/12 (463 ms) | 96.9% / 98.8% | 3.1 s | 121/121 | 119 | 7/7 |
| powergrid | scan100n (rough: 100 dpi, ±40 grey-level noise) | tesseract.js (eng, best_int) | 12/12 (165 ms) | 77.9% / 89.8% | 3.9 s | 109/121 | 89 | 6/7 |
| powergrid | scan100n (rough: 100 dpi, ±40 grey-level noise) | tesseract (eng) | 12/12 (165 ms) | 76.3% / 89.5% | 3.2 s | 106/121 | 75 | 7/7 |

### azul · scan200 · tesseract.js (eng, best_int)

Per page (ms): p1 746 (0 words), p2 2088 (258 words), p3 3917 (447 words), p4 4965 (493 words), p5 5452 (446 words), p6 2962 (299 words)

Quotes located on the text PDF but not here (0):
- none

### azul · scan200 · tesseract (eng)

Per page (ms): p1 1656 (0 words), p2 3017 (252 words), p3 3618 (448 words), p4 3651 (485 words), p5 2507 (445 words), p6 2373 (301 words)

Quotes located on the text PDF but not here (1):
- p.4 "Move the rightmost tile of each complete line to the space of the same"

### azul · scan100n · tesseract.js (eng, best_int)

Per page (ms): p1 692 (4 words), p2 2092 (246 words), p3 2907 (431 words), p4 2927 (493 words), p5 2658 (432 words), p6 2257 (301 words)

Quotes located on the text PDF but not here (2):
- p.5 "Peter loses a total of 8 points as he has 4 tiles and the starting pla"
- p.5 "Peter loses a total of 8 points as he has 4 tiles and the starting pla"

### azul · scan100n · tesseract (eng)

Per page (ms): p1 1712 (4 words), p2 1944 (237 words), p3 2613 (425 words), p4 2526 (488 words), p5 2501 (434 words), p6 2147 (296 words)

Quotes located on the text PDF but not here (0):
- none

### powergrid · scan200 · tesseract.js (eng, best_int)

Per page (ms): p1 651 (0 words), p2 2880 (458 words), p3 5433 (976 words), p4 6605 (941 words), p5 7101 (1041 words), p6 4819 (880 words), p7 5505 (894 words), p8 3311 (618 words), p9 3263 (638 words), p10 1503 (229 words), p11 562 (14 words), p12 4028 (726 words)

Quotes located on the text PDF but not here (0):
- none

### powergrid · scan200 · tesseract (eng)

Per page (ms): p1 1964 (1 words), p2 2725 (472 words), p3 3591 (972 words), p4 3738 (943 words), p5 4488 (1039 words), p6 5204 (880 words), p7 3539 (897 words), p8 3130 (618 words), p9 2810 (643 words), p10 2021 (229 words), p11 1746 (9 words), p12 3116 (715 words)

Quotes located on the text PDF but not here (0):
- none

### powergrid · scan100n · tesseract.js (eng, best_int)

Per page (ms): p1 744 (0 words), p2 2442 (416 words), p3 4914 (897 words), p4 5024 (863 words), p5 4944 (983 words), p6 4124 (772 words), p7 4468 (787 words), p8 2829 (577 words), p9 3119 (571 words), p10 1352 (193 words), p11 450 (1 words), p12 3851 (587 words)

Quotes located on the text PDF but not here (11):
- p.3 "Hybrid power plants have a brown/black color and have two resource sym"
- p.6 "In Step 1 of the game, each city can only be connected by one player."
- p.7 "Every city can only be part of the network of a single player (only on"
- p.8 "The player who can power the most cities wins the game!"
- p.5 "The player pays their highest bid to the bank and takes the power plan"
- p.8 "The player who can power 
the most cities wins the game!"
- p.8 "In the following Phase 5 (Bureaucracy) players do not earn money for p"
- p.12 "Earning cash
Each player earns cash from the bank based on the number"
- p.12 "Each player earns cash from the bank based on the number of cities the"
- p.4 "If two or more players are tied for the most cities, the first player "
- p.6 "A player may never connect to the same city twice."

### powergrid · scan100n · tesseract (eng)

Per page (ms): p1 1930 (0 words), p2 2415 (379 words), p3 3314 (877 words), p4 3200 (837 words), p5 3294 (943 words), p6 3221 (745 words), p7 3217 (782 words), p8 2500 (566 words), p9 2632 (563 words), p10 1968 (186 words), p11 1593 (2 words), p12 3206 (562 words)

Quotes located on the text PDF but not here (14):
- p.6 "In Step 1 of the game, each city can only be connected by one player."
- p.7 "Every city can only be part of the network of a single player (only on"
- p.8 "The player who can power the most cities wins the game!"
- p.8 "The player who can power 
the most cities wins the game!"
- p.8 "In the following Phase 5 (Bureaucracy) players do not earn money for p"
- p.10 "The Trust cannot win – it only 
offers many possibilities to place ob"
- p.5 "The player pays this amount 
to the bank for each token."
- p.12 "Earning cash
Each player earns cash from the bank based on the number"
- p.3 "Place the money separated by value next to the game board."
- p.12 "Each player earns cash from the bank based on the number of cities the"
- p.5 "The player pays this amount to the bank for each token."
- p.5 "pays the total of connecting costs and cheapest building cost availabl"
- p.7 "The building cost for the second house is 15 Elektro."
- p.10 "During Step 1 of the game, players cannot connect to the six cities, w"
