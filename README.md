# A world built by Ali

Portfolio of **Ali Khan**, business and data analyst in Dubai: a 3D city where every district opens a real project. Live at **[alikhan-1301.github.io](https://alikhan-1301.github.io)**. The code is in [`world/`](world), and it is also served at `/world/`.

## The earlier site: 10,000 dots

> 10,000 dots. One analyst.

The site is split into short pages, so visitors go straight to what they came for:

| Page | What is on it |
|---|---|
| [Home](https://alikhan-1301.github.io/dots/) | Who he is, direct links to the newest projects, and a card for every page |
| [Projects](https://alikhan-1301.github.io/projects/) | Ten projects, each with its findings, code and live dashboards |
| [Experience](https://alikhan-1301.github.io/experience/) | Roles, education, skills, certifications and awards |
| [Story](https://alikhan-1301.github.io/story/) | The 10,000-dot story (below) |
| [Play](https://alikhan-1301.github.io/play/) | Free play with the dots, and the CV built three more ways |
| [Contact](https://alikhan-1301.github.io/contact/) | Email, LinkedIn, GitHub and the CV |

The story page uses one canvas of 10,000 dots, one per customer in his churn model. As you scroll, the same dots rearrange into every chart:

1. **The dataset:** a 100 × 100 grid.
2. **Churn:** Germany ≈32%, Spain ≈17%, France ≈16%, with churned customers in orange.
3. **Spurious correlation:** two independent random walks that often look related; live R² in levels vs. in changes.
4. **The decoy effect:** dots flow between subscription options when the decoy is removed (Ariely, *Predictably Irrational*, 2008).
5. **Hypothesis test:** "Am I just another MBA graduate?" Admit evidence and the p-value tail shrinks.
6. **₹1.5 Cr**, **?** and **ALI:** the dots spell the seed raise, frame a question game, and sit beside the career timeline.

The **Projects** page has ten projects, each with its findings and a link to the full analysis:

- [dubai-real-estate](https://github.com/AliKhan-1301/dubai-real-estate): 1.8M Dubai Land Department transactions, with a live dashboard (Python)
- [enbd-fpa](https://github.com/AliKhan-1301/enbd-fpa): Emirates NBD revenue forecast and 2026 plan vs actual (Python)
- [wakanda-command-centre](https://github.com/AliKhan-1301/wakanda-command-centre): team consulting case for the MDX Human Capital Consulting Challenge 2026, as a Board deck, workbook and interactive briefing
- [global-food-delivery-analysis](https://github.com/AliKhan-1301/global-food-delivery-analysis): where food delivery loses customers and margin, 8,000 orders, with a live dashboard (Python)
- [olist-customer-segments](https://github.com/AliKhan-1301/olist-customer-segments): RFM and k-means segmentation of 93k e-commerce customers (Python)
- [sql-retail-analytics](https://github.com/AliKhan-1301/sql-retail-analytics): 11 business queries on 1M+ retail transactions (SQL)
- [bank-churn-analysis](https://github.com/AliKhan-1301/bank-churn-analysis): what drives 10,000 bank customers to leave (Python, Power BI)
- [lt-foods-equity-research](https://github.com/AliKhan-1301/lt-foods-equity-research): ratio analysis, peer comparison, beta and CAPM (Excel, Capital IQ)
- [wti-cpi-econometrics](https://github.com/AliKhan-1301/wti-cpi-econometrics): crude oil and US CPI, a spurious regression caught by cointegration testing (Stata)
- [spambase-dashboard](https://github.com/AliKhan-1301/spambase-dashboard): what gives spam away, with a live dashboard

On the **Play** page you can drag through the dots, switch charts, or type a word and watch 10,000 dots spell it.

## More builds

- [`/v1`](https://alikhan-1301.github.io/v1/): **The Right Question**, analytics and marketing psychology: three behavioural experiments run on the visitor, and their own attention measured back.
- [`/db`](https://alikhan-1301.github.io/db/): **ali.db**, the CV as nine tables in a real SQL engine ([AlaSQL](https://github.com/AlaSQL/alasql), loaded with a subresource integrity hash). Plain-English questions for non-SQL visitors.
- [`/terminal`](https://alikhan-1301.github.io/terminal/): **AKHN**, the CV as a market terminal with a career chart, news wire, hypothesis test and hire order ticket.

## Tech

Static HTML, CSS and plain JavaScript, with no build step and no tracking. Shared styles are in `assets/site.css` and the dot engine in `assets/dots.js`. Old one-page links such as `/#work` forward to the matching page. The dots are drawn on a 2D canvas (about 4 ms a frame for 10,000 dots) and rest when nothing moves. Every page respects `prefers-reduced-motion`, supports light and dark themes, and works from phones to wide desktops. Only ali.db loads a library, pinned by hash.

## Contact

- CV: [Ali-Khan-CV.pdf](https://alikhan-1301.github.io/Ali-Khan-CV.pdf)
- Email: khanali1942@gmail.com
- LinkedIn: [ali-khan-strategy](https://linkedin.com/in/ali-khan-strategy)
- GitHub: [AliKhan-1301](https://github.com/AliKhan-1301)
