# Ali Khan / 10,000

Portfolio of **Ali Khan**, business and data analyst in Dubai. Live at **[alikhan-1301.github.io](https://alikhan-1301.github.io)**.

> 10,000 dots. One analyst.

The main page tells one story with one canvas of 10,000 dots, one per customer in his churn model. As you scroll, the same dots rearrange into every chart:

1. **The dataset:** a 100 × 100 grid.
2. **Churn:** Germany ≈32%, Spain ≈17%, France ≈16%, with churned customers in orange.
3. **Spurious correlation:** two independent random walks that often look related; live R² in levels vs. in changes.
4. **The decoy effect:** dots flow between subscription options when the decoy is removed (Ariely, *Predictably Irrational*, 2008).
5. **Hypothesis test:** "Am I just another MBA graduate?" Admit evidence and the p-value tail shrinks.
6. **₹1.5 Cr**, **?** and **ALI:** the dots spell the seed raise, frame a question game, and sit beside the career timeline.

Then **the work, in full**: the three projects behind the story, each with its findings and a link to the full analysis:

- [bank-churn-analysis](https://github.com/AliKhan-1301/bank-churn-analysis): what drives 10,000 bank customers to leave (Python, Power BI)
- [lt-foods-equity-research](https://github.com/AliKhan-1301/lt-foods-equity-research): ratio analysis, peer comparison, beta and CAPM (Excel, Capital IQ)
- [wti-cpi-econometrics](https://github.com/AliKhan-1301/wti-cpi-econometrics): crude oil and US CPI, a spurious regression caught by cointegration testing (Stata)

And **free play**: drag through the dots, switch charts, or type a word and watch 10,000 dots spell it.

## More builds

- [`/v1`](https://alikhan-1301.github.io/v1/): **The Right Question**, analytics and marketing psychology: three behavioural experiments run on the visitor, and their own attention measured back.
- [`/db`](https://alikhan-1301.github.io/db/): **ali.db**, the CV as nine tables in a real SQL engine ([AlaSQL](https://github.com/AlaSQL/alasql), loaded with a subresource integrity hash). Plain-English questions for non-SQL visitors.
- [`/terminal`](https://alikhan-1301.github.io/terminal/): **AKHN**, the CV as a market terminal with a career chart, news wire, hypothesis test and hire order ticket.

## Tech

Static HTML, CSS and plain JavaScript, with no build step and no tracking. The dots are drawn on a 2D canvas (about 4 ms a frame for 10,000 dots) and rest when nothing moves. Every page respects `prefers-reduced-motion`, supports light and dark themes, and works from phones to wide desktops. Only ali.db loads a library, pinned by hash.

## Contact

- CV: [Ali-Khan-CV.pdf](https://alikhan-1301.github.io/Ali-Khan-CV.pdf)
- Email: khanali1942@gmail.com
- LinkedIn: [ali-khan-strategy](https://linkedin.com/in/ali-khan-strategy)
- GitHub: [AliKhan-1301](https://github.com/AliKhan-1301)
