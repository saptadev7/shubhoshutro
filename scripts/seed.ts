import { sql } from "drizzle-orm";
import { getDb } from "../src/db";
import * as schema from "../src/db/schema";
import {
  connections,
  consentRecords,
  conversations,
  interests,
  locations,
  messages,
  notifications,
  profilePreferences,
  profiles,
  reports,
  shortlists,
  blocks,
  supportTickets,
  users,
  verifications,
} from "../src/db/schema";
import { LOCATION_SEED } from "../src/lib/domain/locations-data";
import { computeCompleteness } from "../src/lib/domain/matching";
import type {
  Diet,
  EducationLevel,
  EmploymentType,
  FamilyType,
  Gender,
  Habit,
  IncomeRange,
  MaritalStatus,
  SettlementTimeline,
} from "../src/lib/domain/constants";

const TABLES = [
  "admin_actions",
  "saved_searches",
  "support_tickets",
  "consent_records",
  "notifications",
  "verifications",
  "reports",
  "blocks",
  "hidden_profiles",
  "shortlists",
  "messages",
  "conversations",
  "connections",
  "interests",
  "manager_invites",
  "profile_managers",
  "profile_photos",
  "media_objects",
  "profile_preferences",
  "profiles",
  "otp_codes",
  "sessions",
  "locations",
  "users",
];

type PrefSeed = {
  minAge: number;
  maxAge: number;
  maritalStatuses: MaritalStatus[];
  educationLevels: EducationLevel[];
  occupations?: string[];
  preferredAreas: string[];
  settlementRequired?: boolean;
  dietPreferences?: Diet[];
  communityPreferences?: string[];
  familyExpectations: string;
  otherExpectations: string;
};

type ProfileSeed = {
  phone: string;
  displayName: string;
  fullName: string;
  dob: string;
  gender: Gender;
  heightCm: number;
  maritalStatus: MaritalStatus;
  community?: string;
  about: string;
  livesInKolkata: boolean;
  localityName?: string;
  currentCity?: string;
  settlementTimeline: SettlementTimeline;
  settlementAreas: string[];
  workLocation?: string;
  qualification: EducationLevel;
  institution: string;
  occupation: string;
  employer: string;
  employmentType: EmploymentType;
  incomeRange: IncomeRange;
  familyType: FamilyType;
  familyIntro: string;
  fatherOccupation: string;
  motherOccupation: string;
  siblings: string;
  familyLocation: string;
  diet: Diet;
  smoking: Habit;
  drinking: Habit;
  interests: string[];
  lifestyle: string;
  religiousPractices: string;
  status: "approved" | "pending";
  createdAtDaysAgo: number;
  lastActiveHoursAgo: number;
  prefs: PrefSeed;
};

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);

const PEOPLE: ProfileSeed[] = [
  {
    phone: "9830000001",
    displayName: "অনন্যা",
    fullName: "অনন্যা সেন",
    dob: "1998-03-12",
    gender: "female",
    heightCm: 160,
    maritalStatus: "never_married",
    community: "Kayastha",
    about:
      "কলকাতায় বড় হয়েছি, অর্থনীতি নিয়ে পড়াশোনা করে মানুষের সম্পদ বিভাগে কেরিয়ার গড়েছি। সপ্তাহান্তে নতুন রেসিপি চেষ্টা করা, বই পড়া আর ছোট ছোট ভ্রমণ আমার প্রিয়। পরিবার আমার কাছে সবচেয়ে গুরুত্বপূর্ণ—একজন সঙ্গী চাই, যিনি পেশাগত স্বপ্নকে সম্মান করবেন এবং একসঙ্গে সংসারের দায়িত্ব নেবেন।",
    livesInKolkata: true,
    localityName: "Salt Lake Sector II",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Salt Lake Sector II", "New Town Action Area I", "Ballygunge", "Jadavpur"],
    workLocation: "Salt Lake Sector V",
    qualification: "master",
    institution: "IIM Calcutta",
    occupation: "HR Business Partner",
    employer: "Banyan Tree Foods",
    employmentType: "private_job",
    incomeRange: "10_20l",
    familyType: "nuclear",
    familyIntro:
      "বাবা একটি বেসরকারি ব্যাঙ্ক থেকে অবসর নিয়েছেন, মা স্কুলশিক্ষিকা ছিলেন। ছোট ভাই ইঞ্জিনিয়ারিং পড়ছে। পরিবারটি ছোট, উষ্ণ এবং সিদ্ধান্তে সবসময় পাশে দাঁড়ায়।",
    fatherOccupation: "Retired bank manager",
    motherOccupation: "Retired school teacher",
    siblings: "One younger brother",
    familyLocation: "Salt Lake, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "occasionally",
    interests: ["রান্না", "বই পড়া", "ভ্রমণ", "আলোকচিত্রগ্রহণ"],
    lifestyle: "কাজ ও পরিবারের মধ্যে ভারসাম্য; বাইরে খাওয়া-দাওয়া এবং ঘরে বন্ধুদের আয়োজন দুটোই ভালো লাগে।",
    religiousPractices: "দুর্গাপুজো ও পারিবারিক নিয়ম মেনে চলি; সঙ্গীর কাছেও কেবল সম্মানটুকু আশা করি।",
    status: "approved",
    createdAtDaysAgo: 40,
    lastActiveHoursAgo: 1,
    prefs: {
      minAge: 27,
      maxAge: 34,
      maritalStatuses: ["never_married"],
      educationLevels: ["master", "professional"],
      occupations: [],
      preferredAreas: ["salt_lake", "new_town", "Ballygunge", "Jadavpur", "Howrah", "Behala"],
      settlementRequired: true,
      familyExpectations: "ছোট বা যৌথ—যেকোনো পরিবারই চলবে, যদি পারস্পরিক সম্মান ও স্বচ্ছতা থাকে।",
      otherExpectations: "কলকাতা বা বৃহত্তর কলকাতায় থেকে সংসার গড়তে চান এমন একজন সঙ্গী।",
    },
  },
  {
    phone: "9830000003",
    displayName: "রূপাঞ্জনা",
    fullName: "রূপাঞ্জনা ঘোষ",
    dob: "1999-01-22",
    gender: "female",
    heightCm: 158,
    maritalStatus: "never_married",
    about:
      "এখন বেঙ্গালুরুতে প্রোডাক্ট ডিজাইনার হিসেবে কাজ করছি। তবে আমার মন সবসময় কলকাতাতেই। বিয়ের পর পরিবারের কাছাকাছি ফিরে এসে দক্ষিণ কলকাতায় সংসার গড়তে চাই। শিল্প, পুরনো নকশা ও ভালো খাবার আমার দুর্বলতা।",
    livesInKolkata: false,
    localityName: undefined,
    currentCity: "Bengaluru",
    settlementTimeline: "after_marriage",
    settlementAreas: ["Behala", "New Alipore", "Ballygunge", "Salt Lake Sector V"],
    workLocation: "Bengaluru (remote-friendly)",
    qualification: "master",
    institution: "National Institute of Design",
    occupation: "Product Designer",
    employer: "Craftly Labs",
    employmentType: "private_job",
    incomeRange: "10_20l",
    familyType: "nuclear",
    familyIntro:
      "বাবার ব্যবসা, মা গৃহিণী। দিদি বিবাহিত এবং কলকাতাতেই থাকেন। পরিবারটি শিল্প ও সঙ্গীতপ্রেমী, আর সব সিদ্ধান্তে মেয়ের মতকে গুরুত্ব দেওয়া হয়।",
    fatherOccupation: "Small business owner",
    motherOccupation: "Homemaker",
    siblings: "One elder sister",
    familyLocation: "Behala, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "occasionally",
    interests: ["ডিজাইন", "শিল্পচর্চা", "ক্যাফে হন্টিং", "বাংলা চলচ্চিত্র"],
    lifestyle: "সকালে কাজ, সন্ধ্যায় হাঁটা আর বই। ব্যয় নিয়ে মিতব্যয়ী, তবে ভ্রমণ ও ভালো খাবারে খরচ করতে ভালোবাসি।",
    religiousPractices: "পুজো ও উৎসবে পরিবারের সঙ্গে থাকি; ধর্মীয় বিশ্বাসে সঙ্গীর সম্মান প্রত্যাশা করি।",
    status: "approved",
    createdAtDaysAgo: 26,
    lastActiveHoursAgo: 5,
    prefs: {
      minAge: 27,
      maxAge: 34,
      maritalStatuses: ["never_married"],
      educationLevels: ["master", "professional", "bachelor"],
      preferredAreas: ["Behala", "New Alipore", "Ballygunge", "Salt Lake Sector V", "Howrah"],
      settlementRequired: true,
      familyExpectations: "পরিবারের সঙ্গে ঘনিষ্ঠ সম্পর্ক রাখেন এমন সঙ্গী।",
      otherExpectations: "বেঙ্গালুরু থেকে কলকাতায় ফেরার পরিকল্পনায় আমার সঙ্গে একমত হতে হবে।",
    },
  },
  {
    phone: "9830000004",
    displayName: "সোহিনী",
    fullName: "সোহিনী দত্ত",
    dob: "1996-11-05",
    gender: "female",
    heightCm: 162,
    maritalStatus: "never_married",
    community: "Brahmin",
    about:
      "নিউ টাউনে থাকি, একটি কলেজে ইংরেজি সাহিত্য পড়াই। পড়ানোর পাশাপাশি ছোটদের নাটকের কর্মশালা করি। শান্ত, খোলামেলা পরিবেশে জীবনসঙ্গী খুঁজছি, যিনি কথায় ও কাজে ভরসা দিতে পারেন।",
    livesInKolkata: true,
    localityName: "New Town Action Area I",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["New Town Action Area I", "New Town Action Area II", "Salt Lake Sector III", "Ballygunge"],
    workLocation: "Rajarhat",
    qualification: "master",
    institution: "Jadavpur University",
    occupation: "Assistant Professor",
    employer: "Heritage College",
    employmentType: "academic",
    incomeRange: "5_10l",
    familyType: "joint",
    familyIntro:
      "যৌথ পরিবারে বড় হয়েছি—ঠাকুমা, বাবা-মা, কাকা-কাকিমা সবাই একসঙ্গে থাকেন। পরিবারে পড়াশোনা ও সংস্কৃতিকে খুব মূল্য দেওয়া হয়।",
    fatherOccupation: "Retired government officer",
    motherOccupation: "Homemaker",
    siblings: "One younger sister",
    familyLocation: "New Town, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["ইংরেজি সাহিত্য", "থিয়েটার", "উদ্যানপালন", "কবিতা"],
    lifestyle: "সাদাসিধে ও নিয়মিত জীবন। সপ্তাহে একদিন বইয়ের দোকান আর একদিন পরিবারের সঙ্গে সময়।",
    religiousPractices: "সরস্বতী পুজো ও পারিবারিক উৎসবগুলো পালন করি।",
    status: "approved",
    createdAtDaysAgo: 21,
    lastActiveHoursAgo: 9,
    prefs: {
      minAge: 28,
      maxAge: 36,
      maritalStatuses: ["never_married"],
      educationLevels: ["master", "professional", "doctorate"],
      occupations: ["engineer", "doctor", "professor", "teacher", "civil servant", "manager"],
      preferredAreas: ["new_town", "salt_lake", "Ballygunge", "Jadavpur"],
      settlementRequired: true,
      familyExpectations: "পরিবারের সঙ্গে সুন্দর সম্পর্ক রাখতে পারবেন এমন কেউ।",
      otherExpectations: "পড়াশোনা ও সৃজনশীল কাজকে গুরুত্ব দেবেন।",
    },
  },
  {
    phone: "9830000005",
    displayName: "ঋদ্ধিমা",
    fullName: "ঋদ্ধিমা বসু",
    dob: "2000-06-18",
    gender: "female",
    heightCm: 165,
    maritalStatus: "never_married",
    about:
      "স্থপতি হিসেবে একটি ছোট স্টুডিওতে কাজ করি। পুরনো বাড়ি, উঠোন আর আলো-হাওয়া নিয়ে কাজ করতে ভালোবাসি। বালিগঞ্জে পরিবারের সঙ্গে থাকি। সঙ্গী চাই, যিনি শহরকে ভালোবাসবেন এবং দুজনের আলাদা পেশাকেও সম্মান করবেন।",
    livesInKolkata: true,
    localityName: "Ballygunge",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Ballygunge", "Gariahat", "Alipore", "Salt Lake Sector I"],
    workLocation: "Ballygunge",
    qualification: "bachelor",
    institution: "Jadavpur University",
    occupation: "Architect",
    employer: "Studio Chhaya",
    employmentType: "private_job",
    incomeRange: "5_10l",
    familyType: "nuclear",
    familyIntro:
      "বাবা স্থপতি, মা শিল্পী। বাড়িতে সবসময় বই, নকশা আর গানের আড্ডা থাকে। বাবা-মা দুজনেই আমার স্বাধীনতাকে সম্মান করেন।",
    fatherOccupation: "Architect",
    motherOccupation: "Artist",
    siblings: "None",
    familyLocation: "Ballygunge, Kolkata",
    diet: "eggetarian",
    smoking: "never",
    drinking: "never",
    interests: ["স্থাপত্য", "জলরঙ", "পুরনো বাড়ি", "সাইকেল চালানো"],
    lifestyle: "সকালে সাইকেল, দিনে স্টুডিও, সন্ধ্যায় বন্ধুদের সঙ্গে আড্ডা। সরল ও খোলামেলা জীবন পছন্দ।",
    religiousPractices: "উৎসবে পরিবারের সঙ্গে থাকি, নিয়মিত আচার-অনুষ্ঠানে বিশেষ গুরুত্ব দিই না।",
    status: "approved",
    createdAtDaysAgo: 16,
    lastActiveHoursAgo: 14,
    prefs: {
      minAge: 26,
      maxAge: 33,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Ballygunge", "Gariahat", "Alipore", "Salt Lake Sector I", "New Town Action Area I"],
      settlementRequired: true,
      familyExpectations: "যে পরিবার মেয়ের পেশাকে গুরুত্ব দেয়।",
      otherExpectations: "শহরের ভেতরে থাকতে চাই; খুব ব্যস্ত চাকরির চেয়ে কাজ-জীবনের ভারসাম্য আমার কাছে জরুরি।",
    },
  },
  {
    phone: "9830000006",
    displayName: "পরমিতা",
    fullName: "পরমিতা দাস",
    dob: "1995-04-27",
    gender: "female",
    heightCm: 160,
    maritalStatus: "never_married",
    about:
      "শিবপুরের মেয়ে, পেশায় চিকিৎসক। হাসপাতালের ব্যস্ততার মধ্যেও পরিবারের জন্য সময় বের করি। গান শোনা, রান্না আর মাঝেমধ্যে দার্জিলিং ভ্রমণ আমার প্রিয়। এমন সঙ্গী চাই যিনি ব্যস্ত পেশাকে বুঝবেন।",
    livesInKolkata: true,
    localityName: "Shibpur",
    currentCity: "Howrah",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Shibpur", "Howrah", "Bally", "New Alipore", "Alipore"],
    workLocation: "Howrah",
    qualification: "professional",
    institution: "Calcutta Medical College",
    occupation: "Doctor (Internal Medicine)",
    employer: "Howrah Seva Hospital",
    employmentType: "professional_practice",
    incomeRange: "20_35l",
    familyType: "nuclear",
    familyIntro:
      "বাবা অবসরপ্রাপ্ত শিক্ষক, মা গৃহিণী। দাদু-ঠাকুমার কাছেই বড় হয়েছি, তাই পরিবারের সঙ্গে সম্পর্ক খুব গভীর।",
    fatherOccupation: "Retired teacher",
    motherOccupation: "Homemaker",
    siblings: "One elder brother",
    familyLocation: "Shibpur, Howrah",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["রবীন্দ্রসংগীত", "রান্না", "পাহাড় ভ্রমণ", "স্বাস্থ্য সচেতনতা"],
    lifestyle: "ডিউটির দিনে ব্যস্ত, ছুটির দিনে পরিবার ও বন্ধুদের সঙ্গে। স্বাস্থ্যকর খাওয়াদাওয়া ও ঘুমকে গুরুত্ব দিই।",
    religiousPractices: "দুর্গাপুজো ও কালীপুজো আমাদের পরিবারের বড় উৎসব।",
    status: "approved",
    createdAtDaysAgo: 12,
    lastActiveHoursAgo: 20,
    prefs: {
      minAge: 28,
      maxAge: 37,
      maritalStatuses: ["never_married"],
      educationLevels: ["professional", "master", "doctorate"],
      occupations: ["doctor", "engineer", "civil servant", "professor", "manager", "business"],
      preferredAreas: ["Howrah", "Shibpur", "New Alipore", "Alipore", "Ballygunge", "Salt Lake Sector III"],
      settlementRequired: true,
      familyExpectations: "পারিবারিক দায়িত্ব ভাগ করে নিতে রাজি কেউ।",
      otherExpectations: "হাওড়া ও দক্ষিণ কলকাতার মধ্যে যেকোনো একটি জায়গায় থাকতে পারি।",
    },
  },
  {
    phone: "9830000007",
    displayName: "দেবযানী",
    fullName: "দেবযানী মুখোপাধ্যায়",
    dob: "1998-12-03",
    gender: "female",
    heightCm: 155,
    maritalStatus: "never_married",
    about:
      "কোম্পানি সেক্রেটারি হিসেবে কাজ করি। লেক টাউনে বাবা-মায়ের সঙ্গে থাকি। নিরামিষ রান্না, ভ্রমণ আর পরিবারের আয়োজন আমার ভালো লাগে। স্থিতিশীল, দায়িত্বশীল ও হাসিখুশি সঙ্গী খুঁজছি।",
    livesInKolkata: true,
    localityName: "Lake Town",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Lake Town", "Bangur Avenue", "Salt Lake Sector III", "Dum Dum Park", "Kestopur"],
    workLocation: "Salt Lake Sector V",
    qualification: "professional",
    institution: "Institute of Company Secretaries of India",
    occupation: "Company Secretary",
    employer: "Meghna Textiles",
    employmentType: "private_job",
    incomeRange: "5_10l",
    familyType: "nuclear",
    familyIntro:
      "বাবা ছোট ব্যবসা করেন, মা গৃহিণী। পরিবারে দুজনেই শান্ত স্বভাবের। বিয়ের পরেও বাবা-মায়ের পাশে থাকতে চাই।",
    fatherOccupation: "Business",
    motherOccupation: "Homemaker",
    siblings: "None",
    familyLocation: "Lake Town, Kolkata",
    diet: "vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["রান্না", "গার্ডেনিং", "ভ্রমণ", "হিন্দি সিনেমা"],
    lifestyle: "নিয়মিত জীবনযাপন, সকালে বাগান করা আর ছুটির দিনে পরিবারের সঙ্গে বাইরে যাওয়া।",
    religiousPractices: "নিরামিষ রান্না ও পুজোয় অংশ নিতে ভালোবাসি; সঙ্গীও নিরামিষ খেতে পছন্দ করলে ভালো হয়।",
    status: "approved",
    createdAtDaysAgo: 9,
    lastActiveHoursAgo: 26,
    prefs: {
      minAge: 27,
      maxAge: 34,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Lake Town", "Bangur Avenue", "salt_lake", "Dum Dum Park", "Kestopur"],
      settlementRequired: true,
      dietPreferences: ["vegetarian", "eggetarian"],
      familyExpectations: "পরিবারের সঙ্গে মিলেমিশে থাকতে পারবেন এমন কেউ।",
      otherExpectations: "উত্তর কলকাতা বা সল্টলেকের কাছাকাছি থাকলে ভালো।",
    },
  },
  {
    phone: "9830000008",
    displayName: "তিতাস",
    fullName: "তিতাস চট্টোপাধ্যায়",
    dob: "1994-08-09",
    gender: "female",
    heightCm: 163,
    maritalStatus: "divorced",
    about:
      "ব্যাঙ্কের শাখা ব্যবস্থাপক হিসেবে ব্যারাকপুরে কাজ করি। একটি ছোট বিবাহজীবনের পর আবার নতুন করে শুরু করেছি। সৎ, শান্ত ও সম্মানজনক সম্পর্কেই আমার বিশ্বাস। বিয়ের পর কলকাতায় সরে আসতে রাজি।",
    livesInKolkata: true,
    localityName: "Barrackpore",
    currentCity: "Barrackpore",
    settlementTimeline: "within_1_year",
    settlementAreas: ["Barrackpore", "Dum Dum", "Lake Town", "Salt Lake Sector III", "New Town Action Area I"],
    workLocation: "Barrackpore",
    qualification: "master",
    institution: "University of Calcutta",
    occupation: "Branch Manager",
    employer: "Suraksha Bank",
    employmentType: "private_job",
    incomeRange: "10_20l",
    familyType: "nuclear",
    familyIntro:
      "বাবা-মায়ের সঙ্গে থাকি। তাঁরা দুজনেই চান আমি আবার একটি সুন্দর সংসার শুরু করি। পরিবারটি ছোট ও শান্ত।",
    fatherOccupation: "Retired railway employee",
    motherOccupation: "Homemaker",
    siblings: "One younger brother",
    familyLocation: "Barrackpore, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["বই পড়া", "বাগান", "রান্না", "সাইকেল"],
    lifestyle: "কাজ ও বাড়ির মধ্যে সরল জীবন। ঝগড়া নয়, শান্ত আলাপ ও পারস্পরিক ভরসাই আমার কাছেই সবচেয়ে জরুরি।",
    religiousPractices: "উৎসবে পরিবারের সঙ্গে থাকি, নিয়মিত পুজো করি।",
    status: "approved",
    createdAtDaysAgo: 7,
    lastActiveHoursAgo: 30,
    prefs: {
      minAge: 30,
      maxAge: 42,
      maritalStatuses: ["never_married", "divorced", "widowed"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Barrackpore", "Dum Dum", "Lake Town", "salt_lake", "new_town"],
      settlementRequired: true,
      familyExpectations: "আগের অভিজ্ঞতা বিচার না করে নতুন করে শুরু করার সাহস রাখেন এমন কেউ।",
      otherExpectations: "সৎ ও সংযত স্বভাবের সঙ্গী।",
    },
  },
  {
    phone: "9830000009",
    displayName: "লাবণী",
    fullName: "লাবণী রায়",
    dob: "2000-02-14",
    gender: "female",
    heightCm: 157,
    maritalStatus: "never_married",
    about:
      "গ্রাফিক ডিজাইনার হিসেবে একটি ছোট এজেন্সিতে কাজ করি। ঠাকুরপুকুরে পরিবারের সঙ্গে থাকি। ছবি তোলা, বাংলা গান আর পথের ধারের ফুচকা—এই তিনটে আমার প্রিয়।",
    livesInKolkata: true,
    localityName: "Thakurpukur",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Thakurpukur", "Behala", "New Alipore", "Tollygunge", "Garia"],
    workLocation: "Tollygunge",
    qualification: "bachelor",
    institution: "Rabindra Bharati University",
    occupation: "Graphic Designer",
    employer: "Blue Ant Media",
    employmentType: "private_job",
    incomeRange: "below_5l",
    familyType: "nuclear",
    familyIntro:
      "বাবা পেশায় গাড়িচালক ছিলেন, এখন অবসর নিয়েছেন। মা একটি শিশু-অঙ্গনে কাজ করেন। পরিবারটি সরল, ধর্মপ্রাণ ও পরিশ্রমী।",
    fatherOccupation: "Retired driver",
    motherOccupation: "Anganwadi worker",
    siblings: "One younger sister",
    familyLocation: "Thakurpukur, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["ডিজাইন", "ফটোগ্রাফি", "বাংলা গান", "রান্না"],
    lifestyle: "সকালে কাজ, সন্ধ্যায় পরিবার আর বন্ধুদের সঙ্গে আড্ডা। সাধারণ জীবনেই খুশি থাকতে পারি।",
    religiousPractices: "দুর্গাপুজো ও সরস্বতী পুজো আমাদের বাড়ির বড় উৎসব।",
    status: "approved",
    createdAtDaysAgo: 4,
    lastActiveHoursAgo: 6,
    prefs: {
      minAge: 26,
      maxAge: 33,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Thakurpukur", "Behala", "New Alipore", "Tollygunge", "Garia", "Jadavpur"],
      settlementRequired: true,
      familyExpectations: "পরিবারের প্রতি যত্নশীল ও দায়িত্ববান সঙ্গী।",
      otherExpectations: "দক্ষিণ কলকাতায় থাকলে ভালো।",
    },
  },
  {
    phone: "9830000010",
    displayName: "ইশান",
    fullName: "ইশান চট্টোপাধ্যায়",
    dob: "1995-05-16",
    gender: "male",
    heightCm: 175,
    maritalStatus: "never_married",
    community: "Brahmin",
    about:
      "ডেটা ইঞ্জিনিয়ার হিসেবে একটি প্রোডাক্ট কোম্পানিতে কাজ করি। বালিগঞ্জে পরিবারের সঙ্গে থাকি। সাইকেল চালানো, ফুটবল আর রবীন্দ্রসংগীত আমার প্রিয়। এমন একজন সঙ্গী চাই, যিনি নিজের কেরিয়ার ও পরিবার—দুটোকেই গুরুত্ব দেবেন এবং কলকাতাতেই সংসার গড়তে চান।",
    livesInKolkata: true,
    localityName: "Ballygunge",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Ballygunge", "Gariahat", "Salt Lake Sector V", "New Town Action Area I", "Jadavpur"],
    workLocation: "Salt Lake Sector V",
    qualification: "master",
    institution: "Jadavpur University",
    occupation: "Senior Data Engineer",
    employer: "Nabajiban Analytics",
    employmentType: "private_job",
    incomeRange: "20_35l",
    familyType: "nuclear",
    familyIntro:
      "বাবা ইঞ্জিনিয়ার, মা স্কুলশিক্ষিকা। পরিবারে পড়াশোনা ও গান—দুটোরই চল আছে। বাবা-মা দুজনেই চান আমি এমন সঙ্গী পাই, যাঁর সঙ্গে সংসার সুন্দর হয়।",
    fatherOccupation: "Engineer",
    motherOccupation: "School teacher",
    siblings: "One elder sister",
    familyLocation: "Ballygunge, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "occasionally",
    interests: ["সাইকেল চালানো", "ফুটবল", "রবীন্দ্রসংগীত", "টেকনোলজি"],
    lifestyle: "সপ্তাহে পাঁচ দিন অফিস, সপ্তাহান্তে সাইক্লিং বা পরিবারের সঙ্গে বাইরে খাওয়া।",
    religiousPractices: "দুর্গাপুজো ও পারিবারিক উৎসবে অংশ নিই; সঙ্গীর বিশ্বাসকে সম্মান করি।",
    status: "approved",
    createdAtDaysAgo: 35,
    lastActiveHoursAgo: 2,
    prefs: {
      minAge: 25,
      maxAge: 31,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      occupations: [],
      preferredAreas: ["south_kolkata", "salt_lake", "new_town", "Ballygunge", "Behala"],
      settlementRequired: true,
      familyExpectations: "পরিবারের সঙ্গে মিলেমিশে চলতে পারবেন এমন কেউ।",
      otherExpectations: "কলকাতায় থেকে সংসার গড়তে ইচ্ছুক।",
    },
  },
  {
    phone: "9830000011",
    displayName: "সপ্তর্ষি",
    fullName: "সপ্তর্ষি বন্দ্যোপাধ্যায়",
    dob: "1996-10-08",
    gender: "male",
    heightCm: 172,
    maritalStatus: "never_married",
    about:
      "চার্টার্ড অ্যাকাউন্ট্যান্ট হিসেবে একটি ফার্মে কাজ করি। নিউ টাউনে বাবা-মায়ের সঙ্গে থাকি। রান্না করতে ভালোবাসি, বিশেষ করে মাছের ঝোল আর পায়েস। বই, ভ্রমণ আর পরিবার—এই তিনটে আমার জীবন।",
    livesInKolkata: true,
    localityName: "New Town Action Area II",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["New Town Action Area II", "New Town Action Area I", "Salt Lake Sector III", "Dum Dum Park"],
    workLocation: "Salt Lake Sector V",
    qualification: "professional",
    institution: "Institute of Chartered Accountants of India",
    occupation: "Chartered Accountant",
    employer: "Basu & Associates",
    employmentType: "professional_practice",
    incomeRange: "10_20l",
    familyType: "nuclear",
    familyIntro:
      "বাবা অবসরপ্রাপ্ত ব্যাঙ্ক আধিকারিক, মা গৃহিণী। পরিবারটি শান্ত, একটু রক্ষণশীল, কিন্তু সন্তানদের ইচ্ছাকে সবসময় গুরুত্ব দেয়।",
    fatherOccupation: "Retired bank officer",
    motherOccupation: "Homemaker",
    siblings: "None",
    familyLocation: "New Town, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["রান্না", "বই পড়া", "ভ্রমণ", "গিটার"],
    lifestyle: "সকালে হাঁটা, দিনে কাজ, সন্ধ্যায় রান্না বা বই। বড় বিলাসের চেয়ে সুন্দর দৈনন্দিন জীবন আমার প্রিয়।",
    religiousPractices: "পুজো ও উৎসবে পরিবারের সঙ্গে থাকি; নিয়মিত ধ্যান করি।",
    status: "approved",
    createdAtDaysAgo: 30,
    lastActiveHoursAgo: 2,
    prefs: {
      minAge: 25,
      maxAge: 31,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["new_town", "salt_lake", "Dum Dum Park", "Lake Town", "Ballygunge"],
      settlementRequired: true,
      familyExpectations: "পরিবারকে গুরুত্ব দেন এবং নিজের মতামত স্বচ্ছভাবে জানাতে পারেন এমন সঙ্গী।",
      otherExpectations: "নিউ টাউন, সল্টলেক বা তার কাছাকাছি থাকলে ভালো।",
    },
  },
  {
    phone: "9830000012",
    displayName: "অরিন্দম",
    fullName: "অরিন্দম ভৌমিক",
    dob: "1994-02-20",
    gender: "male",
    heightCm: 170,
    maritalStatus: "never_married",
    about:
      "সিভিল ইঞ্জিনিয়ার হিসেবে হাওড়ায় একটি পরিকাঠামো সংস্থায় কাজ করি। শিবপুরে পরিবারের সঙ্গে থাকি। কাজের বাইরে ক্রিকেট, ছবি তোলা আর পাহাড়ে ঘোরা।",
    livesInKolkata: true,
    localityName: "Shibpur",
    currentCity: "Howrah",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Shibpur", "Howrah", "Bally", "New Alipore", "Behala"],
    workLocation: "Howrah",
    qualification: "bachelor",
    institution: "IIEST Shibpur",
    occupation: "Civil Engineer",
    employer: "Ganga Infra Projects",
    employmentType: "private_job",
    incomeRange: "10_20l",
    familyType: "joint",
    familyIntro:
      "যৌথ পরিবারের ছেলে। বাবা অবসরপ্রাপ্ত সরকারি কর্মী, মা গৃহিণী। পরিবারের সকলে মিলেমিশে থাকি, উৎসবে বাড়ি ভরে ওঠে।",
    fatherOccupation: "Retired government employee",
    motherOccupation: "Homemaker",
    siblings: "One younger sister",
    familyLocation: "Shibpur, Howrah",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "occasionally",
    interests: ["ক্রিকেট", "ফটোগ্রাফি", "পাহাড় ভ্রমণ", "গাড়ি"],
    lifestyle: "সকালে দৌড়, দিনে কাজ, সন্ধ্যায় পরিবার। মিতব্যয়ী, তবে ভ্রমণে খরচ করতে ভালোবাসি।",
    religiousPractices: "দুর্গাপুজো আমাদের পরিবারের সবচেয়ে বড় উৎসব।",
    status: "approved",
    createdAtDaysAgo: 24,
    lastActiveHoursAgo: 8,
    prefs: {
      minAge: 25,
      maxAge: 31,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Howrah", "Shibpur", "New Alipore", "Behala", "Ballygunge", "salt_lake"],
      settlementRequired: true,
      familyExpectations: "পরিবারের সঙ্গে সহজে মিশতে পারেন এমন কেউ।",
      otherExpectations: "হাওড়া বা দক্ষিণ কলকাতায় থাকতে রাজি।",
    },
  },
  {
    phone: "9830000013",
    displayName: "ঋষভ",
    fullName: "ঋষভ কর",
    dob: "1997-07-11",
    gender: "male",
    heightCm: 173,
    maritalStatus: "never_married",
    about:
      "সফটওয়্যার ডেভেলপার হিসেবে রিমোটে কাজ করি। লেক গার্ডেন্সে বাবা-মায়ের সঙ্গে থাকি। সিনেমা, ক্রিকেট আর নতুন রেসিপি—আমার অবসরের সঙ্গী।",
    livesInKolkata: true,
    localityName: "Lake Gardens",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Lake Gardens", "Dhakuria", "Jadavpur", "Tollygunge", "Ballygunge", "Salt Lake Sector V"],
    workLocation: "Remote",
    qualification: "bachelor",
    institution: "Heritage Institute of Technology",
    occupation: "Software Developer",
    employer: "Tidepool Tech",
    employmentType: "private_job",
    incomeRange: "10_20l",
    familyType: "nuclear",
    familyIntro:
      "বাবা একটি প্রকাশনা সংস্থায় কাজ করেন, মা গৃহিণী। পরিবারে বই ও সিনেমার চল আছে।",
    fatherOccupation: "Publishing professional",
    motherOccupation: "Homemaker",
    siblings: "None",
    familyLocation: "Lake Gardens, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "occasionally",
    interests: ["সিনেমা", "ক্রিকেট", "রান্না", "টেকনোলজি"],
    lifestyle: "নমনীয় কাজের সময়, সন্ধ্যায় পরিবার ও বন্ধুদের সঙ্গে সময়।",
    religiousPractices: "উৎসবে পরিবারের সঙ্গে থাকি।",
    status: "approved",
    createdAtDaysAgo: 18,
    lastActiveHoursAgo: 4,
    prefs: {
      minAge: 25,
      maxAge: 31,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["south_kolkata", "salt_lake", "new_town", "Dhakuria", "Jadavpur", "Ballygunge"],
      settlementRequired: true,
      familyExpectations: "পরিবারের সঙ্গে সুন্দর সম্পর্ক রাখতে পারবেন এমন কেউ।",
      otherExpectations: "দক্ষিণ কলকাতা বা সল্টলেকের কাছাকাছি থাকলে ভালো।",
    },
  },
  {
    phone: "9830000014",
    displayName: "দেবাঞ্জন",
    fullName: "দেবাঞ্জন সিনহা",
    dob: "1998-01-30",
    gender: "male",
    heightCm: 171,
    maritalStatus: "never_married",
    about:
      "ব্যাঙ্ক অফিসার হিসেবে ব্যারাকপুরে কাজ করি। পরিবারের সঙ্গে ব্যারাকপুরেই থাকি। লেখালেখি, বই পড়া আর রান্না—এই তিনটে আমার প্রিয়।",
    livesInKolkata: true,
    localityName: "Barrackpore",
    currentCity: "Barrackpore",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Barrackpore", "Dum Dum", "Lake Town", "Salt Lake Sector III", "New Town Action Area I"],
    workLocation: "Barrackpore",
    qualification: "master",
    institution: "University of Calcutta",
    occupation: "Bank Officer",
    employer: "Suraksha Bank",
    employmentType: "private_job",
    incomeRange: "5_10l",
    familyType: "nuclear",
    familyIntro:
      "বাবা অবসরপ্রাপ্ত শিক্ষক, মা গৃহিণী। পরিবারটি শান্ত ও পড়ুয়া।",
    fatherOccupation: "Retired teacher",
    motherOccupation: "Homemaker",
    siblings: "One elder sister",
    familyLocation: "Barrackpore, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["লেখালেখি", "বই পড়া", "রান্না", "গান"],
    lifestyle: "নিয়মিত অফিস, সন্ধ্যায় বই বা লেখা। সাদাসিধে জীবন পছন্দ।",
    religiousPractices: "পুজো ও উৎসবে পরিবারের সঙ্গে থাকি।",
    status: "approved",
    createdAtDaysAgo: 14,
    lastActiveHoursAgo: 28,
    prefs: {
      minAge: 24,
      maxAge: 30,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Barrackpore", "Dum Dum", "Lake Town", "salt_lake", "new_town"],
      settlementRequired: true,
      familyExpectations: "পরিবারকে গুরুত্ব দেন এমন কেউ।",
      otherExpectations: "উত্তর কলকাতা বা ব্যারাকপুরের কাছাকাছি থাকলে সুবিধা।",
    },
  },
  {
    phone: "9830000015",
    displayName: "অনির্বাণ",
    fullName: "অনির্বাণ সেনগুপ্ত",
    dob: "1992-09-19",
    gender: "male",
    heightCm: 178,
    maritalStatus: "never_married",
    community: "Baidya",
    about:
      "রেডিওলজিস্ট হিসেবে সল্টলেকের একটি ইমেজিং সেন্টারে কাজ করি। সল্টলেক সেক্টর III-এ থাকি। শান্ত স্বভাবের, বই ও শাস্ত্রীয় সংগীত প্রিয়।",
    livesInKolkata: true,
    localityName: "Salt Lake Sector III",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Salt Lake Sector III", "Salt Lake Sector II", "New Town Action Area I", "Ballygunge", "Lake Town"],
    workLocation: "Salt Lake Sector III",
    qualification: "professional",
    institution: "IPGMER Kolkata",
    occupation: "Consultant Radiologist",
    employer: "Salt Lake Imaging Centre",
    employmentType: "professional_practice",
    incomeRange: "35_50l",
    familyType: "nuclear",
    familyIntro:
      "বাবা চিকিৎসক ছিলেন, মা অধ্যাপিকা। পরিবারটি শিক্ষিত ও শান্ত। বাবা-মা দুজনেই আমার পেশাকে সম্মান করেন।",
    fatherOccupation: "Retired doctor",
    motherOccupation: "Retired professor",
    siblings: "One younger sister",
    familyLocation: "Salt Lake, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["বই পড়া", "শাস্ত্রীয় সংগীত", "ফটোগ্রাফি", "সাঁতার"],
    lifestyle: "সকালে সাঁতার, দিনে হাসপাতাল, সন্ধ্যায় বই বা সংগীত।",
    religiousPractices: "পারিবারিক পুজো ও উৎসবে অংশ নিই।",
    status: "approved",
    createdAtDaysAgo: 20,
    lastActiveHoursAgo: 36,
    prefs: {
      minAge: 26,
      maxAge: 33,
      maritalStatuses: ["never_married"],
      educationLevels: ["master", "professional", "doctorate"],
      preferredAreas: ["salt_lake", "new_town", "Ballygunge", "Jadavpur", "Lake Town"],
      settlementRequired: true,
      familyExpectations: "স্বাধীনভাবে নিজের মতামত দিতে পারেন এমন সঙ্গী।",
      otherExpectations: "সল্টলেক বা নিউ টাউনে থাকতে ইচ্ছুক।",
    },
  },
  {
    phone: "9830000016",
    displayName: "সৌমক",
    fullName: "সৌমক অধিকারী",
    dob: "1997-03-25",
    gender: "male",
    heightCm: 174,
    maritalStatus: "never_married",
    about:
      "যাদবপুর বিশ্ববিদ্যালয়ে গবেষণা করছি, বিষয় পরিবেশ বিজ্ঞান। পড়ানোর পাশাপাশি পাহাড়ে ট্রেকিং করতে ভালোবাসি। যাদবপুরে থাকি।",
    livesInKolkata: true,
    localityName: "Jadavpur",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Jadavpur", "Dhakuria", "Garia", "Tollygunge", "Ballygunge", "Santoshpur"],
    workLocation: "Jadavpur University",
    qualification: "master",
    institution: "Jadavpur University",
    occupation: "PhD Researcher (Environmental Science)",
    employer: "Jadavpur University",
    employmentType: "academic",
    incomeRange: "below_5l",
    familyType: "nuclear",
    familyIntro:
      "বাবা একটি সরকারি দপ্তরে কাজ করেন, মা গৃহিণী। পরিবারটি সরল ও শিক্ষাবান্ধব।",
    fatherOccupation: "Government employee",
    motherOccupation: "Homemaker",
    siblings: "One younger brother",
    familyLocation: "Jadavpur, Kolkata",
    diet: "vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["গবেষণা", "ট্রেকিং", "পরিবেশ", "বই পড়া"],
    lifestyle: "বিশ্ববিদ্যালয়কেন্দ্রিক জীবন, ছুটির দিনে ট্রেকিং বা সাইকেল।",
    religiousPractices: "উৎসবে পরিবারের সঙ্গে থাকি।",
    status: "approved",
    createdAtDaysAgo: 11,
    lastActiveHoursAgo: 18,
    prefs: {
      minAge: 25,
      maxAge: 31,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Jadavpur", "Dhakuria", "Garia", "Tollygunge", "Ballygunge", "Salt Lake Sector V"],
      settlementRequired: true,
      familyExpectations: "পড়াশোনা ও গবেষণাকে গুরুত্ব দেবেন এমন সঙ্গী।",
      otherExpectations: "দক্ষিণ কলকাতায় থাকতে ইচ্ছুক।",
    },
  },
  {
    phone: "9830000017",
    displayName: "উৎসব",
    fullName: "উৎসব প্রামাণিক",
    dob: "1993-12-12",
    gender: "male",
    heightCm: 168,
    maritalStatus: "never_married",
    about:
      "বেহালায় পরিবারের ইলেকট্রিক্যাল ব্যবসা দেখাশোনা করি। ব্যবসার পাশাপাশি স্থানীয় ক্লাবে সমাজসেবার কাজেও যুক্ত। পরিবারের সঙ্গে থাকি।",
    livesInKolkata: true,
    localityName: "Behala",
    currentCity: "Kolkata",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Behala", "Thakurpukur", "New Alipore", "Taratala", "Barisha", "Tollygunge"],
    workLocation: "Behala",
    qualification: "bachelor",
    institution: "University of Calcutta",
    occupation: "Business Owner",
    employer: "Pramanik Electricals",
    employmentType: "business",
    incomeRange: "10_20l",
    familyType: "joint",
    familyIntro:
      "যৌথ পরিবার। বাবা ব্যবসার প্রতিষ্ঠাতা, মা গৃহিণী। পরিবারে সবাই মিলেমিশে থাকি এবং উৎসবে বাড়ি ভরে যায়।",
    fatherOccupation: "Business",
    motherOccupation: "Homemaker",
    siblings: "One elder sister",
    familyLocation: "Behala, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "occasionally",
    interests: ["সমাজসেবা", "ক্রিকেট", "গাড়ি", "রান্না"],
    lifestyle: "সকালে দোকান, বিকেলে সমাজসেবা বা ক্রিকেট, রাতে পরিবারের সঙ্গে।",
    religiousPractices: "দুর্গাপুজোয় পাড়ার আয়োজনে সক্রিয়ভাবে থাকি।",
    status: "approved",
    createdAtDaysAgo: 6,
    lastActiveHoursAgo: 22,
    prefs: {
      minAge: 25,
      maxAge: 31,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Behala", "Thakurpukur", "New Alipore", "Taratala", "Barisha", "Tollygunge"],
      settlementRequired: true,
      familyExpectations: "যৌথ পরিবারে সবাইকে সঙ্গে নিয়ে চলতে পারবেন এমন কেউ।",
      otherExpectations: "দক্ষিণ-পশ্চিম কলকাতার কাছাকাছি থাকলে ভালো।",
    },
  },
  {
    phone: "9830000018",
    displayName: "অঙ্কিতা",
    fullName: "অঙ্কিতা ভট্টাচার্য",
    dob: "1999-07-07",
    gender: "female",
    heightCm: 156,
    maritalStatus: "never_married",
    about:
      "মধ্যমগ্রামের একটি উচ্চবিদ্যালয়ে বাংলা পড়াই। বই, গান আর ছোটদের সঙ্গে সময় কাটাতে ভালোবাসি। পরিবারের সঙ্গে থাকি।",
    livesInKolkata: true,
    localityName: "Madhyamgram",
    currentCity: "Madhyamgram",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Madhyamgram", "Barasat", "Dum Dum", "Lake Town", "New Town Action Area I"],
    workLocation: "Madhyamgram",
    qualification: "master",
    institution: "West Bengal State University",
    occupation: "School Teacher",
    employer: "Sunrise High School",
    employmentType: "academic",
    incomeRange: "below_5l",
    familyType: "nuclear",
    familyIntro:
      "বাবা ছোট মুদির দোকান চালান, মা গৃহিণী। পরিবারটি ধর্মপ্রাণ ও অতিথিপরায়ণ।",
    fatherOccupation: "Shop owner",
    motherOccupation: "Homemaker",
    siblings: "One younger brother",
    familyLocation: "Madhyamgram, Kolkata",
    diet: "vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["বাংলা সাহিত্য", "গান", "রান্না", "ছবি আঁকা"],
    lifestyle: "সকালে স্কুল, বিকেলে বই বা ছবি আঁকা, সন্ধ্যায় পরিবার।",
    religiousPractices: "সরস্বতী পুজো ও দুর্গাপুজো আমাদের প্রিয় উৎসব।",
    status: "pending",
    createdAtDaysAgo: 1,
    lastActiveHoursAgo: 3,
    prefs: {
      minAge: 27,
      maxAge: 34,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Madhyamgram", "Barasat", "Dum Dum", "Lake Town", "salt_lake", "new_town"],
      settlementRequired: true,
      familyExpectations: "পরিবারের সঙ্গে সুন্দর সম্পর্ক রাখতে পারবেন এমন কেউ।",
      otherExpectations: "উত্তর কলকাতা বা নিউ টাউনের কাছাকাছি থাকলে ভালো।",
    },
  },
  {
    phone: "9830000019",
    displayName: "সৌরভ",
    fullName: "সৌরভ হালদার",
    dob: "1996-06-01",
    gender: "male",
    heightCm: 172,
    maritalStatus: "never_married",
    about:
      "সরকারি চাকরি করি, বর্তমানে বারাসাতে পোস্টিং। বই পড়া আর ফুটবল দেখতে ভালোবাসি।",
    livesInKolkata: true,
    localityName: "Barasat",
    currentCity: "Barasat",
    settlementTimeline: "already_in_kolkata",
    settlementAreas: ["Barasat", "Madhyamgram", "Dum Dum", "Lake Town", "New Town Action Area I"],
    workLocation: "Barasat",
    qualification: "master",
    institution: "West Bengal State University",
    occupation: "Government Officer",
    employer: "Department of Posts",
    employmentType: "government_job",
    incomeRange: "5_10l",
    familyType: "nuclear",
    familyIntro:
      "বাবা একটি স্কুলে কাজ করেন, মা গৃহিণী। পরিবারটি শান্ত ও নিয়মিত।",
    fatherOccupation: "School staff",
    motherOccupation: "Homemaker",
    siblings: "One younger sister",
    familyLocation: "Barasat, Kolkata",
    diet: "non_vegetarian",
    smoking: "never",
    drinking: "never",
    interests: ["বই পড়া", "ফুটবল", "ভ্রমণ"],
    lifestyle: "অফিস ও পরিবারকে ঘিরে নিয়মিত জীবন।",
    religiousPractices: "উৎসবে পরিবারের সঙ্গে থাকি।",
    status: "pending",
    createdAtDaysAgo: 1,
    lastActiveHoursAgo: 10,
    prefs: {
      minAge: 24,
      maxAge: 30,
      maritalStatuses: ["never_married"],
      educationLevels: ["bachelor", "master", "professional"],
      preferredAreas: ["Barasat", "Madhyamgram", "Dum Dum", "Lake Town", "new_town"],
      settlementRequired: true,
      familyExpectations: "পরিবারকে গুরুত্ব দেন এমন কেউ।",
      otherExpectations: "উত্তর কলকাতার কাছাকাছি থাকলে ভালো।",
    },
  },
];

function assertDevDatabase() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("db:seed is for development only (refusing to run with NODE_ENV=production).");
  }
  const url = process.env.DATABASE_URL;
  if (url && !/(localhost|127\.0\.0\.1)/.test(url)) {
    throw new Error("db:seed is for development only (refusing to run against a remote database).");
  }
}

async function main() {
  assertDevDatabase();
  const reset = process.argv.includes("--reset");
  const db = await getDb();

  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0 && !reset) {
    console.log("Database already contains data. Run `pnpm db:seed -- --reset` to rebuild demo data.");
    return;
  }

  if (reset) {
    await db.execute(sql.raw(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(", ")} CASCADE`));
    console.log("Existing data cleared.");
  }

  const insertedLocations = await db
    .insert(locations)
    .values(LOCATION_SEED.map((loc) => ({ name: loc.name, nameBn: loc.nameBn, zone: loc.zone, district: loc.district, sortOrder: loc.sortOrder })))
    .returning({ id: locations.id, name: locations.name });

  const locationIdByName = new Map(insertedLocations.map((loc) => [loc.name, loc.id]));
  const resolveLocation = (name: string) => {
    const id = locationIdByName.get(name);
    if (!id) throw new Error(`Unknown seed location: ${name}`);
    return id;
  };
  const resolveAreas = (names: string[]) => {
    const ids = new Set<string>();
    for (const name of names) {
      // Bare zone keys are expanded to all localities in that zone for convenience.
      if (LOCATION_SEED.some((loc) => loc.zone === name)) {
        for (const loc of insertedLocations) {
          const seedLoc = LOCATION_SEED.find((item) => item.name === loc.name);
          if (seedLoc?.zone === name) ids.add(loc.id);
        }
      } else {
        ids.add(resolveLocation(name));
      }
    }
    return Array.from(ids);
  };

  async function createAdmin() {
    const [user] = await db
      .insert(users)
      .values({
        phone: "9000000000",
        phoneVerifiedAt: daysAgo(60),
        role: "admin",
        locale: "bn",
        createdAt: daysAgo(60),
      })
      .returning({ id: users.id });
    await db.insert(consentRecords).values([
      { userId: user.id, type: "terms", version: "2026-12-draft", grantedAt: daysAgo(60) },
      { userId: user.id, type: "privacy", version: "2026-12-draft", grantedAt: daysAgo(60) },
    ]);
    return user.id;
  }

  const adminId = await createAdmin();

  type Created = { profileId: string; userId: string; displayName: string };
  const created = new Map<string, Created>();

  for (const person of PEOPLE) {
    const createdAt = daysAgo(person.createdAtDaysAgo);
    const [user] = await db
      .insert(users)
      .values({
        phone: person.phone,
        phoneVerifiedAt: createdAt,
        role: "member",
        locale: "bn",
        createdAt,
        lastActiveAt: hoursAgo(person.lastActiveHoursAgo),
      })
      .returning({ id: users.id });

    const localityId = person.localityName ? resolveLocation(person.localityName) : null;
    const completeness = computeCompleteness({
      displayName: person.displayName,
      dateOfBirth: person.dob,
      gender: person.gender,
      heightCm: person.heightCm,
      maritalStatus: person.maritalStatus,
      about: person.about,
      livesInKolkata: person.livesInKolkata,
      currentLocalityId: localityId,
      willingToSettleInKolkata: person.livesInKolkata || person.settlementTimeline !== "exploring",
      settlementAreaIds: person.settlementAreas,
      qualification: person.qualification,
      institution: person.institution,
      occupation: person.occupation,
      employer: person.employer,
      familyType: person.familyType,
      familyIntro: person.familyIntro,
      diet: person.diet,
      interests: person.interests,
      photoCount: 0,
    });

    const [profile] = await db
      .insert(profiles)
      .values({
        userId: user.id,
        createdByUserId: user.id,
        displayName: person.displayName,
        fullName: person.fullName,
        dateOfBirth: person.dob,
        gender: person.gender,
        heightCm: person.heightCm,
        maritalStatus: person.maritalStatus,
        community: person.community ?? null,
        about: person.about,
        livesInKolkata: person.livesInKolkata,
        currentLocalityId: localityId,
        currentCity: person.currentCity ?? "Kolkata",
        willingToSettleInKolkata: person.livesInKolkata || person.settlementTimeline !== "exploring",
        settlementTimeline: person.settlementTimeline,
        settlementAreaIds: resolveAreas(person.settlementAreas),
        workLocation: person.workLocation ?? null,
        openToRelocateWithinKolkata: true,
        qualification: person.qualification,
        institution: person.institution,
        occupation: person.occupation,
        employer: person.employer,
        employmentType: person.employmentType,
        incomeRange: person.incomeRange,
        familyType: person.familyType,
        familyIntro: person.familyIntro,
        fatherOccupation: person.fatherOccupation,
        motherOccupation: person.motherOccupation,
        siblings: person.siblings,
        familyLocation: person.familyLocation,
        diet: person.diet,
        smoking: person.smoking,
        drinking: person.drinking,
        interests: person.interests,
        lifestyle: person.lifestyle,
        religiousPractices: person.religiousPractices,
        visibility: "visible",
        photoVisibility: "all",
        status: person.status,
        completeness,
        lastSettlementConfirmedAt: daysAgo(10),
        approvedAt: person.status === "approved" ? daysAgo(Math.max(1, person.createdAtDaysAgo - 2)) : null,
        lastActiveAt: hoursAgo(person.lastActiveHoursAgo),
        createdAt,
        updatedAt: createdAt,
      })
      .returning({ id: profiles.id });

    await db.insert(profilePreferences).values({
      profileId: profile.id,
      minAge: person.prefs.minAge,
      maxAge: person.prefs.maxAge,
      maritalStatuses: person.prefs.maritalStatuses,
      educationLevels: person.prefs.educationLevels,
      occupations: person.prefs.occupations ?? [],
      preferredAreaIds: resolveAreas(person.prefs.preferredAreas),
      settlementRequired: person.prefs.settlementRequired ?? true,
      dietPreferences: person.prefs.dietPreferences ?? [],
      communityPreferences: person.prefs.communityPreferences ?? [],
      familyExpectations: person.prefs.familyExpectations,
      otherExpectations: person.prefs.otherExpectations,
    });

    await db.insert(consentRecords).values([
      { userId: user.id, type: "terms", version: "2026-12-draft", grantedAt: createdAt },
      { userId: user.id, type: "privacy", version: "2026-12-draft", grantedAt: createdAt },
    ]);
    await db.insert(verifications).values({
      profileId: profile.id,
      type: "phone",
      status: "approved",
      method: "otp",
      reviewedAt: createdAt,
    });

    created.set(person.phone, { profileId: profile.id, userId: user.id, displayName: person.displayName });
  }

  const must = (phone: string): Created => {
    const entry = created.get(phone);
    if (!entry) throw new Error(`Missing seed profile ${phone}`);
    return entry;
  };

  // Interests, connections and conversations.
  const ananya = must("9830000001");
  const saptarshi = must("9830000011");
  const arindam = must("9830000012");
  const rishav = must("9830000013");
  const ishaan = must("9830000010");
  const rupanjana = must("9830000003");
  const somak = must("9830000016");

  const [acceptedInterest] = await db
    .insert(interests)
    .values({
      senderProfileId: ananya.profileId,
      receiverProfileId: saptarshi.profileId,
      note: "নমস্কার, আপনার প্রোফাইল পড়ে খুব ভালো লাগল। আমাদের দুজনেরই কলকাতাতেই সংসার গড়তে চাওয়া আর পরিবারকে গুরুত্ব দেওয়ার কথা মিলে গেল।",
      status: "accepted",
      createdAt: daysAgo(6),
      respondedAt: daysAgo(5),
    })
    .returning({ id: interests.id });

  const [connection] = await db
    .insert(connections)
    .values({
      profileAId: ananya.profileId,
      profileBId: saptarshi.profileId,
      interestId: acceptedInterest.id,
      status: "active",
      createdAt: daysAgo(5),
    })
    .returning({ id: connections.id });

  const [conversation] = await db
    .insert(conversations)
    .values({
      connectionId: connection.id,
      profileAId: ananya.profileId,
      profileBId: saptarshi.profileId,
      lastMessageAt: hoursAgo(2),
      createdAt: daysAgo(5),
    })
    .returning({ id: conversations.id });

  await db.insert(messages).values([
    {
      conversationId: conversation.id,
      senderProfileId: saptarshi.profileId,
      body: "নমস্কার অনন্যা, আপনার প্রোফাইল দেখে খুব ভালো লাগল। রান্না ও ভ্রমণ—দুটোই আমার খুব প্রিয়।",
      readAt: hoursAgo(26),
      createdAt: hoursAgo(30),
    },
    {
      conversationId: conversation.id,
      senderProfileId: ananya.profileId,
      body: "নমস্কার সপ্তর্ষি, ধন্যবাদ! সপ্তাহান্তে নতুন কিছু রান্না করতে ভালো লাগে। আপনি কি ছোট ছুটিতে ঘুরতে বেরোনোর শখ রাখেন?",
      readAt: hoursAgo(24),
      createdAt: hoursAgo(27),
    },
    {
      conversationId: conversation.id,
      senderProfileId: saptarshi.profileId,
      body: "অবশ্যই। শান্তিনিকেতন বা দিনহাটায় ছোট ছুটি দারুণ লাগে। আপনার প্রিয় জায়গা কোনটি?",
      createdAt: hoursAgo(2),
    },
  ]);

  await db.insert(interests).values([
    {
      senderProfileId: rishav.profileId,
      receiverProfileId: ananya.profileId,
      note: "নমস্কার অনন্যা, আপনার প্রোফাইলটি দেখে মনে হলো আমাদের দুজনের পছন্দ ও কলকাতায় থাকার পরিকল্পনা বেশ মিলে যায়। পরিচিত হতে চাই।",
      status: "pending",
      createdAt: hoursAgo(7),
    },
    {
      senderProfileId: arindam.profileId,
      receiverProfileId: ananya.profileId,
      note: "নমস্কার, আপনার লেখাটি পড়ে ভালো লাগল। হাওড়া ও দক্ষিণ কলকাতা—দুটো জায়গাতেই আমার কাজের সুযোগ আছে।",
      status: "pending",
      createdAt: daysAgo(2),
    },
    {
      senderProfileId: ananya.profileId,
      receiverProfileId: ishaan.profileId,
      note: "নমস্কার ইশান, আপনার প্রোফাইল পড়লাম। কলকাতাতেই সংসার গড়তে চাওয়া আর পরিবারকে গুরুত্ব দেওয়ার বিষয়গুলো খুব ভালো লাগল।",
      status: "pending",
      createdAt: daysAgo(1),
    },
    {
      senderProfileId: rupanjana.profileId,
      receiverProfileId: ishaan.profileId,
      note: "নমস্কার, আমি এখন বেঙ্গালুরুতে থাকি, তবে বিয়ের পর কলকাতাতেই ফিরতে চাই। আপনার প্রোফাইলটি ভালো লাগল।",
      status: "pending",
      createdAt: hoursAgo(12),
    },
    {
      senderProfileId: ananya.profileId,
      receiverProfileId: somak.profileId,
      note: "নমস্কার সৌমক, আপনার গবেষণা ও ট্রেকিংয়ের কথা পড়ে ভালো লাগল। পরিচিত হতে চাই।",
      status: "pending",
      createdAt: daysAgo(3),
    },
    {
      senderProfileId: must("9830000006").profileId,
      receiverProfileId: must("9830000015").profileId,
      note: "নমস্কার অনির্বাণ, আপনার শান্ত স্বভাবের পরিচয় পড়ে ভালো লাগল।",
      status: "pending",
      createdAt: daysAgo(2),
    },
  ]);

  await db.insert(shortlists).values([
    { profileId: ananya.profileId, targetProfileId: arindam.profileId },
    { profileId: ananya.profileId, targetProfileId: somak.profileId },
    { profileId: ananya.profileId, targetProfileId: must("9830000015").profileId },
    { profileId: ishaan.profileId, targetProfileId: must("9830000004").profileId },
    { profileId: saptarshi.profileId, targetProfileId: ananya.profileId },
  ]);

  await db.insert(notifications).values([
    {
      userId: ananya.userId,
      type: "interest_received",
      titleBn: "নতুন আগ্রহ",
      titleEn: "New interest",
      bodyBn: "ঋষভ কর আপনার প্রোফাইলে আগ্রহ প্রকাশ করেছেন।",
      bodyEn: "Rishav Kar expressed interest in your profile.",
      link: "/interests?tab=received",
      createdAt: hoursAgo(7),
    },
    {
      userId: ananya.userId,
      type: "interest_received",
      titleBn: "নতুন আগ্রহ",
      titleEn: "New interest",
      bodyBn: "অরিন্দম ভৌমিক আপনার প্রোফাইলে আগ্রহ প্রকাশ করেছেন।",
      bodyEn: "Arindam Bhowmick expressed interest in your profile.",
      link: "/interests?tab=received",
      createdAt: daysAgo(2),
    },
    {
      userId: ananya.userId,
      type: "new_message",
      titleBn: "নতুন বার্তা",
      titleEn: "New message",
      bodyBn: "সপ্তর্ষি বন্দ্যোপাধ্যায় আপনাকে একটি বার্তা পাঠিয়েছেন।",
      bodyEn: "Saptarshi Banerjee sent you a message.",
      link: `/messages/${conversation.id}`,
      createdAt: hoursAgo(2),
    },
    {
      userId: ananya.userId,
      type: "match",
      titleBn: "দুই পক্ষের সম্মতি!",
      titleEn: "It's a mutual connection!",
      bodyBn: "সপ্তর্ষি বন্দ্যোপাধ্যায়ের সঙ্গে আপনার আগ্রহ গৃহীত হয়েছে। এখন আপনি চ্যাট করতে পারেন।",
      bodyEn: "Saptarshi Banerjee accepted your interest. You can chat now.",
      link: `/messages/${conversation.id}`,
      readAt: hoursAgo(100),
      createdAt: daysAgo(5),
    },
    {
      userId: ishaan.userId,
      type: "interest_received",
      titleBn: "নতুন আগ্রহ",
      titleEn: "New interest",
      bodyBn: "অনন্যা সেন আপনার প্রোফাইলে আগ্রহ প্রকাশ করেছেন।",
      bodyEn: "Ananya Sen expressed interest in your profile.",
      link: "/interests?tab=received",
      createdAt: daysAgo(1),
    },
    {
      userId: ishaan.userId,
      type: "interest_received",
      titleBn: "নতুন আগ্রহ",
      titleEn: "New interest",
      bodyBn: "রূপাঞ্জনা ঘোষ আপনার প্রোফাইলে আগ্রহ প্রকাশ করেছেন।",
      bodyEn: "Rupanjana Ghosh expressed interest in your profile.",
      link: "/interests?tab=received",
      createdAt: hoursAgo(12),
    },
    {
      userId: saptarshi.userId,
      type: "new_message",
      titleBn: "নতুন বার্তা",
      titleEn: "New message",
      bodyBn: "অনন্যা সেন আপনাকে একটি বার্তা পাঠিয়েছেন।",
      bodyEn: "Ananya Sen sent you a message.",
      link: `/messages/${conversation.id}`,
      createdAt: hoursAgo(27),
    },
  ]);

  // A support ticket and a safety report so the admin queues are testable immediately.
  await db.insert(supportTickets).values({
    userId: saptarshi.userId,
    name: saptarshi.displayName,
    contact: "9830000011",
    category: "profile",
    subject: "Employer name spelling correction",
    message: "My employer name has a small spelling mistake. Could you help me correct it?",
    status: "open",
    createdAt: hoursAgo(18),
    updatedAt: hoursAgo(18),
  });

  const sourav = must("9830000019");
  await db.insert(reports).values({
    reporterUserId: rupanjana.userId,
    reporterProfileId: rupanjana.profileId,
    reportedProfileId: sourav.profileId,
    category: "fake_profile",
    details: "The profile photo looked like a stock image and the occupation details did not seem consistent.",
    status: "open",
    createdAt: hoursAgo(20),
  });
  await db.insert(blocks).values({
    blockerProfileId: rupanjana.profileId,
    blockedProfileId: sourav.profileId,
  });

  await db.insert(schema.adminActions).values({
    adminUserId: adminId,
    action: "seed_demo_data",
    targetType: "system",
    targetId: "seed",
    notes: "Demo dataset created for local testing. Synthetic profiles only.",
  });

  console.log(
    `Seeded ${PEOPLE.length} profiles, ${insertedLocations.length} localities, 1 demo conversation, interests, reports and support data.`,
  );
  console.log("Demo member: 9830000001 (Ananya) · Demo male member: 9830000011 (Saptarshi) · Admin: 9000000000");
  console.log("Demo admin: 9000000000");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
