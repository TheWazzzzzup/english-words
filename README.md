# English vocabulary trainer (Hebrew ↔ English)

A small static web app for learning English vocabulary for the Israeli Bagrut.
It runs in the browser on a phone or a computer, with no install and no account.

- **Game:** pick the right translation out of 4 options.
- **Sentences:** an English sentence with one word underlined; pick its Hebrew meaning out of 4
  (understanding a word from context, as in the Bagrut texts).
- **Cards:** flip a card (word, meaning, example sentence, pronunciation) and rate yourself.
- **Spaced repetition:** Leitner boxes 1–5. A right answer moves a word up a box and
  it comes back after 1, 3, 7 or 14 days. A wrong answer sends it back to box 1.
- Boxes 1–2 ask English → Hebrew, box 3 and up ask Hebrew → English.
- Decks are open to pick freely. Each shows its difficulty (easy / medium / hard),
  how many words wait for review, and the learner's own success rate.
- No daily limit: rounds of 12 words (due words first, then new ones), as many rounds
  as she likes. When nothing is waiting, a round practises the weakest words. A mixed review collects
  due words from all decks.

Progress is saved in the browser (localStorage) on that device only.

## Editing words
All words and decks are in `words.js` (`DECKS` sets each deck's name, description and level 1-3). Each word needs `d` (deck), `en`, `he`, `pos`
(`v`, `n`, `adj`, `link`), `ex` and `exHe`. Optional: `box` (starting box) and
`syn` (words with the same `syn` are never offered as each other's wrong option).
Progress is keyed by the English word, so don't rename words that are in use.

## Run locally
Open `index.html` in a browser.
