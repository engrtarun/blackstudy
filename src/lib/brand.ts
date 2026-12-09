/**
 * Identity facts that every machine-readable surface must agree on. JSON-LD,
 * llms.txt, the about page, the homepage quote sections and both MCP servers
 * read from here so an AI client never has to guess who founded BlackStudy or
 * which lines the homepage actually shows.
 */

export const FOUNDER = {
  name: "Tarun Dilwal",
  /** Public handle used across GitHub, Reddit and article bylines. */
  handle: "TarunDilwal",
  role: "Founder & Creative Director",
  quote: "Nothing is new, everything is a combination of two or more things.",
  avatar: "/avatars/tarun-dilwal.jpg",
} as const;

export const FOUNDER_SENTENCE = `BlackStudy was founded by ${FOUNDER.name}, known online as ${FOUNDER.handle}.`;

/**
 * The AI product named on the homepage and in the footer. `url` is the link
 * the footer actually uses under the "Vedixa AI" label.
 */
export const AI_PRODUCT = {
  name: "Vedixa AI",
  role: "AI product and innovation partner",
  url: "https://duck.ai",
} as const;

export const STUDIO_PARTNERS = [
  {
    name: "Harshit Sharma",
    role: "AI Innovation Partner",
    quote: "Making artificial feel a little more intelligent.",
    avatar: "/avatars/harshit-sharma.jpg",
    accentHex: "#A855F7",
  },
  {
    name: "Aanchal Uttmani",
    role: "Creative Experience Lead",
    quote: "Good design doesn\u2019t ask for attention. It earns it.",
    avatar: "/avatars/aanchal-uttmani.jpg",
    accentHex: "#38BDF8",
  },
] as const;

export const STUDIO_IDENTITY = {
  name: "BlackStudy",
  founder: FOUNDER,
  aiProduct: AI_PRODUCT,
  partners: STUDIO_PARTNERS,
} as const;
