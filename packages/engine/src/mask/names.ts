/**
 * Finds people's names inside a message, without any AI. Three signals, strongest first:
 *  1. a known first name, however it is typed ("ask vikram");
 *  2. wording that introduces a person ("my name is …", "Dr. …", "my partner …");
 *  3. a capitalised word that is not one we know ("Zubin decides").
 * When in doubt it hides the word: the real value is put back in the browser, so hiding too much costs little.
 */
import * as content from "../tree/words/content";
import * as extras from "../tree/words/extras";
import * as features from "../tree/words/features";
import * as look from "../tree/words/look";
import * as money from "../tree/words/money";
import * as pages from "../tree/words/pages";
import * as schedule from "../tree/words/schedule";
import * as setup from "../tree/words/setup";
import * as shop from "../tree/words/shop";
import * as signoff from "../tree/words/signoff";

const list = (s: string) => s.trim().split(/\s+/);

/** Common first names, matched in any case. Leave out any that are also everyday words. */
const FIRST_NAMES = new Set(list(`
  aarav aditi aditya ajay akash akhil akshay alok amit amita amrita anand anil anita anjali ankit ankita ankur anushka anuj aparna archana arjun arnav arun
  aryan ashish ashok ashwin avinash ayesha ayush bhavesh bhavna chetan chirag darshan deepa deepak deepika dhruv dinesh divya farhan fatima gaurav gautam geeta
  girish gopal govind harish harsh harsha harshit hemant hitesh imran irfan ishaan ishita jatin jayesh jignesh kabir kailash kajal kapil karan karthik kartik kavita
  kavya ketan komal kunal lalit lata leela madhuri mahesh manav manish manisha manoj meena meera mehul mihir mohan mohit mukesh nandini naresh naveen neelam neeraj neha
  nidhi nikhil nikita nilesh nisha nitin omkar pallavi pankaj parth payal prachi pradeep prakash pranav prashant pratik praveen preeti prerna priti priya priyanka
  rachna radhika raghav rahul raj rajat rajeev rajesh rajiv raju rakesh ramesh rashmi ravi reena rekha renu riddhi rishabh rishi ritesh ritu riya rohan rohit
  ruchi rupali sachin sagar sahil salman samir sandeep sangeeta sanjana sanjay sanjeev santosh sarita satish saurabh savita seema shalini shankar sharad
  shikha shilpa shivani shreya shruti shubham shweta siddharth simran smita sneha sonal sonali sonia sudhir sumit sunil sunita suresh sushil swapnil swati tanvi
  tarun tushar uday umesh usha vaibhav vandana varun vidya vijay vikas vikram vikrant vinay vineet vinod vipul vishal vivek yash yogesh zara
  aisha ahmed ali hassan hussain khalid mohammed mohammad muhammad omar yusuf zainab
  adam alan alex alice amanda amy andrea andrew angela anna anne anthony ben benjamin brian carol caroline catherine charles charlotte chris christina christine
  christopher claire daniel david deborah diana donna edward elizabeth emily emma eric fiona frank gary george hannah harry helen henry ian isabella jack jacob james
  jane jason jennifer jeremy jessica joan john jonathan joseph joshua julia julie karen kate katherine kathy keith kelly kenneth kevin kim laura lauren lawrence linda
  lisa louise lucy luke margaret maria marie martha martin mary matthew melissa michael michelle mike nancy natalie nathan nicholas nicole oliver olivia pamela
  patricia patrick paul peter philip rachel rebecca richard robert roger ronald ryan samantha samuel sandra sarah scott sean sharon simon sophia sophie stephanie
  stephen steven stuart susan teresa thomas timothy tom tony tracy vanessa veronica victoria vincent walter william zoe
`));

/** Also everyday words ("asha" is hope, "chandan" is sandalwood): a name only when capitalised. */
const CAPITAL_NAMES = new Set(list(`
  Aarti Aman Arti Asha Chandan Dev Diya Ganesh Jaya Jyoti Khushi Kiran Krishna Lakshmi Laxmi Maya Naina Pooja Puja Ram Roshni Sana Shiv Tara Uma Varsha
`));

/** Everyday words people capitalise, plus brands, places on the web, festivals and calendar words. */
const EVERYDAY = `
  i im ive ill id we were weve well you your yours he she it its they them their our my me us this that these those there here the a an and or but so if as at by for from in into
  of off on onto out over to up with without about after again all almost already also always any anyone anything are around ask available be because been before being below best
  better big both bring but call can cannot cant change check clear client clients come contact could customer customers day days dear deliver did do does doesnt doing done dont
  each easy either else end enough even every everybody everyone everything example extra fast few final finally find fine first follow four five six seven eight nine ten free
  full get getting give go going good got great guest guests guys had half happy has have having hello help hello hey hi his her how however hope if important include including
  instead is just keep kindly know last late later least left less let lets like little live long look looking looks lot lots love main make making many may maybe mark mean
  mine mixed month months more most mostly move much must name need needs never new next nice no nobody none not note nothing now number of ok okay old once one only open
  or order orders other others otherwise own parents patients pay people perhaps person phone plain plan plans please possible prefer probably put question questions quick
  quite ready really regarding regards same say see send sent several shall should show simple since single site small some somebody someone something soon sorry start started
  still stop such sure take talk team tell than thank thanks then thing things think third three through till time to today together tomorrow tonight too top total track try two
  type under unless until update us use using usually very visitors want wants was way week weeks welcome were what whatever when whenever where whether which while who whole whose
  why will wish work working works would write wrote yes yesterday yet
  app apps website websites webpage web page pages section tab button link links email emails gmail outlook text message messages mobile desktop online offline internet laptop tablet
  screen file files folder document documents attachment pdf excel word sheet sheets drive docs brief project budget deadline total subject date time details detail info information
  area areas practice policy privacy terms conditions refund returns shipping support help story mission vision products services courses classes events news offers offer sale
  bakery cafe restaurant salon gym clinic hospital school college shop store studio hotel spa agency company business firm office owner manager boss bride brides wedding birthday
  cake cakes coffee tea food bread flowers jewellery clothes shoes furniture photography yoga fitness dental law legal finance education travel property student students teacher
  teachers doctor doctors member members staff user users admin menu catalogue logo booking registration sir madam maam bhai bhaiya didi ji haan nahi aur hai mujhe humko chahiye
  monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december jan feb mar apr jun jul aug sep sept
  oct nov dec morning evening night afternoon weekend spring summer autumn winter monsoon
  diwali holi eid christmas navratri dussehra rakhi ramadan easter onam pongal ganpati new year valentine valentines
  google maps map whatsapp instagram insta facebook youtube twitter linkedin pinterest telegram snapchat tiktok zoom slack skype apple iphone ipad android ios windows microsoft
  chrome safari amazon flipkart myntra meesho etsy ebay netflix spotify airbnb uber ola swiggy zomato zepto blinkit nykaa shopify wordpress woocommerce wix squarespace webflow
  framer notion figma canva adobe photoshop illustrator mailchimp calendly analytics razorpay stripe paypal paytm phonepe gpay cashfree instamojo visa mastercard rupay godaddy
  hostinger bluehost namecheap vercel netlify aws cloudflare react nextjs html css javascript php python java helvetica arial poppins inter roboto playfair montserrat lato
  indian india american british european italian french chinese thai mexican japanese spanish german arabic urdu sanskrit malayalam odia assamese
`;

const words = new Set(list(EVERYDAY));
for (const group of [content, extras, features, look, money, pages, schedule, setup, shop, signoff]) {
  for (const value of Object.values(group)) {
    const phrases = Array.isArray(value) ? value : ((value as { words?: string[] }).words ?? []);
    for (const p of phrases) for (const w of String(p).split(/[^a-z0-9]+/i)) if (w) words.add(w.toLowerCase());
  }
}

/** A word we know is not a name, also as a plural and without apostrophes ("Let's", "Photos"). */
function everyday(word: string): boolean {
  const w = word.toLowerCase().replace(/['’]/g, "");
  if (w.length > 5 && /(?:ly|ity|ness|tion|sion|ment|ing)$/.test(w)) return true;
  return words.has(w) || words.has(w.replace(/e?s$/, "")) || words.has(w.replace(/s$/, ""));
}

const isFirstName = (w: string) => FIRST_NAMES.has(w.toLowerCase()) || CAPITAL_NAMES.has(w);

const WORD = "\\p{L}+(?:['’]\\p{Lu}\\p{L}+)?";
const CAPITALISED = "(?:\\p{Lu}['’]\\p{Lu}\\p{L}+|\\p{Lu}\\p{L}*\\p{Ll}\\p{L}*(?:['’]\\p{Lu}\\p{L}+)?)";
const RUN = new RegExp(`(?<![\\p{L}\\p{N}_])${CAPITALISED}(?:[ \\t]+${CAPITALISED})*(?![\\p{L}\\p{N}_])`, "gu");
const TITLE_BEFORE = /(?:(?<!\p{L})\p{Lu}|\b(?:mr|mrs|ms|dr|shri|smt|prof|adv)\b)\.?\s*$/iu;
const SENTENCE_START = /(?:^|[.!?\n•*]|\n\s*-)[\s"'“‘]*$/;
const ACTS_LIKE_A_PERSON = /^\s*[,:]|^(?:['’]s)?\s+(?:will|is|has|had|was|said|says|told|wants?|needs?|likes?|decides?|handles?|approves?|manages?|runs?|owns?|can|should|would|and I|from|here|ji|sir|bhai|madam)\b/i;
/** "my name is zubin": trusted in any case. */
const INTRODUCED = new RegExp(`\\b(?:my name is|my name'?s|name is|i am called|mera naam)\\s+(${WORD}(?:[ \\t]+${CAPITALISED})?)`, "giu");
/** "Pages: Home, Our Cakes" and "Practice Areas and Contact pages" name pages, not people. */
const PAGE_NAME = "\\p{Lu}[\\p{L}'’]*(?:[ \\t]\\p{Lu}[\\p{L}'’]*){0,3}";
const PAGE_LIST = new RegExp(
  `\\bpages?\\s*(?::|are\\b|like\\b|such as\\b)[^.!?\\n]*|(?<![\\p{L}'’])${PAGE_NAME}(?:(?:, and |, ?| and | ?& ?)${PAGE_NAME}){1,12} pages\\b`,
  "gu",
);

export interface FoundNames {
  /** Certainly a name: hide it however it is typed. */
  sure: string[];
  /** Probably a name: hide only this exact spelling, so "Cakes" does not hide every "cakes". */
  likely: string[];
}

export function findNames(text: string): FoundNames {
  const sure = new Set<string>();
  const likely = new Set<string>();
  for (const w of knownNamesIn(text)) sure.add(w);
  for (const m of text.matchAll(INTRODUCED)) for (const w of m[1].split(/\s+/)) if (!everyday(w)) sure.add(w);

  const lists = [...text.matchAll(PAGE_LIST)].map((m) => [m.index, m.index + m[0].length]);
  for (const line of text.matchAll(/[^\n]+/g)) {
    const all = (line[0].match(/\p{L}+/gu) ?? []).filter(everyday);
    // "We Need A Modern Website": capitals mean nothing in a line whose ordinary words are capitalised too
    const titled = all.length >= 4 && all.filter((w) => /^\p{Lu}/u.test(w)).length / all.length > 0.7;
    if (titled) continue;
    for (const run of line[0].matchAll(RUN)) {
      const at = line.index + run.index;
      if (lists.some(([from, to]) => at >= from && at < to)) continue;
      // cut the run at everyday words: "Please Vikram" is about Vikram
      let group: { w: string; start: number }[] = [];
      const flush = () => {
        if (!group.length) return;
        const start = group[0].start;
        const last = group[group.length - 1];
        const before = text.slice(Math.max(0, start - 12), start);
        const after = text.slice(last.start + last.w.length, last.start + last.w.length + 16);
        const opens = SENTENCE_START.test(before) && !TITLE_BEFORE.test(before);
        // the first word of a sentence is always capitalised, so it needs another sign
        if (!opens || group.length > 1 || ACTS_LIKE_A_PERSON.test(after)) for (const g of group) likely.add(g.w);
        group = [];
      };
      for (const m of run[0].matchAll(/\S+/g)) {
        if (everyday(m[0]) && !isFirstName(m[0])) flush();
        else group.push({ w: m[0], start: at + m.index });
      }
      flush();
    }
  }
  return { sure: [...sure], likely: [...likely].filter((w) => !sure.has(w)) };
}

/** Names from the built-in list only. Needs no context, so the server can use it as a second check. */
export function knownNamesIn(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(?<![\p{L}\p{N}_])\p{L}+(?![\p{L}\p{N}_])/gu)) if (isFirstName(m[0])) out.add(m[0]);
  return [...out];
}
