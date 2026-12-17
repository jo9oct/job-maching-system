import { useCallback, useSyncExternalStore } from "react";
import { SOURCE_TRANSLATIONS } from "./languageCatalogs";
import type { LanguageCode, LanguageEntry } from "./languageTypes";

export type { LanguageCode } from "./languageTypes";

/**
 * Lightweight language preference store (frontend-only, persisted to localStorage)
 * plus a translation dictionary so switching the language actually changes
 * every visible UI string that is not backend/user generated content.
 */
export type LanguageOption = { code: LanguageCode; label: string; native: string; flag: string };

export const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English", native: "English", flag: "🇬🇧" },
  { code: "am", label: "Amharic", native: "አማርኛ", flag: "🇪🇹" },
  { code: "om", label: "Oromic", native: "Afaan Oromoo", flag: "🇪🇹" },
  { code: "ti", label: "Tigrinya", native: "ትግርኛ", flag: "🇪🇹" },
  { code: "so", label: "Somali", native: "Soomaali", flag: "🇸🇴" },
];

const STORAGE_KEY = "jm_language_v1";

type Entry = LanguageEntry;

/** key -> [en, am, om, ti, so] */
const TABLE: Record<string, Entry> = {
  "nav.home": ["Home", "መነሻ", "Mana", "መበገሲ", "Guriga"],
  "nav.dashboard": ["Dashboard", "ዳሽቦርድ", "Daashboordii", "ዳሽቦርድ", "Daashboodh"],
  "nav.matches": ["Matches", "ተዛማጆች", "Walsimsiisa", "ተዛመድቲ", "Isbarbardhigyada"],
  "nav.sessions": ["Sessions", "ክፍለ ጊዜዎች", "Yeroowwan", "ክፍለ ግዜታት", "Fadhiyada"],
  "nav.messages": ["Messages", "መልዕክቶች", "Ergaawwan", "መልእኽትታት", "Fariimaha"],
  "nav.notifications": ["Notifications", "ማሳወቂያዎች", "Beeksisawwan", "ሓበሬታታት", "Ogeysiisyada"],
  "nav.search": ["Search skills, people...", "ክህሎቶችን፣ ሰዎችን ይፈልጉ...", "Dandeettii, namoota barbaadi...", "ክእለታት፡ ሰባት ድለ...", "Raadi xirfado, dad..."],
  "nav.language": ["Language", "ቋንቋ", "Afaan", "ቋንቋ", "Luqadda"],
  "nav.profile": ["My Profile", "የእኔ መገለጫ", "Piroofaayilii koo", "መግለጺይ", "Astaantayda"],
  "nav.companyProfile": ["Company Profile", "የድርጅት መገለጫ", "Piroofaayilii Dhaabbataa", "መግለጺ ኩባንያ", "Bogga Shirkadda"],
  "nav.settings": ["Settings", "ቅንብሮች", "Qindaa'ina", "ቅንብራት", "Dejinta"],
  "nav.logout": ["Log out", "ውጣ", "Ba'i", "ውጻእ", "Ka bax"],
  "nav.jobs": ["Jobs", "ስራዎች", "Hojiiwwan", "ስራሓት", "Shaqooyinka"],

  "side.feed": ["Home Feed", "የመነሻ ገጽ", "Fuula Mana", "ገጽ መበገሲ", "Bogga Guriga"],
  "side.profile": ["My Profile", "የእኔ መገለጫ", "Piroofaayilii koo", "መግለጺይ", "Astaantayda"],
  "side.applications": ["Applications", "ማመልከቻዎች", "Iyyannoowwan", "ማመልከቻታት", "Codsiyada"],
  "side.savedPosts": ["Saved Posts", "የተቀመጡ ጽሑፎች", "Barreeffamoota kuufaman", "እተዓቀቡ ጽሑፋት", "Qoraalada la keydiyay"],
  "side.browseJobs": ["Browse Jobs", "ስራዎችን ይመልከቱ", "Hojiiwwan ilaali", "ስራሓት ርአ", "Fiiri shaqooyinka"],
  "side.network": ["My Network", "የእኔ አውታረ መረብ", "Networkii koo", "መርበበይ", "Shabakadayda"],
  "side.myJobs": ["My Jobs", "የእኔ ስራዎች", "Hojiiwwan koo", "ስራሓተይ", "Shaqooyinkayga"],
  "side.candidates": ["Candidates", "እጩዎች", "Kaadhimamtoota", "ሕጹያት", "Musharrixiinta"],
  "side.profileViews": ["Profile views", "የመገለጫ እይታዎች", "Ilaalcha piroofaayilii", "ምርአይ መግለጺ", "Daawashada astaanta"],
  "side.searchAppearances": ["Search appearances", "በፍለጋ መታየት", "Mul'ata barbaacha", "ኣብ ምድላይ ምቕልቓል", "Muuqaalka raadinta"],
  "side.vipTry": ["Try VIP free for 7 days", "VIP ለ7 ቀናት በነጻ ይሞክሩ", "VIP guyyaa 7 bilisaan yaali", "VIP ን7 መዓልቲ ብነጻ ፈትን", "Isku day VIP 7 maalmood oo bilaash"],
  "side.upgradeNow": ["Upgrade now →", "አሁን ያሻሽሉ →", "Amma fooyyessi →", "ሕጂ ኣመሓይሽ →", "Hadda cusboonaysii →"],
  "side.vipActive": ["GoldHire VIP active", "GoldHire VIP ንቁ ነው", "GoldHire VIP hojiirra", "GoldHire VIP ንጡፍ", "GoldHire VIP firfircoon"],
  "side.vipRenews": ["Renews monthly · all perks unlocked", "በየወሩ ይታደሳል · ሁሉም ጥቅሞች ተከፍተዋል", "Ji'aan haaromfama · faayidaan hundi banaadha", "ወርሓዊ ይሕደስ · ኩሉ ጥቕሚ ተኸፊቱ", "Bishii wuu cusboonaadaa · dhammaan faa'iidooyinka furan"],
  "side.newRequests": ["3 new connection requests this week", "በዚህ ሳምንት 3 አዲስ የግንኙነት ጥያቄዎች", "Torbee kana gaaffii walqunnamtii haaraa 3", "ኣብዚ ሰሙን 3 ሓደስቲ ሕቶ ርክብ", "Toddobaadkan 3 codsi xiriir oo cusub"],

  "common.viewAll": ["View all", "ሁሉንም ይመልከቱ", "Hunda ilaali", "ኩሉ ርአ", "Dhammaan fiiri"],
  "common.save": ["Save", "አስቀምጥ", "Kuusi", "ዓቅብ", "Keydi"],
  "common.saved": ["Saved", "ተቀምጧል", "Kuufame", "ተዓቂቡ", "La keydiyay"],
  "common.add": ["Add", "ጨምር", "Dabali", "ወስኽ", "Kudar"],
  "common.cancel": ["Cancel", "ሰርዝ", "Haqi", "ሰርዝ", "Jooji"],
  "common.edit": ["Edit profile", "መገለጫ አርትዕ", "Piroofaayilii gulaali", "መግለጺ ኣርትዕ", "Wax ka beddel astaanta"],
  "common.remove": ["Remove", "አስወግድ", "Haqi", "ኣወግድ", "Ka saar"],
  "common.none": ["Nothing here yet.", "እስካሁን ምንም የለም።", "Ammatti homaa hin jiru.", "ክሳብ ሕጂ ዋላ ሓደ የለን።", "Weli waxba ma jiraan."],

  "saved.title": ["Saved", "የተቀመጡ", "Kuufaman", "እተዓቀቡ", "La keydiyay"],
  "saved.posts": ["Posts", "ጽሑፎች", "Barreeffamoota", "ጽሑፋት", "Qoraalada"],
  "saved.jobs": ["Jobs", "ስራዎች", "Hojiiwwan", "ስራሓት", "Shaqooyinka"],

  // ---- Employee profile ----
  "profile.contact": ["Contact", "አግኙን", "Quunnami", "ተወከስ", "La xiriir"],
  "profile.completion": ["Profile completion", "የመገለጫ ሙሉነት", "Guutummaa piroofaayilii", "ምሉእነት መግለጺ", "Dhamaystirka astaanta"],
  "profile.uploadResume": ["Upload Resume", "ሲቪ ይጫኑ", "CV ol kaa'i", "CV ጽዓን", "Soo geli CV"],
  "profile.parsing": ["Parsing…", "በመተንተን ላይ…", "Xiinxalaa…", "ይትንትን ኣሎ…", "Falanqaynaya…"],
  "profile.openToWork": ["Open to work", "ለስራ ክፍት", "Hojiif banaa", "ንስራሕ ክፉት", "Diyaar u ah shaqo"],
  "profile.availableNow": ["Available immediately", "ወዲያውኑ ዝግጁ", "Battalumatti argama", "ብቕጽበት ድሉው", "Isla markiiba diyaar"],
  "profile.about": ["About", "ስለ እኔ", "Waa'ee", "ብዛዕባ", "Ku saabsan"],
  "profile.careerSummary": ["Career summary", "የሙያ ማጠቃለያ", "Cuunfaa ogummaa", "ጽማቕ ሞያ", "Kooban shaqo"],
  "profile.professional": ["Professional Information", "የሙያ መረጃ", "Odeeffannoo ogummaa", "ሞያዊ ሓበሬታ", "Macluumaadka shaqada"],
  "profile.department": ["Department", "ክፍል", "Kutaa", "ክፍሊ", "Waaxda"],
  "profile.employeeId": ["Employee ID", "የሰራተኛ መለያ", "Lakkoofsa hojjetaa", "መለለዪ ሰራሕተኛ", "Aqoonsiga shaqaalaha"],
  "profile.manager": ["Manager", "ኃላፊ", "Bulchaa", "ኣማሓዳሪ", "Maamulaha"],
  "profile.joining": ["Joining date", "የተቀላቀሉበት ቀን", "Guyyaa itti makame", "ዕለት ምጽንባር", "Taariikhda ku biirista"],
  "profile.employmentType": ["Employment type", "የቅጥር ዓይነት", "Gosa hojii", "ዓይነት ስራሕ", "Nooca shaqada"],
  "profile.workStatus": ["Work status", "የስራ ሁኔታ", "Haala hojii", "ኩነታት ስራሕ", "Xaaladda shaqada"],
  "profile.email": ["Email", "ኢሜይል", "Imeelii", "ኢመይል", "Iimayl"],
  "profile.phone": ["Phone", "ስልክ", "Bilbila", "ስልኪ", "Taleefan"],
  "profile.company": ["Company", "ኩባንያ", "Dhaabbata", "ትካል", "Shirkadda"],
  "profile.experience": ["Experience", "ልምድ", "Muuxannoo", "ተሞኩሮ", "Khibrada"],
  "profile.education": ["Education", "ትምህርት", "Barnoota", "ትምህርቲ", "Waxbarasho"],
  "profile.skills": ["Skills", "ክህሎቶች", "Dandeettiiwwan", "ክእለታት", "Xirfadaha"],
  "profile.certifications": ["Certifications", "ሰርተፊኬቶች", "Ragaalee", "ምስክር ወረቓቕቲ", "Shahaadooyinka"],
  "profile.projects": ["Projects", "ፕሮጀክቶች", "Piroojektoota", "ፕሮጀክትታት", "Mashaariicda"],
  "profile.achievements": ["Achievements", "ስኬቶች", "Milkaa'inoota", "ዓወታት", "Guulaha"],
  "profile.documents": ["Documents", "ሰነዶች", "Sanadoota", "ሰነዳት", "Dukumiintiyada"],
  "profile.languages": ["Languages", "ቋንቋዎች", "Afaanota", "ቋንቋታት", "Luqadaha"],
  "profile.interests": ["Interests", "ፍላጎቶች", "Fedhii", "ተገዳስነት", "Xiisaha"],
  "profile.activity": ["Activity", "እንቅስቃሴ", "Sochii", "ንጥፈት", "Dhaqdhaqaaqa"],
  "profile.addSkill": ["Add skill", "ክህሎት ጨምር", "Dandeettii dabali", "ክእለት ወስኽ", "Kudar xirfad"],
  "profile.addExperience": ["Add experience", "ልምድ ጨምር", "Muuxannoo dabali", "ተሞኩሮ ወስኽ", "Kudar khibrad"],
  "profile.addEducation": ["Add education", "ትምህርት ጨምር", "Barnoota dabali", "ትምህርቲ ወስኽ", "Kudar waxbarasho"],
  "profile.addCertification": ["Add certification", "ሰርተፊኬት ጨምር", "Ragaa dabali", "ምስክር ወረቐት ወስኽ", "Kudar shahaado"],
  "profile.addProject": ["Add project", "ፕሮጀክት ጨምር", "Piroojektii dabali", "ፕሮጀክት ወስኽ", "Kudar mashruuc"],
  "profile.addAchievement": ["Add achievement", "ስኬት ጨምር", "Milkaa'ina dabali", "ዓወት ወስኽ", "Kudar guul"],
  "profile.addDocument": ["Add document", "ሰነድ ጨምር", "Sanada dabali", "ሰነድ ወስኽ", "Kudar dukumiinti"],
  "profile.addInterest": ["Add interest", "ፍላጎት ጨምር", "Fedhii dabali", "ተገዳስነት ወስኽ", "Kudar xiise"],
  "profile.addLanguage": ["Add language", "ቋንቋ ጨምር", "Afaan dabali", "ቋንቋ ወስኽ", "Kudar luqad"],
  "profile.endorse": ["Endorse", "አረጋግጥ", "Deggeri", "ኣረጋግጽ", "Taageer"],
  "profile.level": ["Level", "ደረጃ", "Sadarkaa", "ደረጃ", "Heerka"],
  "profile.applicationsSent": ["Applications sent", "የተላኩ ማመልከቻዎች", "Iyyannoo ergaman", "እተላእኩ ማመልከቻታት", "Codsiyada la diray"],
  "profile.techUsed": ["Technologies used", "የተጠቀሙ ቴክኖሎጂዎች", "Teknoolojii itti fayyadaman", "ዝተጠቕመሉ ተክኖሎጂ", "Tignoolajiyada la isticmaalay"],
  "profile.editInfo": ["Edit info", "መረጃ አርትዕ", "Odeeffannoo gulaali", "ሓበሬታ ኣርትዕ", "Wax ka beddel macluumaadka"],
  "profile.postsShared": ["Posts shared", "የተጋሩ ጽሑፎች", "Barreeffamoota qoodaman", "ዝተማቕሉ ጽሑፋት", "Qoraalada la wadaagay"],
  "profile.commentsMade": ["Comments made", "የተሰጡ አስተያየቶች", "Yaadota kennaman", "እተዋህቡ ርእይቶታት", "Faallooyinka la sameeyay"],
  "profile.savedItems": ["Saved items", "የተቀመጡ እቃዎች", "Wantoota kuufaman", "እተዓቀቡ ነገራት", "Waxyaabaha la keydiyay"],
};

const CODES: LanguageCode[] = ["en", "am", "om", "ti", "so"];

const DICT: Record<LanguageCode, Record<string, string>> = CODES.reduce((acc, code, i) => {
  acc[code] = Object.fromEntries(Object.entries(TABLE).map(([k, v]) => [k, v[i]]));
  return acc;
}, {} as Record<LanguageCode, Record<string, string>>);

let current: LanguageCode = load();
const listeners = new Set<() => void>();

function load(): LanguageCode {
  if (typeof window === "undefined") return "en";
  try {
    const raw = localStorage.getItem(STORAGE_KEY) as LanguageCode | null;
    return raw && LANGUAGES.some((l) => l.code === raw) ? raw : "en";
  } catch {
    return "en";
  }
}

export function getLanguage(): LanguageCode {
  return current;
}

export function setLanguage(code: LanguageCode) {
  current = code;
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* ignore */
  }
  applyDocumentLanguage();
  listeners.forEach((l) => l());
}

export function translate(key: string, code: LanguageCode = current): string {
  const phraseTranslation = SOURCE_TRANSLATIONS[key]?.[CODES.indexOf(code)];
  return DICT[code]?.[key] ?? phraseTranslation ?? DICT.en[key] ?? key;
}

function applyDocumentLanguage() {
  if (typeof document === "undefined") return;
  document.documentElement.lang = current;
  document.title = translate("GoldHire — Find Your Next Opportunity");
  document
    .querySelector<HTMLMetaElement>('meta[name="description"]')
    ?.setAttribute(
      "content",
      translate("GoldHire connects candidates and employers through skill-first job matching and career tools."),
    );
}

applyDocumentLanguage();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useLanguage() {
  const code = useSyncExternalStore(subscribe, getLanguage, () => "en" as LanguageCode);
  const option = LANGUAGES.find((l) => l.code === code) || LANGUAGES[0];
  const t = useCallback((key: string) => translate(key, code), [code]);
  return { code, option, setLanguage, t };
}

export function useT() {
  return useLanguage().t;
}
