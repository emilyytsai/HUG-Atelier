/* MKTG 489 practice quiz. Built with DOM APIs only (no innerHTML) so it
   complies with the site's Content-Security-Policy and Trusted Types. */
(function () {
  "use strict";

  const BLOCKS = [
    "Block 1 — Strategic planning (Ch 2)",
    "Block 2 — Collecting & analyzing info (Ch 3)",
    "Block 3 — Competitive advantage, SWOT & StratMax (Ch 4)",
    "Block 4 — Segmentation, targeting & positioning (Ch 5)",
    "Block 5 — The 4 Ps (Ch 6)",
    "Block 6 — Branding & positioning (Ch 7)",
    "Block 7 — Ethics & CSR (Ch 8)",
    "Block 8 — Implementation & control (Ch 9)",
    "Block 9 — Long-term customers (Ch 10)",
    "Block 10 — Strategy archetypes, power & cases"
  ];

  const Q = [
    {q:"The planning hierarchy, broadest to most detailed, runs:",o:["Tactics → Strategy → Mission","Vision/Mission → Org & marketing goals → Broad strategy → Targeted strategies → Tactics","Goals → Vision → Tactics → Strategy","Strategy → Vision → Goals → Tactics"],a:1,w:"Vision/mission sit on top and cascade down to tactics."},
    {q:"A mission statement should be all of these EXCEPT:",o:["Definitive","Identifying","Actionable","Profitable"],a:3,w:"The four traits are definitive, identifying, actionable, concise."},
    {q:"In customer-focused planning, the inverted pyramid puts ___ on top:",o:["the CEO","customers","corporate support","shareholders"],a:1,w:"Customers on top, then front-line, field, corporate, CEO at the point (Home Depot)."},
    {q:"ESG stands for:",o:["Earnings, Sales, Growth","Environmental, Social, Governance","Ethics, Strategy, Goals","Environment, Stakeholders, Growth"],a:1,w:"Environmental, Social, Governance."},
    {q:"An SBU is:",o:["a product SKU","a Strategic Business Unit — a distinct business/brand group","a supplier","a tactic"],a:1,w:"E.g. Clorox's Cleaning, Household, Lifestyle, International units."},

    {q:"Water competing with Coca-Cola is a ___ competitor:",o:["Brand","Product","Generic","Total budget"],a:2,w:"Generic competitors meet the same basic need (thirst). Brand = Pepsi v. Coke; product = other sodas."},
    {q:"Beyond who/what/where/when/why, the 5W model adds:",o:["why customers do NOT buy","who the CEO is","the price","which ad ran"],a:0,w:"It explicitly asks why customers do not purchase."},
    {q:"Which is a SECONDARY data source?",o:["a focus group you run","a survey you field","U.S. Census data","your own observation"],a:2,w:"Census data already exists; the others are primary (you collect them)."},
    {q:"The “frontstage vs backstage” idea in PESTEL falls under:",o:["Political","Economic","Technological","Legal"],a:2,w:"Technology has a customer-seen frontstage and an unseen backstage."},
    {q:"“Data vs analytics vs insights” distinguishes:",o:["three pricing tiers","raw numbers vs their analysis vs actionable meaning","three competitors","three segments"],a:1,w:"Data is raw, analytics processes it, insights are the usable takeaways."},

    {q:"In StratMax, a factor's weighted rating equals:",o:["magnitude + importance","magnitude × importance","importance ÷ magnitude","a value that sums to 1.00 across factors"],a:1,w:"Weighted rating = magnitude × importance. StratMax weights do NOT sum to 1.00."},
    {q:"Many strengths + many opportunities = which Strategic Focus quadrant?",o:["Aggressive (+/+)","Diversification (+/−)","Turnaround (−/+)","Defensive (−/−)"],a:0,w:"Strengths + opportunities = aggressive, the best position."},
    {q:"Porter's “operational excellence” aligns with:",o:["Differentiation","Cost Leadership","Focus","Niche"],a:1,w:"Operational excellence → cost leadership; product leadership → differentiation; customer intimacy → focus."},
    {q:"The Four Actions Framework (Blue Ocean) uses:",o:["Strengths, Weaknesses, Opportunities, Threats","Eliminate, Reduce, Raise, Create","Plan, Do, Check, Act","Product, Price, Place, Promotion"],a:1,w:"Eliminate, Reduce, Raise, Create → a new value curve."},
    {q:"On the MACP matrix, zones I, II, IV (top-left) call for:",o:["harvest and divest","hold and maintain","growth and expansion","liquidation"],a:2,w:"I, II, IV = growth/expansion. Hold/maintain = III, V, VII; harvest = VI, VIII, IX."},

    {q:"Which is NOT a criterion for a good segment?",o:["Identifiable","Accessible","Substantial","Inexpensive"],a:3,w:"The criteria are identifiable, accessible, substantial, responsive, durable."},
    {q:"VALS classifies consumers by primary motivation and:",o:["income only","resources & innovation level","geography only","brand loyalty"],a:1,w:"Motivation (Ideals/Achievement/Self-Expression) × resources & innovation."},
    {q:"PRIZM is a ___ segmentation tool:",o:["psychographic","geographic (zip-code)","behavioral","demographic"],a:1,w:"PRIZM = Potential Rating Index for Zip Markets. VALS is the psychographic tool."},
    {q:"Mass customization and permission marketing are ___ segmentation approaches:",o:["traditional","individualized","generic","geographic"],a:1,w:"Individualized = one-to-one, mass customization, permission. Traditional = mass, differentiated, niche."},
    {q:"A perceptual map and a value curve are tools mainly for:",o:["pricing","positioning","budgeting","forecasting"],a:1,w:"Both visualize positioning vs competitors and value delivered."},

    {q:"AIDA stands for:",o:["Awareness, Interest, Decision, Action","Attention, Interest, Desire, Action","Attract, Inform, Deliver, Act","Attention, Intent, Desire, Adoption"],a:1,w:"Attention → Interest → Desire → Action."},
    {q:"A push promotional strategy flows:",o:["consumer → manufacturer","manufacturer → retailer → consumer","retailer to retailer","ads straight to consumers"],a:1,w:"Push sends product down the chain (B2B, trade promos). Pull = advertising/PR pulling demand up."},
    {q:"Price skimming means:",o:["a low intro price to grab share","a high intro price, lowered over time","matching competitors","a free tier"],a:1,w:"Skim early adopters high, then lower. Low price for share = penetration; free tier = freemium."},
    {q:"Exclusive distribution is best for:",o:["CPG sold everywhere","luxury/prestige with a narrow target","cheap commodities","freemium apps"],a:1,w:"Exclusive distribution protects luxury and a narrow target. Everywhere = intensive."},
    {q:"“New-to-the-world, line extensions, repositioning, cost reductions” are types of:",o:["pricing tactics","new products","distribution channels","promotions"],a:1,w:"These are the new-product categories under Product."},

    {q:"The brand-loyalty ladder runs:",o:["insistence → preference → recognition","recognition → preference → insistence","equity → recognition → loyalty","preference → recognition → insistence"],a:1,w:"Recognition → preference → insistence (deepening loyalty)."},
    {q:"A family brand (vs individual brands):",o:["is always less risky","gives stronger recognition and lower positioning cost, but one failure can hurt the rest","costs more to position each product","uses no shared name"],a:1,w:"A shared name means stronger recognition and lower cost, but shared risk."},
    {q:"Co-branding:",o:["uses one brand only","combines 2+ brands, lifting perceived quality but risky if one stumbles","is identical to licensing","is always private label"],a:1,w:"E.g. Doritos Locos Tacos — a quality lift with shared risk."},
    {q:"Brand equity is best described as:",o:["a registered trademark","the added value a brand name brings","the ad budget","the unit cost"],a:1,w:"The value the brand name itself adds. A trademark is just legal protection."},
    {q:"The two positioning strategies are:",o:["skim or penetrate","strengthen a current position or find a new one","push or pull","exclusive or intensive"],a:1,w:"Strengthen the current position, or find a new one."},

    {q:"Carroll's CSR pyramid, bottom to top:",o:["Legal, Economic, Ethical, Philanthropic","Economic, Legal, Ethical, Philanthropic","Ethical, Legal, Economic, Philanthropic","Economic, Ethical, Legal, Philanthropic"],a:1,w:"Economic (base) → Legal → Ethical → Philanthropic (top)."},
    {q:"“Greenwashing” refers to:",o:["genuine sustainability","overstating or faking environmental claims","a recycling program","buying carbon offsets"],a:1,w:"Misleading claims of environmental responsibility."},
    {q:"A stakeholder orientation means the firm:",o:["ignores non-shareholders","seeks out and addresses all stakeholder issues","focuses only on profit","does only what the law requires"],a:1,w:"Actively identify and address customers, supply chain, community, industry."},
    {q:"Cause-related marketing, strategic philanthropy, and social entrepreneurship sit at which CSR level?",o:["Economic","Legal","Ethical","Philanthropic"],a:3,w:"These “give back” activities sit at the philanthropic top (TOMS, Patagonia)."},
    {q:"Which case best illustrates CSR/ethics tension in the supply chain?",o:["Netflix","Tony's Chocolonely","Lemonade","Ferrari"],a:1,w:"A mission for 100% slave-free chocolate against cocoa supply-chain realities."},

    {q:"The three elements of marketing implementation are:",o:["Price, Place, Promotion","Structural, Tactical, Control","Plan, Do, Review","Vision, Mission, Goals"],a:1,w:"Structural, tactical, control (the key to intended vs realized strategy)."},
    {q:"“By command, by change, by consensus, by culture” are the four approaches to:",o:["segmentation","implementation","pricing","branding"],a:1,w:"The four C's are implementation approaches."},
    {q:"Output controls (throughout implementation) include:",o:["hiring standards set before launch","monitoring KPIs like sales, share, profit","setting the initial budget","choosing a logo"],a:1,w:"Output controls track results. Hiring/budget are input controls set before launch."},
    {q:"In the budget section, ROI (Return on Investment) is:",o:["revenue ÷ cost","(expected new revenue − total costs) / total costs × 100","profit − cost","cost ÷ revenue"],a:1,w:"(expected new revenue − total costs) / total costs × 100."},
    {q:"A matrix/project-based structure is characterized by:",o:["one boss per employee","dual reporting across functions and projects","no managers","a single rigid hierarchy"],a:1,w:"Matrix structures cross functional and project reporting lines."},

    {q:"In the delight model, surprise + joy =",o:["satisfaction","delight","loyalty","advocacy"],a:1,w:"Surprise + joy = customer delight (Plutchik's wheel)."},
    {q:"On NPS (Net Promoter Score, 0–10), scores of 9–10 are:",o:["detractors","passives","promoters/advocates","neutral"],a:2,w:"9–10 promoters, 7–8 passives, 0–6 detractors."},
    {q:"In the CVT matrix, high repeat purchases but low profitability =",o:["True Friends","Butterflies","Barnacles","Strangers"],a:2,w:"Barnacles buy often but aren't profitable. True Friends = high/high; Butterflies = low purchases/high profit."},
    {q:"The zone of tolerance sits between:",o:["price and cost","adequate (minimum) and ideal (desired) expectations","push and pull","WTP and WTS"],a:1,w:"Inside it = satisfaction; above = delight; below = dissatisfaction."},
    {q:"In the WTP–WTS value model, customer value capture =",o:["Price − Cost","WTP − Price","Cost − WTS","WTP − WTS"],a:1,w:"WTP (willingness to pay) − Price. Company = Price − Cost; supplier = Cost − WTS."},

    {q:"A firm first/early into a new market, aiming for large share, uses a:",o:["Follower entry strategy","Pioneer entry strategy","Harvesting strategy","Guerrilla attack"],a:1,w:"Pioneer entry = be first/early to grab large share. Follower learns from the pioneer."},
    {q:"A small challenger hitting a leader with hit-and-run moves in niche territory uses a:",o:["Frontal attack","Guerrilla attack","Fortress defense","Market expansion"],a:1,w:"Guerrilla = small, targeted hit-and-run attacks. Fortress/expansion are leader strategies."},
    {q:"The six bases of power (French & Raven) split into:",o:["high and low","positional and personal","push and pull","internal and external"],a:1,w:"Positional (reward, legitimate, informational) and personal (coercive, referent, expert)."},
    {q:"The influence outcome with the highest buy-in and lowest force is:",o:["Resistance","Compliance","Commitment","Coercion"],a:2,w:"Commitment comes from persuasion, inspiration, consultation, collaboration."},
    {q:"The Michelin case centers on:",o:["ticket pricing","digital transformation and culture change","a social-media sugar crisis","toxic-masculinity advertising"],a:1,w:"Moving from tire maker to mobility-solutions provider, “changing behaviors.”"}
  ];

  const LETTERS = ["A", "B", "C", "D"];
  let answered = 0, correct = 0;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function updateScore() {
    const s = document.getElementById("score");
    if (s) s.textContent = "Answered " + answered + " / 50 · Correct " + correct;
  }

  function pick(i, j, qEl, optButtons) {
    if (qEl.dataset.done) return;
    qEl.dataset.done = "1";
    const right = Q[i].a;
    optButtons.forEach(function (b, k) {
      b.disabled = true;
      const mark = b.querySelector(".mark");
      if (k === right) { b.classList.add("correct"); mark.textContent = "✓"; }
      if (k === j && j !== right) { b.classList.add("wrong"); mark.textContent = "✗"; }
    });
    const ok = (j === right);
    if (ok) correct++;
    answered++;
    const why = qEl.querySelector(".why");
    const verdict = el("span", "verdict " + (ok ? "right" : "wrong"), ok ? "Correct — " : "Not quite — ");
    const tail = document.createDocumentFragment();
    tail.appendChild(document.createTextNode("answer is "));
    tail.appendChild(el("strong", null, LETTERS[right]));
    tail.appendChild(document.createTextNode(". " + Q[i].w));
    while (why.firstChild) why.removeChild(why.firstChild);
    why.appendChild(verdict);
    why.appendChild(tail);
    why.classList.add("show");
    updateScore();
  }

  function render() {
    const root = document.getElementById("quizroot");
    if (!root) return;
    while (root.firstChild) root.removeChild(root.firstChild);
    answered = 0; correct = 0;

    Q.forEach(function (item, i) {
      if (i % 5 === 0) {
        const h = el("div", "qblock");
        h.appendChild(el("h3", null, BLOCKS[i / 5]));
        root.appendChild(h);
      }
      const q = el("div", "q");
      q.id = "q" + i;

      const stem = el("p", "qstem");
      stem.appendChild(el("span", "num", (i + 1) + "."));
      stem.appendChild(document.createTextNode(" " + item.q));
      q.appendChild(stem);

      const buttons = [];
      item.o.forEach(function (opt, j) {
        const b = el("button", "opt");
        b.type = "button";
        b.appendChild(el("span", "ltr", LETTERS[j]));
        b.appendChild(el("span", null, opt));
        b.appendChild(el("span", "mark"));
        b.addEventListener("click", function () { pick(i, j, q, buttons); });
        buttons.push(b);
        q.appendChild(b);
      });

      q.appendChild(el("div", "why"));
      root.appendChild(q);
    });
    updateScore();
  }

  function init() {
    render();
    const reset = document.getElementById("resetBtn");
    const print = document.getElementById("printBtn");
    if (reset) reset.addEventListener("click", function () {
      render();
      const quiz = document.getElementById("quiz");
      if (quiz) window.scrollTo({ top: quiz.offsetTop - 10, behavior: "smooth" });
    });
    if (print) print.addEventListener("click", function () { window.print(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
