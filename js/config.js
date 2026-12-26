/* The few things on the site that are yours to fill in.
   Leave a value empty ("" or []) and the site simply leaves that part out. */

window.RIME_SITE = {

  // Where the releases live on GitHub. The site reads the newest version
  // and its notes from here.
  releasesRepo: "patarhd/rime-releases",

  // Early access. Until `open` is true and `link` holds a Stripe payment link
  // (https://buy.stripe.com/...), every button says "Coming soon" and leads to
  // the price on the home page. A payment link is meant to be public; never put
  // a Stripe key in this file.
  earlyAccess: {
    price: "$10",
    open: false,
    link: "https://buy.stripe.com/3cI6oJ6az5b79h36qedwc00",
  },

  // Set this to true when anyone may download Rime: the changelog then shows
  // its link to every release on GitHub.
  downloadsOpen: false,

  // Shown at the foot of every page.
  contactEmail: "hello@rimeclient.com",
  discord: "https://discord.gg/zHg2jt8NC6",
  x: "https://x.com/rimeclient",
  madeBy: "",

};
