/*
 * Everything the portfolio page shows comes from this file. Edit, save, reload.
 *
 * Same two rules as products.js: every line inside a block ends with a comma,
 * and text goes between straight quotes "like this".
 *
 * The text below is SAMPLE copy. Replace every school, company, date and
 * number with your own before sharing the link.
 */
window.PORTFOLIO = {
  name: "Robyho",
  role: "Business Administration",
  focus: "Strategy · Operations · Growth",
  location: "Based in Ho Chi Minh City",

  // Large statement under the name on the first screen.
  intro: "I turn messy business problems into clear decisions, and clear decisions into results.",

  // Executive summary. The words light up one by one as the visitor scrolls.
  summary:
    "Business major focused on strategy and operations. I build the analysis, align the people and own the follow-through, from a pricing model on a Friday night to a launch plan the whole team can run on Monday.",

  // Up to four headline numbers. `value` is the number that counts up; `prefix` and `suffix` sit around it.
  metrics: [
    { value: 3.8, decimals: 1, label: "GPA, Business Administration" },
    { value: 12, suffix: "+", label: "Consulting and case projects" },
    { value: 40, suffix: "%", prefix: "+", label: "Revenue growth on a retail pilot" },
    { value: 25, label: "People led across student organisations" },
  ],

  education: {
    degree: "B.S. Business Administration",
    school: "University Name",
    dates: "20XX – 20XX",
    detail: "Concentration in Strategic Management · Minor in Data Analytics",
    highlights: ["Dean's List", "Case Competition Finalist", "Corporate Finance", "Operations Strategy", "Marketing Analytics"],
  },

  // Business projects. Shown as cards; each one opens into a short case study.
  projects: [
    {
      title: "Retail Expansion Strategy",
      type: "Market entry",
      year: "20XX",
      result: "Recommended a two-city pilot with a 14-month payback.",
      situation: "A regional jewelry brand wanted to open a third showroom but had no data on which city would pay back fastest.",
      approach: "Built a demand model from foot-traffic and census data, ran store-level unit economics, and stress-tested three rent scenarios.",
      outcome: "The board approved a two-city pilot instead of one flagship, cutting upfront capital by 35%.",
      tags: ["Financial modelling", "Excel", "Market sizing"],
    },
    {
      title: "Inventory Turnaround",
      type: "Operations",
      year: "20XX",
      result: "Freed up 22% of cash tied in slow-moving stock.",
      situation: "Slow-moving SKUs were tying up cash while best sellers kept running out.",
      approach: "Classified 600 SKUs by sales velocity, set reorder points for the top tier, and designed a clearance calendar for the tail.",
      outcome: "Stock-outs on best sellers fell by half within one quarter.",
      tags: ["ABC analysis", "Forecasting", "Process design"],
    },
    {
      title: "Live Commerce Playbook",
      type: "Go-to-market",
      year: "20XX",
      result: "Lifted conversion per live session by 3×.",
      situation: "Livestream sales were inconsistent and depended on one presenter.",
      approach: "Broke the best sessions into a minute-by-minute run of show, an offer stack and a follow-up sequence anyone could run.",
      outcome: "Three new presenters matched the original's results within a month.",
      tags: ["Sales strategy", "Training", "KPI design"],
    },
    {
      title: "Case Competition: Fintech Pricing",
      type: "Consulting case",
      year: "20XX",
      result: "Finalist out of 60 university teams.",
      situation: "A payments startup needed a pricing tier for small merchants without cannibalising its core plan.",
      approach: "Segmented merchants by volume, ran a willingness-to-pay survey, and modelled churn under three tier designs.",
      outcome: "Our usage-based tier was presented to the client's leadership as the recommended option.",
      tags: ["Pricing", "Survey design", "Presentation"],
    },
  ],

  // Experience and leadership, newest first.
  experience: [
    {
      role: "Business Development Intern",
      org: "Company Name",
      dates: "Summer 20XX",
      points: [
        "Built the weekly sales dashboard used by the leadership team.",
        "Sourced and qualified 80 B2B leads; 9 became paying accounts.",
      ],
    },
    {
      role: "President",
      org: "Business & Strategy Club",
      dates: "20XX – Present",
      points: [
        "Lead a board of 8 and a membership of 120 students.",
        "Launched a partnership programme with four local firms for live consulting projects.",
      ],
    },
    {
      role: "Operations Associate",
      org: "Family Business",
      dates: "20XX – 20XX",
      points: [
        "Redesigned the order-to-delivery process, cutting fulfilment time from 5 days to 2.",
        "Introduced a simple cash-flow forecast that the owners still use monthly.",
      ],
    },
  ],

  contact: {
    heading: "Let's build what's next.",
    note: "Open to internships, analyst roles and strategy projects.",
    email: "hello@example.com",
    // Only https:// links and files inside site/portfolio/ are shown. To offer
    // a résumé, put resume.pdf in site/portfolio/ and add:
    //   { label: "Résumé", url: "/portfolio/resume.pdf" },
    links: [
      { label: "LinkedIn", url: "https://www.linkedin.com/in/your-handle" },
    ],
  },
};
