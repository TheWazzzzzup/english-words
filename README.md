# English vocabulary trainer (Hebrew ↔ English)

A small static web app for learning English vocabulary for the Israeli Bagrut.
It runs in the browser on a phone or a computer, with no install and no account.

- **Game:** pick the right translation out of 4 options. Points, combos.
- **Cards:** flip a card (word, meaning, example sentence, pronunciation) and rate yourself.
- **Spaced repetition:** Leitner boxes 1–5. A right answer moves a word up a box and
  it comes back after 1, 3, 7 or 14 days. A wrong answer sends it back to box 1.
- Boxes 1–2 ask English → Hebrew, box 3 and up ask Hebrew → English.
- Up to 7 new words a day, 15 words per session.
- Decks unlock when 80% of the previous deck reaches box 3.

Progress is saved in the browser (localStorage) on that device only.

## Editing words
All words are in `words.js`. Each word needs `d` (deck), `en`, `he`, `pos`
(`v`, `n`, `adj`, `link`), `ex` and `exHe`. Optional: `box` (starting box) and
`syn` (words with the same `syn` are never offered as each other's wrong option).
Progress is keyed by the English word, so don't rename words that are in use.

## Run locally
Open `index.html` in a browser.
