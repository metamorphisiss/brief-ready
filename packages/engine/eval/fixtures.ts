/**
 * Eval pastes (spec 8.6). Each is a short client request, written to look like real ones.
 * `want` lists points a careful human would say the client actually answered: ground truth for "gaps caught".
 * Every `quote` must be a literal substring of `text`, and the eval checks that before trusting it.
 */
export interface EvalCase {
  name: string;
  text: string;
  want: { nodeId: string; quote: string }[];
}

const wa = (lines: string[]) => lines.map((l, i) => `[1${i % 9}/12/2025, 10:${10 + i}:00] Client: ${l}`).join("\n");

export const CASES: EvalCase[] = [
  { name: "bakery shop", text: wa(["I run a small bakery and want a website.", "Customers should be able to see our menu and contact us.", "We have a Facebook and Instagram page too."]), want: [{ nodeId: "info.social", quote: "We have a Facebook and Instagram page too." }] },
  { name: "clinic", text: wa(["We are a dental clinic in Pune.", "Patients should be able to book appointments online.", "Please add a map to our location."]), want: [{ nodeId: "info.maps", quote: "Please add a map to our location." }] },
  { name: "portfolio", text: wa(["I'm a photographer and need a portfolio site.", "I want a gallery and a contact form.", "No blog please."]), want: [{ nodeId: "info.forms", quote: "I want a gallery and a contact form." }, { nodeId: "info.blog", quote: "No blog please." }] },
  { name: "restaurant", text: wa(["Our restaurant needs a site with the menu and opening hours.", "Add customer reviews on the home page.", "English and Hindi both."]), want: [{ nodeId: "info.testimonials", quote: "Add customer reviews on the home page." }, { nodeId: "info.languages", quote: "English and Hindi both." }] },
  { name: "tutor", text: wa(["I teach maths online and want a simple site.", "Parents should be able to message me from the site.", "Show a few testimonials from students."]), want: [{ nodeId: "info.testimonials", quote: "Show a few testimonials from students." }] },
  { name: "ngo", text: wa(["We are an NGO working on clean water.", "We need pages for our work, team and donate.", "We write a blog every week."]), want: [{ nodeId: "info.blog", quote: "We write a blog every week." }] },
  { name: "salon", text: wa(["Salon website please.", "Clients should be able to see prices and book.", "Should show up on Google when people search salon near me."]), want: [{ nodeId: "info.seo", quote: "Should show up on Google when people search salon near me." }] },
  { name: "consultant", text: wa(["I'm a consultant. Need a one page site.", "Add a sign up form for my newsletter.", "Track visits with Google Analytics."]), want: [{ nodeId: "info.forms", quote: "Add a sign up form for my newsletter." }, { nodeId: "info.analytics", quote: "Track visits with Google Analytics." }] },
  { name: "gym", text: wa(["Gym website. Plans and timings.", "It must work well on phones.", "Add a map and our WhatsApp number."]), want: [{ nodeId: "info.maps", quote: "Add a map and our WhatsApp number." }] },
  { name: "wedding planner", text: wa(["Wedding planning business.", "Want a gallery of past events.", "Brides should be able to enquire through a form."]), want: [{ nodeId: "info.forms", quote: "Brides should be able to enquire through a form." }] },
  { name: "accessibility ask", text: wa(["Our users are older people.", "Text must be easy to read and work with screen readers."]), want: [{ nodeId: "info.accessibility", quote: "Text must be easy to read and work with screen readers." }] },
  { name: "vague only", text: wa(["Need a website for my business.", "Something nice and professional.", "As soon as possible."]), want: [] },
  { name: "ruled out", text: wa(["Please no blog and no social media links.", "Just three pages."]), want: [{ nodeId: "info.blog", quote: "Please no blog and no social media links." }] },
  { name: "nav list", text: wa(["Menu: Home, About, Services, Contact.", "Contact form should email me."]), want: [{ nodeId: "info.forms", quote: "Contact form should email me." }] },
  { name: "multilingual", text: wa(["Site in English, Marathi and Hindi.", "Keep the design light."]), want: [{ nodeId: "info.languages", quote: "Site in English, Marathi and Hindi." }] },
  { name: "reviews", text: wa(["Customers love us, add reviews from Google.", "Show our address on a map."]), want: [{ nodeId: "info.testimonials", quote: "Customers love us, add reviews from Google." }, { nodeId: "info.maps", quote: "Show our address on a map." }] },
  { name: "seo ask", text: wa(["We want to rank on Google for our city.", "Five pages."]), want: [{ nodeId: "info.seo", quote: "We want to rank on Google for our city." }] },
  { name: "social ask", text: wa(["Link our Instagram and YouTube on the site.", "Plain and simple."]), want: [{ nodeId: "info.social", quote: "Link our Instagram and YouTube on the site." }] },
  { name: "analytics ask", text: wa(["Need to see how many people visit.", "Contact page with form."]), want: [{ nodeId: "info.analytics", quote: "Need to see how many people visit." }] },
  { name: "a11y ask 2", text: wa(["The site must be accessible for people with visual impairments."]), want: [{ nodeId: "info.accessibility", quote: "The site must be accessible for people with visual impairments." }] },
  { name: "empty chatter", text: wa(["Hi", "Are you free this week?", "Great, call me later."]), want: [] },
  { name: "full brief", text: wa(["Website for my law firm with Home, About, Practice Areas and Contact pages.", "Contact form and a map please.", "Budget is 60,000 rupees and we need it by 20 Feb 2026.", "I will send the logo and photos. Write the text for us."]), want: [{ nodeId: "info.forms", quote: "Contact form and a map please." }, { nodeId: "info.maps", quote: "Contact form and a map please." }] },
  { name: "shop catalogue", text: wa(["Show our product catalogue online.", "No online payments for now.", "Add testimonials."]), want: [{ nodeId: "info.testimonials", quote: "Add testimonials." }] },
  { name: "event site", text: wa(["Site for our college fest.", "Registration form and a schedule page.", "Add a map to the venue."]), want: [{ nodeId: "info.forms", quote: "Registration form and a schedule page." }, { nodeId: "info.maps", quote: "Add a map to the venue." }] },
  { name: "freelancer to me", text: wa(["I need a site for my design studio.", "Add a contact form.", "No need for SEO right now."]), want: [{ nodeId: "info.forms", quote: "Add a contact form." }, { nodeId: "info.seo", quote: "No need for SEO right now." }] },
  { name: "tone only", text: wa(["Make it feel warm and friendly.", "Customers are mostly families."]), want: [] },
  { name: "language one", text: wa(["Only English is fine.", "Four pages."]), want: [{ nodeId: "info.languages", quote: "Only English is fine." }] },
  { name: "newsletter", text: wa(["We send a weekly newsletter, add a subscribe form.", "Link to our Twitter."]), want: [{ nodeId: "info.forms", quote: "We send a weekly newsletter, add a subscribe form." }, { nodeId: "info.social", quote: "Link to our Twitter." }] },
  { name: "map only", text: wa(["Visitors should find us easily, show where our shop is on a map."]), want: [{ nodeId: "info.maps", quote: "Visitors should find us easily, show where our shop is on a map." }] },
  { name: "hinglish", text: wa(["Bhai ek website chahiye mere shop ke liye.", "Contact form daal dena.", "Google pe dikhna chahiye."]), want: [{ nodeId: "info.forms", quote: "Contact form daal dena." }] },
];
