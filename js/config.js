/* The few things on the site that are yours to fill in.
   Leave a value empty ("" or []) and the site simply leaves that part out. */

window.RIME_SITE = {

  // Where the releases live on GitHub. The site reads the newest version,
  // its notes and the download from here.
  releasesRepo: "patarhd/rime-releases",

  // Rime isn't out yet: every Get Rime button says "Soon" and goes nowhere,
  // and the changelog hides its link to GitHub. Set this to true on release
  // day and the buttons give the newest RimeSetup.exe.
  downloadsOpen: false,

  // Tip jar, one of two ways:
  //
  // 1) One link where people type their own amount:
  //      tipLink: "https://donate.stripe.com/...",
  //
  // 2) A few fixed amounts, each with its own Stripe link:
  //      tips: [
  //        { label: "$3",  link: "https://buy.stripe.com/..." },
  //        { label: "$5",  link: "https://buy.stripe.com/..." },
  //        { label: "$10", link: "https://buy.stripe.com/..." },
  //      ],
  //
  // Until a link is here, the button says "Opens soon" and goes nowhere.
  tipLink: "",
  tips: [],

  // Shown at the foot of every page.
  contactEmail: "hello@rimeclient.com",
  discord: "https://discord.gg/zHg2jt8NC6",
  madeBy: "",

};
