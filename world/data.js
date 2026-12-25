// Every figure here comes from Ali's public repositories. Sources are linked in each district.
export const G = 'https://github.com/AliKhan-1301/', S = 'https://alikhan-1301.github.io/';

// Emirates NBD total income, AED bn, Q1 2021 to Q3 2026, then the Holt-Winters forecast [low, base, high]
export const INCOME = [6.16,5.38,5.76,6.5,6.4,7.8,8.5,9.8,10.5,10.8,11.4,10.3,10.7,10.7,11.5,11.2,11.9,12.0,12.8,12.6,14.4,13.5,14.3];
export const FORECAST = [['Q4 2026',13.21,13.92,14.62],['Q1 2027',13.99,14.99,15.98],['Q2 2027',13.11,14.33,15.55],['Q3 2027',13.72,15.13,16.54],['Q4 2027',13.12,14.7,16.27]];
export const MODELS = [['Same quarter last year',11.1],['Linear trend',6.1],['Holt, damped trend',5.1],['Holt-Winters',2.9]];

// Dubai market sales by year [ready, off-plan]; 2026 runs to 26 November
export const SALES = [[24775,13351],[22009,15624],[20850,21813],[14521,14787],[15052,20159],[17096,14591],[33817,23257],[50745,41994],[61218,66632],[67445,106312],[76163,132986],[45010,93994]];

// Olist k-means clusters [name, share of customers %, average review]
export const CLUSTERS = [['Recent, happy, bought once',44.25,4.72,'#A7B7A2'],['Older, happy, bought once',33.71,4.65,'#315B70'],['On time, still unhappy',13.19,1.91,'#D4A45F'],['Late delivery, unhappy',6.69,2.26,'#E84B26'],['Came back',2.16,null,'#242622']];

// Mean of monthly wholesale prices, EUR/MWh, 2019 to 2026 (null = no data for that year)
export const POWER = {Australia:[58.9,34.6,47.2,124.4,56.8,79.0,60.1,47.2],Japan:[69.8,53.2,109.7,163.8,79.0,71.1,67.0,93.4],India:[null,null,null,null,61.2,49.2,39.3,35.1],'Türkiye':[42.0,35.7,47.5,144.0,90.8,63.8,59.4,40.6],California:[null,null,null,null,54.3,36.5,33.5,29.9]};

// Lap model fitted to the McLarens at Hungary 2025: [offset s, wear s per lap]
export const TYRES = {M:[.568,.022],H:[0,.048]}, PIT = 20.7, LAPS = 70;

// What sits under each project, from the source files up to the decision
export const LAYERS = ['Raw information','Pipeline','Model','Application','Decision'];
export const STACKS = {
  finance:  ['Bank forecast',['23 results press releases, as PDFs','Code reads each table, and works out and checks every quarter','Four models, each tested on the last 8 quarters','A live forecast dashboard','Plan 2027 around AED 59.2bn, between 53.9 and 64.3']],
  property: ['Dubai property',['1,825,513 land department records','Cleaned step by step to 1,014,201 market sales','Monthly sales and median price per m²','A live dashboard covering 56 areas','Activity cooled and prices held, so read them separately']],
  grid:     ['Power prices',['Published power prices for five markets','A run stops if over 1% of a month is missing','Monthly averages, all in EUR per MWh','An open dataset on GitHub','Markets outside Europe can be compared side by side']],
  market:   ['Customers',['96,469 delivered orders','Split baskets joined, one record per person','Five customer groups, found with k-means','A live customer dashboard','Faster delivery pays off in reviews, not clearly in repeat sales']],
  track:    ['Race strategy',['Lap times and pit stops for three drivers','Every lap corrected for the fuel on board','A lap model: tyre wear, plus 20.7s for each stop','A playable strategy tool','On a cool day, stop once']]
};

export const DISTRICTS = [
  {id:'finance',   name:'Financial district', sub:'Forecasting',            at:[26,-22], view:[-7,16,47], spot:[14,-15.5]},
  {id:'property',  name:'Construction site',  sub:'Property and projects',  at:[-29,-22],view:[5,16,46],  spot:[-20,-13]},
  {id:'grid',      name:'Power grid',         sub:'Energy data',            at:[-49,8], road:[-44.5,17.6], view:[27,13,12], spot:[-42,14]},
  {id:'factory',   name:'Factory',            sub:'Applied AI',             at:[-25,24], view:[7,17,24],  spot:[-16,30]},
  {id:'market',    name:'Marketplace',        sub:'Customer analytics',     at:[38,4],   view:[-4,19,23], spot:[29,8]},
  {id:'startup',   name:'Startup office',     sub:'Business development',   at:[-31,1],  view:[7,14,18],  spot:[-24,4]},
  {id:'observatory',name:'Observatory',       sub:'Statistics',             at:[-2,-25], view:[5,12,24],  spot:[3,-17.5]},
  {id:'university',name:'University',         sub:'Education',              at:[2,25],   view:[-6,14,24], spot:[2,31]},
  {id:'track',     name:'Racetrack',          sub:'Race strategy',          at:[33,27],  view:[-3,18,22], spot:[33,27]},
  {id:'studio',    name:'Give Ali a problem', sub:'Drafting desk',       at:[16.4,28.5],view:[1,9,13],   spot:[16.2,31.4]},
  {id:'plaza',     name:'Central plaza',      sub:'About Ali',              at:[0,0],    view:[7,11,22],  spot:[2.6,3.4]}
];
