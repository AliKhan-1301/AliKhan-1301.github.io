import {createWorld, BUILT} from './scene.js';
import {G,S,INCOME,FORECAST,MODELS,CLUSTERS,POWER,TYRES,PIT,LAPS,DISTRICTS,LAYERS,STACKS} from './data.js';
import {createSound} from './sound.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, phone = () => innerWidth <= 760;

import {EVIDENCE,sketch,tidy,prompt} from './problems.js';

// ---------- dossier: works with or without the city
const PROJECTS = [
  ['Emirates NBD: revenue forecast','Four models tested on 23 quarters. Holt-Winters missed by 2.9%, against 11.1% for the baseline.','enbd-fpa',1],
  ['Dubai property: activity fell, prices held','1.8M land department records. Sales down 22.6% in a year, median apartment price per m² up 1.6%.','dubai-real-estate',1],
  ['LaunchOS: an AI layer that follows up on meetings','Piloted for 3 to 4 months at a 30-person hardware healthtech startup. It caught late parts and set up the meeting to fix them.',null],
  ['Electricity prices outside Europe','Open monthly dataset for five markets, with rules that stop a run when the data looks wrong.','wholesale-prices'],
  ['Hungary 2025: how a one-stop beat a two-stop','A lap model fitted to the McLarens picks the right winner, within 2 seconds of the real gap.','F1-Race-Analysis',1],
  ['Who comes back to an online marketplace?','93,349 customers. Only 2.2% bought again, and late orders average 2.27 stars.','olist-customer-segments',1],
  ['Board briefing: getting a group ready for an IPO','Finalist, top 4 of 25 teams. A script checks all 36 deck figures against the workbook.','wakanda-command-centre',1],
  ['Food delivery: where customers and margin go','8,000 orders. Each extra minute raises the odds of losing a customer by about 9%.','global-food-delivery-analysis','dashboards/'],
  ['Does oil drive US inflation?','The regression looks strong. The cointegration test says it is probably a coincidence.','wti-cpi-econometrics'],
  ['Retail sales in SQL','1.07M invoice lines, 11 queries. The top 20% of customers bring 77% of revenue.','sql-retail-analytics'],
  ['What drives bank customers to leave?','10,000 customers. Germany loses 32.4%, about twice France and Spain.','bank-churn-analysis'],
  ['Smart-home occupancy forecast','Sensor data in DuckDB, forecasts 15 to 60 minutes ahead, and history you can question in plain English.','Smart-home-occupancy-forecast']];
// which projects each kind of role cares about, by position in PROJECTS, strongest first
const ROLES = [['Everything',PROJECTS.map((_,i) => i)],['Business analysis',[2,1,5,6,7,9]],['Data and BI',[0,3,5,9,10,11,8]],['Strategy and operations',[2,6,1,0,7]]];
const SEEN = {finance:[0],property:[1],factory:[2],grid:[3],track:[4],market:[5,7],university:[6],observatory:[8]}, seen = new Set();
const showWork = list => $('#projects').innerHTML = list.map(i => PROJECTS[i]).map(([t,d,r,live]) => `<li><b>${t}</b><span>${d}</span><div>${r?`${live?`<a href="${S+r}/${live===1?'':live}">Live version</a>`:''}<a href="${G+r}">Code and write-up</a>`:'<span>MBA capstone, 2026</span>'}</div></li>`).join('');
function showRoles() { const mine = [...new Set([...seen].flatMap(id => SEEN[id] || []))], all = mine.length ? [...ROLES,['What you looked at',mine]] : ROLES;
  $('#roles').innerHTML = all.map(([n],i) => `<button aria-pressed="${!i}">${n}</button>`).join('') + (window.top === window ? '<button id="printCv">Print this page</button>' : ''); // framed pages can't print
  const b = $$('#roles button:not(#printCv)'); b.forEach((x,i) => x.onclick = () => { b.forEach(y => y.setAttribute('aria-pressed', y === x)); showWork(all[i][1]); }); if ($('#printCv')) $('#printCv').onclick = () => print(); showWork(all[0][1]); }
showRoles();
document.addEventListener('click', e => { const b = e.target.closest('.copy'); if (!b) return; const t = b.dataset.copy;
  navigator.clipboard?.writeText(t).then(() => { const label = b.textContent; if (label.endsWith('copied')) return; b.textContent = label === t ? 'Email copied' : 'Notes copied'; setTimeout(() => b.textContent = label, 1600); }).catch(() => {}); });

// ---------- the city
if (location.hash === '#dossier') $('#dossier').classList.add('open');
await new Promise(r => { requestAnimationFrame(() => setTimeout(r)); setTimeout(r, 120); }); // let the page paint before the heavy work
let world; try { const c = document.createElement('canvas'); if (!c.getContext('webgl2')) throw 0; root.classList.add('city','ready'); world = createWorld($('#stage'), {still, small: phone()}); }
catch (err) { root.classList.remove('city','ready'); console.warn('City unavailable, showing the dossier.', err); }
if (world) start();

function start() {
  const panel = $('#panel'), caption = $('#caption'), pins = $('#pins'); let tour = null, timer = 0, current = null; const sound = createSound(); let trainIn = false;

  // clock starts at the time in Dubai
  const dubai = new Date(Date.now() + 4*36e5), hour = $('#hour');
  const setHour = h => { const n = world.setHour(h); sound.night = n; root.classList.toggle('night', n > .55); const m = Math.round(h*60) % 1440; $('#clockText').value = String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); };
  hour.value = Math.round((dubai.getUTCHours() + dubai.getUTCMinutes()/60)*4)/4 % 24; setHour(+hour.value); let own = false; hour.oninput = () => { own = true; setHour(+hour.value); };
  setInterval(() => { if (own) return; const d = new Date(Date.now() + 4*36e5); setHour(hour.value = d.getUTCHours() + d.getUTCMinutes()/60); }, 60000); // keep Dubai time until someone moves it

  // ---------- small pieces the panels share
  const links = (...a) => `<p class="links">${a.map(([t,u]) => `<a href="${u}">${t}</a>`).join('')}</p>`;
  const slider = (id,label,min,max,val,step=1) => `<label class="ctl"><span>${label}</span><output id="${id}O"></output><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
  const bind = (id,fmt,fn) => { const i = $('#'+id), o = $('#'+id+'O'), f = () => { o.value = fmt(+i.value); fn(+i.value); }; i.oninput = f; f(); };
  const seg = (sel,fn) => { const b = $$(sel+' button'); b.forEach((x,i) => x.onclick = () => { b.forEach(y => y.setAttribute('aria-pressed', y === x)); fn(i); }); };
  const bars = rows => `<ul class="bars">${rows.map(([n,v,w,c]) => `<li><span>${n}</span><b>${v}</b><i style="--w:${w};--c:${c||'var(--blue)'}"></i></li>`).join('')}</ul>`;

  const ASK = [['How often does it happen?',['Every day','Every week','Rarely']],['Where does the information live?',['In a system','In files','In people’s heads']],['How bad is a mistake?',['Small','Serious']]];

  const PANELS = {
    plaza: { html: () => `<h2>I like figuring out how things work</h2>
      <p>I'm Ali, a business and data analyst in Dubai. I started in computer science, spent nearly three years in a HealthTech startup, worked in my family's construction business, and I'm now finishing an MBA in AI and Business Analytics.</p>
      <p>This city is my work, to be walked around. The towers are real quarters of bank income. The blocks are real years of Dubai property sales. The pylons are real power prices.</p>
      <p>I build with AI tools openly, and I check every number against its source.</p>
      <div class="seg"><button id="seeInside">See what's under the city</button></div>
      <p class="links"><button class="copy" data-copy="khanali1942@gmail.com">khanali1942@gmail.com</button><a href="https://linkedin.com/in/ali-khan-strategy">LinkedIn</a><a href="https://alikhan-1301.github.io/Ali-Khan-CV.pdf">CV (PDF)</a></p>`, init: () => $('#seeInside').onclick = () => openApart() },

    finance: { html: () => `<h2>What will Emirates NBD earn next year?</h2>
      <p>Each tower is one quarter of the bank's total income, read from 23 published results. The five glass towers are my forecast.</p>
      <div id="incomeChart"></div>
      ${slider('scen','Forecast range',-100,100,0)}
      <div class="two"><div><b class="big" id="fy27"></b><span>AED bn of income in 2027, in this scenario</span></div><div><b class="big">49.3</b><span>AED bn in 2025, up from 23.8 in 2021</span></div></div>
      <h3>Which model earned the job</h3><p>Each one had to forecast the last eight quarters using only earlier data. Average miss:</p>
      ${bars(MODELS.map(([n,v]) => [n, v+'%', v/11.1*100, v<3?'var(--red)':'var(--blue)']))}
      <h3>Where it could be wrong</h3><p>RBL Bank joined the group's results in Q3 2026. The models learned mostly from quarters before that, so they probably understate what comes next.</p>
      ${links(['Open the live dashboard',S+'enbd-fpa/'],['Code and method',G+'enbd-fpa'])}`,
      init: () => bind('scen', v => v < -60 ? 'low' : v > 60 ? 'high' : Math.abs(v) < 15 ? 'base' : v < 0 ? 'below base' : 'above base', v => { const k = v/100; world.setForecast(k);
        const f = FORECAST.map(r => k < 0 ? r[2]+(r[1]-r[2])*-k : r[2]+(r[3]-r[2])*k); $('#fy27').textContent = f.slice(1).reduce((a,b) => a+b).toFixed(1);
        const W = 378, H = 120, x = i => i*W/27, y = q => H-q/17*H, P = (a,o=0) => a.map((q,i) => `${x(i+o).toFixed(1)},${y(q).toFixed(1)}`).join(' ');
        $('#incomeChart').innerHTML = `<svg viewBox="0 -8 ${W} ${H+30}" role="img" aria-label="Quarterly income rose from 6.2 to 14.3 billion dirhams between 2021 and 2026, with a forecast to the end of 2027"><polygon points="${P(FORECAST.map(r=>r[3]),23)} ${FORECAST.map((r,i)=>`${x(27-i)},${y(FORECAST[4-i][1])}`).join(' ')}" fill="#d4a45f55"/><polyline points="${P(INCOME)}" fill="none" stroke="#242622" stroke-width="2"/><polyline points="${x(22)},${y(14.3)} ${P(f,23)}" fill="none" stroke="#b8791f" stroke-width="2" stroke-dasharray="5 4"/><line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="#242622"/><text x="0" y="${H+17}">2021</text><text x="${x(12)}" y="${H+17}">2024</text><text x="${W}" y="${H+17}" text-anchor="end">2027</text><text x="${x(22)}" y="${y(14.3)-12}" text-anchor="end">14.3bn</text></svg>`; }),
      leave: () => world.setForecast(0) },

    property: { html: () => `<h2>From empty plot to handover</h2>
      <p>From 2023 to 2025 I worked in my family's construction business in India, coordinating contractors and suppliers and keeping the books. You learn quickly that one late delivery moves everything behind it.</p>
      <div class="sim"><p class="tag">Illustration</p>${slider('phase','Drag through a project',0,100,BUILT*100)}<p id="stageText"></p></div>
      <h3>Then I studied the market itself</h3>
      <p>The skyline behind the cranes is Dubai's: one block per year of property sales since 2015. Ivory homes were ready. Glass ones were sold off-plan, before they were built.</p>
      <div class="two"><div><b class="big">−22.6%</b><span>sales in the 12 months to November 2026</span></div><div><b class="big">+1.6%</b><span>median apartment price per m² over the same year</span></div></div>
      <p>So activity cooled and prices held. 68% of those sales were off-plan.</p>
      <small>1,825,513 Dubai Land Department records, cleaned to 1,014,201 market sales. The 2026 block stops at 26 November.</small>
      ${links(['Open the live dashboard',S+'dubai-real-estate/'],['Code and cleaning log',G+'dubai-real-estate'])}`,
      init: () => { const T = [[0,'Tender: an empty plot, and a price to get right.'],[3,'Set-up: fence, site office and the first materials.'],[6,'Foundations and frame: the cranes go up, and suppliers have to arrive in order.'],[50,'Walls and windows: inspections start to set the pace.'],[84,'Roof on: the last heavy lifts.'],[90,'Cranes down: small fixes and final bills.'],[96,'Handover: fence gone, garden in, lights on.']]; bind('phase', v => v+'%', v => { world.setFloors(v/100); $('#stageText').textContent = T.filter(t => v >= t[0]).pop()[1]; }); }, leave: () => world.setFloors(BUILT) },

    grid: { html: () => `<h2>What does power cost outside Europe?</h2>
      <p>Ember publishes Europe's wholesale electricity prices. I built the same monthly series for markets it leaves out. Each pylon is a market, and its height is that year's average price.</p>
      ${slider('year','Year',0,7,7)}<div id="powerBars"></div>
      <small>Simple average of monthly prices, EUR per MWh. India starts in 2023 and its 2026 figure covers January to March. California's 2023 covers October to December.</small>
      <h3>Break the data and see what happens</h3>
      <div class="sim"><p class="tag">My real rule, on an example month of 744 hours</p>${slider('gap','Hours missing',0,14,0)}<p id="gapText"></p></div>
      <p>The checks have caught negative demand from rooftop solar in South Australia and a mislabelled table in a regulator's report.</p>
      ${links(['Dataset and method',G+'wholesale-prices'])}`,
      init: () => { bind('year', v => 2019+v, y => { world.setPower(y); $('#powerBars').innerHTML = bars(Object.entries(POWER).map(([n,v]) => [n, v[y] == null ? 'no data yet' : '€'+v[y].toFixed(0), (v[y]||0)/1.65, 'var(--blue)'])); });
        bind('gap', v => v, v => { const p = v/744*100; $('#gapText').innerHTML = !v ? 'Complete month. It publishes.' : p > 1 ? `<b>Run stopped.</b> ${p.toFixed(1)}% of the month is missing, and the limit is 1%. Nothing is published until someone looks.` : `Filled from the neighbouring hours and written to a public validation file, so anyone can see it. ${p.toFixed(1)}% of the month.`; }); }, leave: () => world.setPower(7) },

    factory: { html: () => `<h2>The part is late. Who finds out first?</h2>
      <p>LaunchOS, my MBA capstone, is an AI agent for Teams meetings. The roof lifts off, so you can watch it work.</p>
      <div class="sim story"><p class="tag">Acted out: the tasks and timings are made up</p><p class="stepNo" id="sNo"></p><div id="sText" aria-live="polite"></div><div class="seg"><button id="sPrev">Back</button><button id="sNext">Next</button></div><button id="sWhat" class="what"></button></div>
      <h3>What happened in the real pilot</h3>
      <ul class="pt"><li>It joined Teams meetings, turned decisions into tasks with owners, and flagged what was blocked.</li><li>It ran for 3 to 4 months at a 30-person hardware healthtech startup.</li><li>Its access widened one step at a time: first a meeting recorder, later tracking tasks across teams.</li><li>It spotted that manufacturing parts were running late, then scheduled one joint meeting for development, engineering and production.</li></ul>
      <p>The agent didn't make the decision. It got the right people into a room sooner.</p><small>The company isn't named here.</small>`,
      init: () => { const wide = [[-1,11,13],[-1.3,1.7,-2.4]], close = [[-1.5,8.5,8],[-1.5,1.5,-2.6]];
        const STEPS = [['It listens','Three teams meet. The agent, the brass ball above the table, joins the call and notes what was decided.',close],['It gives every decision an owner','Each decision becomes a task card in the room of the team that owns it.',wide],['A part runs late','Crates thin out on the line outside, the light turns red, and production is stuck.',[[4,10,17],[-.6,1.4,-.2]]],['It joins the dots','The same delay touches development and engineering. The agent draws the link before they have heard about it.',wide],['It books one meeting','Not three separate chats. Two people from each team come to the same table.',[[-1.3,10.5,11.5],[-1.3,1.9,-2.5]]],['People decide','They agree a new plan, and the line picks up again.',[[3,12,19],[-1,1.4,-.4]]]];
        let i = 0; const go = (n, alone) => { i = n; world.S.story = alone ? 6 : n; const [h,t,v] = alone ? ['Without the agent','Production knows. The other two teams find out days later, when the line has already stopped.',[[4,10,17],[-.6,1.4,-.2]]] : STEPS[n]; $('#sNo').textContent = alone ? 'The same delay' : `Step ${n+1} of ${STEPS.length}`; $('#sText').innerHTML = `<b>${h}</b><p>${t}</p>`; $('#sPrev').disabled = !n && !alone; $('#sNext').textContent = alone ? 'Back to the story' : n < STEPS.length-1 ? 'Next' : 'Watch again'; $('#sWhat').hidden = alone || n < 2; $('#sWhat').textContent = 'What if nobody had noticed?'; world.look('factory',...v); };
        let alone = false; const set = (n, a = false) => { alone = a; go(n,a); }; $('#sNext').onclick = () => alone ? set(i) : set((i+1)%STEPS.length); $('#sPrev').onclick = () => alone ? set(i) : set(i-1); $('#sWhat').onclick = () => set(i,true); set(0); },
      leave: () => { world.S.story = null; world.S.flow = 1; } },

    market: { html: () => `<h2>Only 2.2% of customers came back</h2>
      <p>93,349 people bought from Olist, a Brazilian marketplace. There are 200 of them in this square, in the right proportions.</p>
      <div class="seg" id="segs"><button aria-pressed="false">Everyone</button><button aria-pressed="true">Sort them into groups</button></div>
      ${bars(CLUSTERS.map(([n,p,r,c]) => [n+(r?`, ${r} stars`:''), p.toFixed(1)+'%', p*2.2, c]))}
      <h3>What I'd tell the owner</h3><ul class="pt"><li>Late orders average 2.27 stars. On-time orders average 4.29.</li><li>But a late first order doesn't clearly stop a second one (p = 0.064). Faster delivery pays off in reputation, not repeat sales.</li><li>Big spenders are 31% of customers and 57% of revenue.</li></ul>
      ${links(['Open the live dashboard',S+'olist-customer-segments/'],['Code',G+'olist-customer-segments'],['Food delivery study',G+'global-food-delivery-analysis'])}`,
      init: () => { world.S.segment = 1; seg('#segs', i => world.S.segment = i); }, leave: () => world.S.segment = 0 },

    startup: { html: () => `<h2>Where I learned to sell and to listen</h2>
      <p>Radoratory Technologies, a HealthTech AI startup in Hyderabad. I joined as a full-time intern in October 2020 and left as a Business Development Associate in May 2023. The roof is off, so look around.</p>
      <ul class="pt"><li><b>The laptop.</b> Three-year projections and the pitch deck for a ₹1.5 crore seed raise, which I presented to investors.</li><li><b>The whiteboard.</b> Interviews with C-suite buyers across three Indian states, turned into roadmap priorities.</li><li><b>The red booth.</b> Two conferences and 150+ qualified leads.</li><li><b>The desks.</b> Weekly pipeline KPIs, and new reporting templates once I found gaps in the CRM.</li><li><b>The coffee.</b> 10 to 15 product demos a month.</li></ul>
      <p>We also compared 10+ competitors. The product and sales teams adopted three of the openings I found.</p>
      <div class="seg"><button id="printer">Print my CV</button></div>`,
      init: () => $('#printer').onclick = e => { e.target.disabled = true; world.look('startup',[-3.6,3.4,8.6],[-4.7,1.3,3.6]); world.print(); sound.printer(); clearTimeout(timer); timer = setTimeout(() => current === PANELS.startup && open('dossier'), still ? 0 : 2600); }, leave: () => clearTimeout(timer) },

    observatory: { html: () => `<h2>Does oil drive US inflation?</h2>
      <p>I had 135 months of crude oil prices and US consumer prices. Look first, then test.</p>
      <div class="seg" id="obs"><button aria-pressed="true">Look</button><button aria-pressed="false">Test</button></div><div id="obsOut"></div>
      ${links(['Full study',G+'wti-cpi-econometrics'])}`,
      init: () => { const f = i => $('#obsOut').innerHTML = i ? `<b class="big">Probably not</b><p>Both series drift over time, and drifting series often look related by accident. If the link were real, the gap between them would settle down. I tested that:</p>${bars([['Score needed to call it real','−3.382',100,'var(--blue)'],['Score I got','−2.120',62.7,'var(--red)']])}<p style="margin-top:14px">It falls short. An inflation forecast built on oil price levels would look good on past data and fail on new data.</p><small>Engle-Granger test, 5% critical value. The sample includes COVID-19 and the war in Ukraine, which can weaken this test.</small>`
          : `<div class="two"><div><b class="big">0.65</b><span>correlation between the two</span></div><div><b class="big">0.42</b><span>R², with a p-value of 0.000</span></div></div><p>That looks convincing, and plenty of reports would stop here.</p>`; seg('#obs', f); f(0); } },

    studio: { html: () => `<h2>What are you trying to fix?</h2>
      <p>Describe a work problem in a sentence or two. The desk draws a first approach.</p>
      <form class="ask" id="ask"><label for="pText">Your problem</label><textarea id="pText" maxlength="600" required placeholder="Our sales team spends too long updating the CRM after customer meetings."></textarea>
      <small id="pNote">Leave out names and anything confidential.</small>
      ${ASK.map(([q,o],i) => `<fieldset><legend>${q}</legend><div class="seg" id="ask${i}">${o.map((t,j) => `<button type="button" aria-pressed="${!j}">${t}</button>`).join('')}</div></fieldset>`).join('')}
      <button class="go" id="pGo">Draw an approach</button></form><div id="answer" role="status"></div>`,
      init: () => { const pick = [0,0,0], esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); let claude = null; const off = new AbortController(); PANELS.studio.stop = () => off.abort();
        world.look('studio',[0,5.6,7.2],[0,2.4,-.4]); ASK.forEach((_,i) => seg('#ask'+i, j => pick[i] = j));
        window.claude?.use?.('sample').then(s => { claude = s; if (s && $('#pNote')) $('#pNote').textContent = 'Claude, an AI, reads this and drafts the answer. Leave out names and anything confidential.'; }).catch(() => {});
        $('#ask').onsubmit = async e => { e.preventDefault(); const text = $('#pText').value.trim(), go = $('#pGo'); if (!text || go.disabled) return; let r, ai = false;
          if (claude) { go.disabled = true; go.textContent = 'Drawing'; try { r = tidy(await claude.json(prompt(text, ASK.map(([,o],i) => o[pick[i]])), {signal:off.signal})); ai = true; } catch (err) { console.warn('Using the fixed rules instead.', err?.code || err?.message); } }
          if (off.signal.aborted || !$('#answer')) return; go.disabled = false; go.textContent = 'Draw it again';
          r ??= sketch(text, {often:pick[0], where:pick[1], cost:pick[2]}); world.sketch(r.steps); sound.pencil();
          const ul = a => `<ul class="pt">${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, notes = ['Problem: '+text,'','First reading: '+r.is,'','Steps:',...r.steps.map(([t,w],i) => `${i+1}. ${t} (${w})`),'','To discuss:',...r.ask.map(x => '- '+x)].join('\n');
          $('#answer').innerHTML = `<p class="tag">${ai ? 'Drafted by Claude, an AI. Ali hasn’t seen it.' : 'Drafted from fixed rules, not AI. Ali hasn’t seen it.'}</p><p><b>${esc(r.is)}</b></p><ol>${r.steps.map(([t,w]) => `<li>${esc(t)}<span>${w}</span></li>`).join('')}</ol>
            <h3>What to automate</h3>${ul(r.auto.length ? r.auto : ['Nothing yet. Start by hand.'])}<h3>What could go wrong</h3>${ul(r.risk)}<h3>For our first call</h3>${ul(r.ask)}
            ${r.ev.length ? `<h3>Where I’ve done something close</h3>${r.ev.map(k => `<button class="ev" data-go="${EVIDENCE[k][1]}">${EVIDENCE[k][0]}</button>`).join('')}` : ''}
            <p class="links"><button class="copy" data-copy="${esc(notes)}">Copy these notes</button><button class="copy" data-copy="khanali1942@gmail.com">khanali1942@gmail.com</button></p><small>That’s where the thinking starts. Send me the notes and we’ll go through it properly.</small>`;
          $$('#answer .ev').forEach(b => b.onclick = () => { stopTour(); visit(b.dataset.go); }); panel.scrollTo({top:$('#answer').offsetTop-20, behavior:still ? 'auto' : 'smooth'}); }; },
      leave: () => { PANELS.studio.stop?.(); world.sketch(null); } },

    university: { html: () => `<h2>Computer science first, business second</h2>
      <ul class="pt"><li><b>MBA, AI and Business Analytics.</b> Middlesex University Dubai, 2026 to March 2027 (expected).</li><li><b>B.Tech, Computer Science and Engineering (Data Science).</b> NIIT University, 2018 to 2022.</li></ul>
      <h3>Competitions</h3><ul class="pt"><li><b>Consulting challenge finalist, 2026.</b> Top 4 of 25 teams, advising a fictional board on an IPO. I wrote a script that checked all 36 figures in our deck against the workbook.</li><li><b>Hult Prize regional finalist, Kuala Lumpur, 2020-21.</b> I led the team, with a plan aiming to cut post-harvest crop loss by 30%.</li><li><b>B-Plan Competition winner,</b> IBS Hyderabad, 2020.</li></ul>
      <p>Certified in Dataiku: Core Designer, Advanced Designer and ML Practitioner.</p>${links(['Open the board briefing',S+'wakanda-command-centre/'],['Code',G+'wakanda-command-centre'])}` },

    track: { html: () => `<h2>One stop or two?</h2>
      <p>At Hungary in 2025, Lando Norris stopped once and beat his team-mate Oscar Piastri, who stopped twice, by 0.698 seconds. I fitted a lap model to both cars. Now you call it.</p>
      <div class="sim"><p class="tag">My fitted model, 70 laps, medium then hard tyres</p><div class="seg" id="stops"><button aria-pressed="false">One stop</button><button aria-pressed="true">Two stops</button></div>${slider('p1','First stop, lap',8,60,18)}<div id="p2w">${slider('p2','Second stop, lap',16,62,45)}</div>${slider('wear','Tyre wear',100,300,100,10)}<b class="big" id="raceGap" style="margin-top:12px"></b><p id="raceText"></p></div>
      <h3>What the race came down to</h3><p>Piastri's second stop cost him about 18 seconds, and he won back all but 0.7 of them. His plan was right for a hotter day. Cooler tarmac meant less tyre wear, and that made one stop enough.</p>
      ${links(['Play the full version',S+'F1-Race-Analysis/'],['Notebooks',G+'F1-Race-Analysis'])}`,
      init: () => { let two = true; const time = (st,m) => st.reduce((s,[c,n]) => s + TYRES[c][0]*n + TYRES[c][1]*m*n*(n+1)/2, 0) + PIT*(st.length-1);
        const best = m => { let b = [1e9]; for (let a=10;a<=60;a++) { const t = time([['M',a],['H',LAPS-a]],m); if (t<b[0]) b=[t,1,a]; for (let c=a+10;c<=60;c++) for (const k of ['MHH','HMH','MMH']) { const u = time([[k[0],a],[k[1],c-a],[k[2],LAPS-c]],m); if (u<b[0]) b=[u,2,a,c]; } } return b; };
        const calc = () => { const i = id => +$('#'+id).value, m = i('wear')/100, a = i('p1'); if (two && i('p2') < a+8) { $('#p2').value = Math.min(62,a+8); $('#p2O').value = $('#p2').value; } const c = i('p2');
          const t = time(two ? [['M',a],['H',c-a],['H',LAPS-c]] : [['M',a],['H',LAPS-a]], m), b = best(m), g = Math.max(0,t-b[0]); $('#raceGap').textContent = g < .05 ? 'Fastest' : '+'+g.toFixed(1)+'s';
          $('#raceText').textContent = (g < .05 ? 'That is the best plan the model can find' : 'behind the best plan') + (b[1] === 1 ? `: one stop on lap ${b[2]}.` : `: two stops, on laps ${b[2]} and ${b[3]}.`); };
        const f = v => v; ['p1','p2'].forEach(id => { const el = $('#'+id), o = $('#'+id+'O'); el.oninput = () => { o.value = el.value; calc(); }; o.value = el.value; }); bind('wear', v => v === 100 ? 'as raced' : (v/100).toFixed(1)+'x', () => calc());
        seg('#stops', i => { two = !!i; $('#p2w').hidden = !two; calc(); }); } }
  };

  // ---------- economy: a small, transparent model
  const E = { power:0, rates:0, delay:0, fee:17, churn:0, auto:0, cost:0 };
  // name, label, min, max, step, format, the district it changes, and what to look at
  const LEVERS = [['power','Electricity price',0,100,1,v=>'+'+v+'%','grid',()=>E.power?`Pylons grow with the price: ${E.power}% taller.`:'Pylon height is the price of power.'],['rates','Interest rates',0,5,.25,v=>'+'+v+' pts','property',r=>site(r)],['delay','Late components',0,30,1,v=>v+' days','factory',r=>r.flow<.2?'The line has stopped. No smoke, red light.':r.flow<.97?`Crates arrive at ${Math.round(r.flow*100)}% of the normal rate.`:'Crates are moving at full speed.'],['fee','Delivery app commission',5,40,1,v=>v+' pts','market',()=>`Gold is what the restaurant keeps (${45-E.fee}%). Red is what the app takes (${E.fee}%).`],['churn','Customers leaving',0,60,1,v=>v+'%','market',()=>E.churn?`${E.churn}% of the shoppers have left the square.`:'The square is full.'],['auto','Workflow automation',0,100,1,v=>v+'%','startup',r=>`The paper pile is work waiting for someone: ${r.wait.toFixed(0)} days, one bundle a day.`],['cost','Construction costs',0,50,1,v=>'+'+v+'%','property',r=>site(r)]];
  const site = r => r.build < .2 ? 'The cranes have stopped, and the tower is stuck at the foundations.' : r.build < .97 ? `The cranes work at ${Math.round(r.build*100)}% speed, so the tower is behind schedule.` : 'The cranes are working and the tower is on schedule.';
  const solve = () => { const flow = Math.max(.05,(1-E.delay/36)*(1-E.power/500)*(1+E.auto/1000)), build = Math.max(.05,1-E.cost/70-E.rates/12);
    const wait = 10*(1-E.auto*.006); return { flow, build, wait, retail:1-E.churn/100, rows:[['Factory output',flow*100,100,''],['Factory running cost',100*(1+E.power*.0025+E.rates*.01),100,'',1],['Restaurant margin on app orders',45-E.fee,28,'%'],['Retail revenue',100-E.churn,100,''],['Admin waiting time',wait,10,' days',1],['Homes the city can afford to build',build*100,100,'']] }; };
  const econ = { html: () => `<h2>Change one thing. Watch what follows.</h2><p>Each slider takes you to the part of the city it changes.</p><p class="now" id="eNow" role="status">Try late components first.</p>
      ${LEVERS.map(([k,n,a,b,s]) => slider('e-'+k,n,a,b,E[k],s)).join('')}<div class="seg"><button id="eReset">Reset</button><button id="eAll">See the whole city</button><button id="ePause" aria-pressed="false">Pause the city</button></div><h3>What it does</h3><ul class="out" id="eOut"></ul>
      <details><summary>How it works</summary><ul class="pt"><li>This is an illustration. I chose the rules to be readable, not to forecast anything.</li><li>Output falls about 3% for each day parts are late, and 2% for every 10% on power prices.</li><li>Running cost rises 2.5% for every 10% on power, and 1% for each point on interest rates.</li><li>Building falls 1.4% for each 1% on costs, and 8% for each point on rates.</li><li>Automation cuts waiting time by up to 60%.</li><li>One part is measured: in my food delivery study, restaurants kept 45% of a dine-in basket and 28% through the app. That 17-point gap is the starting commission.</li></ul></details>`,
    init: () => { let live = false, seen = null, last = null; const paint = () => { const r = solve(); Object.assign(world.S,{flow:r.flow<.2?0:r.flow,crane:r.build<.2?0:r.build,crowd:r.retail,economy:{kept:45-E.fee,fee:E.fee,wait:r.wait,show:last}}); world.setPower(7,1+E.power/100); world.setFloors(r.build<.2?.15:BUILT*r.build); const o = $('#eOut'); if (o) o.innerHTML = r.rows.map(([n,v,b,u,up]) => `<li><span>${n}</span><b class="${(up?v>b*1.02:v<b*.98)?'bad':''}">${v.toFixed(0)}${u}</b></li>`).join(''); };
      LEVERS.forEach(([k,,,,,f,id,say]) => bind('e-'+k,f,v => { E[k] = v; if (live) last = k; paint(); if (!live) return; if (seen !== id) { seen = id; world.visit(id, id === 'property' ? -9 : 0); } $('#eNow').textContent = say(solve()); })); live = true; $('#eAll').onclick = () => { seen = null; world.home(1.3); }; $('#eReset').onclick = () => { Object.assign(E,{power:0,rates:0,delay:0,fee:17,churn:0,auto:0,cost:0}); world.home(1.3); show(econ); };
      $('#ePause').onclick = e => { world.S.paused = !world.S.paused; e.target.setAttribute('aria-pressed',world.S.paused); }; },
    leave: () => { Object.assign(world.S,{paused:false,flow:1,crane:1,crowd:1,economy:null}); world.setPower(7); world.setFloors(BUILT); } };

  // ---------- the city taken apart, and how it was built
  const inside = { html: () => `<h2>What sits under a decision</h2><p>The city is the part people see. Lift it, and each project goes down four more floors to the files it started from.</p>
      <div class="seg" id="stackSeg">${Object.values(STACKS).map(([n],i) => `<button aria-pressed="${!i}">${n}</button>`).join('')}</div><ol id="layers"></ol>
      <h3>And the city itself</h3><p>It's written in code with Three.js. There are no 3D model files.</p><div class="seg"><button id="blueBtn" aria-pressed="false">Show the wireframe</button></div><p id="stats" hidden></p>`,
    init: () => { const pick = i => { const id = Object.keys(STACKS)[i]; world.takeApart(id); $('#layers').innerHTML = STACKS[id][1].map((t,j) => `<li><span>${LAYERS[j]}</span>${t}</li>`).reverse().join(''); }; root.classList.add('apart'); seg('#stackSeg', pick); pick(0);
      $('#blueBtn').onclick = e => { const v = !world.S.blue; wire(v); e.currentTarget.setAttribute('aria-pressed', v); $('#stats').hidden = !v; }; },
    leave: () => { wire(false); world.takeApart(null); root.classList.remove('apart'); } };
  const wire = v => { world.blueprint(v); root.classList.toggle('blue', v); };
  function openApart() { stopTour(); away(true); show(inside); hash(''); $('#apartBtn').setAttribute('aria-expanded', true); }

  // ---------- moving around
  function offset() { const open = !panel.hidden; world.offset(open && !phone() ? 215 : 0, phone() ? innerHeight*(open ? .27 : root.classList.contains('away') ? 0 : .17) : 0); }
  function show(p, foot='') { current?.leave?.(); current = p; panel.innerHTML = `<button class="x" aria-label="Close">×</button>${p.html()}${foot}`; panel.hidden = false; panel.scrollTop = 0; panel.style.animation = 'none'; panel.offsetWidth; panel.style.animation = ''; p.init?.(); panel.querySelector('.x').onclick = close; $('#econBtn').setAttribute('aria-expanded', p === econ); offset(); }
  function hide() { current?.leave?.(); current = null; panel.hidden = true; panel.innerHTML = ''; $('#econBtn').setAttribute('aria-expanded', false); $('#apartBtn').setAttribute('aria-expanded', false); offset(); }
  function close() { if (current === inside) return goHome(); stopTour(); hide(); hash(''); }
  function hash(h) { try { history.replaceState(null,'',h ? '#'+h : location.pathname + location.search); } catch {} }
  function away(v) { root.classList.toggle('away', v); offset(); }
  function visit(id, foot) { seen.add(id); away(true); caption.hidden = true; if (id === 'plaza') world.visit(id); else world.visit(id); show(PANELS[id], foot); hash(id); panel.focus({preventScroll:true}); foot && $$('.next button').forEach(b => b.onclick = () => step(+b.dataset.d)); }
  function goHome() { stopTour(); hide(); away(false); world.home(); hash(''); }
  function stopTour() { clearTimeout(timer); tour = null; caption.hidden = true; }

  const WALK = ['plaza','startup','property','finance','factory','grid','market','observatory','track','university','studio'];
  const FLY = [['plaza',"I'm Ali, a business and data analyst in Dubai."],['finance','I forecast a bank\'s income from 23 published results. The best model missed by 2.9%.'],['property','I read 1.8 million Dubai property records. Sales fell 22.6%. Prices held.'],['factory','I piloted an AI agent in a 30-person startup. It caught late parts and called the meeting.'],['grid','I publish power prices for five markets outside Europe, with checks that stop bad data.'],['startup','Before that: investor decks, buyer interviews and 150+ leads at a HealthTech startup.']];
  function step(d) { if (!tour) return; tour.i += d; const {i,kind} = tour;
    if (kind === 'five') { if (i < 0 || i >= WALK.length) return open('dossier'); visit(WALK[i], `<div class="next">${i ? '<button data-d="-1">Back</button>' : '<span></span>'}<button data-d="1">${i < WALK.length-1 ? 'Next: '+DISTRICTS.find(q => q.id === WALK[i+1]).name.toLowerCase() : 'Finish with the dossier'}</button></div>`); return; }
    clearTimeout(timer); if (i >= FLY.length) { stopTour(); return open('dossier'); } hide(); away(true); world.visit(FLY[i][0]); caption.hidden = false; caption.innerHTML = `${still ? '' : '<i style="--ms:9000ms"></i>'}<p>${FLY[i][1]}</p><div><button data-a="next">${i < FLY.length-1 ? 'Next' : 'Read the dossier'}</button><button data-a="more">Tell me more</button><button data-a="stop">Stop the tour</button></div>`;
    caption.onclick = e => { const a = e.target.dataset?.a; if (a === 'next') step(1); if (a === 'more') { const id = FLY[tour.i][0]; stopTour(); visit(id); } if (a === 'stop') { stopTour(); } }; if (!still) timer = setTimeout(() => step(1), 9000); }
  function open(id) { stopTour(); showRoles(); const d = $('#'+id); d.classList.add('open'); d.scrollTop = 0; $('#world').inert = true; hash('dossier'); d.querySelector('.close').focus(); }
  function shut() { $('#dossier').classList.remove('open'); $('#world').inert = false; hash(''); if (!current) goHome(); }
  $('.close').onclick = shut; $$('[data-open]').forEach(b => b.onclick = () => open(b.dataset.open));
  $('#modes').onclick = e => { const m = e.target.closest('button')?.dataset.mode; if (!m) return; if (m === 'hire') return open('dossier'); if (m === 'ask') return visit('studio'); if (m === 'free') { away(true); return; } tour = {kind:m === 'five' ? 'five' : 'sixty', i:-1}; step(1); };
  $('#apartBtn').onclick = () => current === inside ? goHome() : openApart();
  $('#soundBtn').onclick = e => { const v = sound.toggle(); e.currentTarget.textContent = v ? 'Sound on' : 'Sound off'; e.currentTarget.setAttribute('aria-pressed', v); };
  document.addEventListener('click', e => e.target.closest('button') && sound.tap());
  $('#homeBtn').onclick = goHome; $('#econBtn').onclick = () => { if (current === econ) return close(); stopTour(); away(true); world.home(1.3); show(econ); };
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if ($('#dossier').classList.contains('open')) shut(); else if (current) close(); else goHome(); }); addEventListener('resize', offset);

  // ---------- labels and clicking the model
  DISTRICTS.forEach(d => { const b = document.createElement('button'); b.textContent = d.name; b.title = d.sub; b.onclick = () => { stopTour(); visit(d.id); }; pins.append(b); d.pin = b; });
  let n = 0; world.onFrame = () => { const quiet = current === inside || world.introRunning, taken = [], roof = phone() ? 60 : 78, floor = root.classList.contains('away') ? innerHeight-20 : innerHeight-(phone() ? $('#intro').offsetHeight+8 : 150), right = !panel.hidden && !phone() ? innerWidth-470 : innerWidth, low = !panel.hidden && phone() ? innerHeight*.42 : floor;
    world.project().sort((a,b) => a.z-b.z).forEach(p => { const b = DISTRICTS.find(q => q.id === p.id).pin, w = b.offsetWidth || 110, x = p.x-w/2, y = p.y-56; const clash = taken.some(t => Math.abs(t.x-p.x) < (t.w+w)/2+6 && Math.abs(t.y-y) < 40), ok = !quiet && p.on && !clash && x > 4 && p.x+w/2 < right && y > roof && y < low; b.classList.toggle('on', ok); b.tabIndex = quiet ? -1 : 0; if (ok) taken.push({x:p.x,y,w}); b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
    if (world.trainIn !== trainIn) { trainIn = world.trainIn; if (trainIn) sound.bell(); }
    if (world.S.blue && $('#stats') && !(n++ % 20)) { const s = world.stats(); $('#stats').textContent = `${s.lines.toLocaleString()} lines, ${s.calls} draw calls, ${s.fps} frames a second. Three.js, no 3D files: every shape is written in code.`; } };
  const stage = $('#stage'); let down = null; stage.addEventListener('pointerdown', e => { down = [e.clientX,e.clientY]; away(true); });
  stage.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX-down[0],e.clientY-down[1]) < 6) { const id = world.pick(e.clientX,e.clientY); if (id) { stopTour(); visit(id); } } down = null; });
  let last = 0; stage.addEventListener('pointermove', e => { if (e.buttons || e.timeStamp-last < 60) return; last = e.timeStamp; stage.classList.toggle('hot', !!world.pick(e.clientX,e.clientY)); });

  const route = () => { const h = location.hash.slice(1); if (h === 'dossier') { world.skip(); open('dossier'); } else if (PANELS[h]) { world.skip(); visit(h); } }; route(); addEventListener('hashchange', route);
  offset(); window.cityReady = true; window.early?.click();
}
