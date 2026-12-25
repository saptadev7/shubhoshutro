import type { Locale } from "@/lib/domain/constants";

export const LEGAL_SLUGS = ["terms", "privacy", "guidelines"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

type LegalSection = { heading: string; paragraphs: string[]; bullets?: string[] };
type LegalDoc = { title: string; intro: string; sections: LegalSection[] };

const content: Record<LegalSlug, Record<Locale, LegalDoc>> = {
  terms: {
    bn: {
      title: "ব্যবহারের শর্তাবলি",
      intro:
        "শুভসূত্র (Shubhoshutro) ব্যবহার করার আগে এই শর্তাবলি মনোযোগ দিয়ে পড়ুন। শুভসূত্র একটি বিবাহ-উদ্দেশ্যকেন্দ্রিক ম্যাট্রিমোনিয়াল প্ল্যাটফর্ম — এটি ডেটিং বা সাধারণ সোশ্যাল নেটওয়ার্কিং পরিষেবা নয়।",
      sections: [
        {
          heading: "১. যোগ্যতা ও অ্যাকাউন্ট",
          paragraphs: [
            "শুভসূত্র ব্যবহার করতে হলে আপনাকে হিন্দু বাঙালি প্রাপ্তবয়স্ক হতে হবে এবং বৈধ বিবাহের উদ্দেশ্য থাকতে হবে। পুরুষদের বয়স কমপক্ষে ২১ বছর এবং মহিলাদের কমপক্ষে ১৮ বছর হতে হবে।",
            "অ্যাকাউন্টটি প্রোফাইলের মালিকের নিজের হতে হবে এবং নিজের মোবাইল নম্বর দিয়ে OTP যাচাই করতে হবে। পরিবারের সদস্যরা মালিকের সম্মতিতে প্রোফাইল সম্পাদনা বা শর্টলিস্ট করার জন্য যুক্ত হতে পারেন, তবে আগ্রহ পাঠানো, গ্রহণ করা বা চ্যাট করা কেবল প্রোফাইল মালিকের অধিকার।",
          ],
          bullets: [
            "একজন ব্যক্তি একটি বৈধ প্রোফাইল রাখবেন; ভুয়ো বা প্রতারণামূলক একাধিক অ্যাকাউন্ট নিষিদ্ধ।",
            "আপনার দেওয়া সমস্ত তথ্য সত্য, হালনাগাদ ও আপনার নিজের হতে হবে।",
            "আপনার অ্যাকাউন্ট ও ডিভাইসের নিরাপত্তার দায়িত্ব আপনার।",
          ],
        },
        {
          heading: "২. প্রোফাইল পর্যালোচনা ও প্রকাশনা",
          paragraphs: [
            "প্রোফাইল ও আপলোড করা ছবি আমাদের মডারেশন টিম মানুষের মাধ্যমে পর্যালোচনার পরেই সদস্যদের কাছে দৃশ্যমান হয়। আমরা যেকোনো প্রোফাইল বা ছবি কারণ উল্লেখ করে প্রত্যাখ্যান, পরিবর্তনের অনুরোধ বা স্থগিত করতে পারি।",
            "শুভসূত্র শুধু মোবাইল নম্বর (OTP) এবং আপলোড করা ছবির পর্যালোচনা যাচাই করে। আয়, শিক্ষা, পেশা, পরিচয় বা পারিবারিক তথ্যের স্বতন্ত্র যাচাই আমরা করি না এবং সেই সম্পর্কে কোনো গ্যারান্টি দিই না।",
          ],
        },
        {
          heading: "৩. আচরণ ও নিষিদ্ধ কাজ",
          paragraphs: ["সদস্যদের সম্মানজনক আচরণ প্রত্যাশিত। নিচের কাজগুলো ব্যবহার নিষিদ্ধ করার কারণ হতে পারে:"],
          bullets: [
            "হয়রানি, হুমকি, ঘৃণামূলক মন্তব্য বা যৌনতামূলক বার্তা পাঠানো।",
            "টাকা, উপহার, বিনিয়োগ, ক্রিপ্টোকারেন্সি বা আর্থিক তথ্য চাওয়া বা প্রতারণা করা।",
            "অন্যের ছবি, পরিচয় বা ব্যক্তিগত তথ্য অনুমতি ছাড়া ব্যবহার করা।",
            "OTP, পাসওয়ার্ড বা ব্যাংক তথ্য চাওয়া; শুভসূত্রের কর্মী কখনও ফোন করে এগুলো চান না।",
            "বিজ্ঞাপন, দালালি, ম্যাচমেকিং ব্যবসা বা অপ্রাসঙ্গিক প্রচার।",
          ],
        },
        {
          heading: "৪. বিনামূল্যের পরিষেবা (লঞ্চ পর্যায়)",
          paragraphs: [
            "লঞ্চের সময় প্রোফাইল তৈরি, ডিসকভারি, আগ্রহ, পারস্পরিক সম্মতির পর চ্যাট, যাচাই ও প্রাইভেসি নিয়ন্ত্রণ সম্পূর্ণ বিনামূল্যে। বর্তমানে কোনো পেইড সদস্যপদ, বুস্ট, যোগাযোগ আনলক বা পেমেন্ট গেটওয়ে নেই। ভবিষ্যতে পেইড সুবিধা চালু হলে আগে স্পষ্টভাবে জানানো হবে এবং বর্তমান বিনামূল্যের সুবিধাগুলো পেইড করা হবে না।",
          ],
        },
        {
          heading: "৫. নিরাপত্তা, রিপোর্ট ও অ্যাকাউন্ট বন্ধ",
          paragraphs: [
            "যেকোনো প্রোফাইল বা কথোপকথন থেকে আপনি রিপোর্ট, ব্লক বা আনম্যাচ করতে পারেন। রিপোর্ট করলে সেই সদস্য আপনার জন্য স্বয়ংক্রিয়ভাবে ব্লক হন এবং আমাদের টিম বিষয়টি পর্যালোচনা করে।",
            "আপনি যেকোনো সময় প্রোফাইল পজ করতে বা অ্যাকাউন্ট মুছে ফেলার অনুরোধ করতে পারেন। নিরাপত্তা ও আইনি বাধ্যবাধকতার প্রয়োজনে সীমিত রেকর্ড সংরক্ষিত থাকতে পারে।",
          ],
        },
        {
          heading: "৬. দায়সীমা",
          paragraphs: [
            "শুভসূত্র সদস্যদের পরিচয় করিয়ে দেওয়ার প্ল্যাটফর্ম; কোনো বিবাহ বা সম্পর্কের সফলতার গ্যারান্টি এটি দেয় না। অন্য সদস্যের সঙ্গে যোগাযোগ, সাক্ষাৎ বা কোনো লেনদেনের সিদ্ধান্ত আপনার নিজের বিবেচনা ও ঝুঁকিতে। প্রথম সাক্ষাৎ সর্বদা নিরাপদ, প্রকাশ্য স্থানে করুন।",
          ],
        },
        {
          heading: "৭. পরিবর্তন ও যোগাযোগ",
          paragraphs: [
            "এই শর্তাবলি সময়ে সময়ে হালনাগাদ হতে পারে। গুরুত্বপূর্ণ পরিবর্তনের ক্ষেত্রে অ্যাপে বা নিবন্ধিত মোবাইল নম্বরে জানানো হবে। শর্তাবলি সংক্রান্ত প্রশ্নের জন্য সহায়তা ও নিরাপত্তা পাতার মাধ্যমে যোগাযোগ করুন।",
          ],
        },
      ],
    },
    en: {
      title: "Terms of Use",
      intro:
        "Please read these terms carefully before using Shubhoshutro. Shubhoshutro is a matrimony-focused platform for adults who intend to marry — it is not a dating app or a general social network.",
      sections: [
        {
          heading: "1. Eligibility and accounts",
          paragraphs: [
            "You must be a Hindu Bengali adult intending to marry to use Shubhoshutro. Men must be at least 21 years old and women at least 18 years old.",
            "The account must belong to the adult whose profile it is, verified with their own mobile number via OTP. Family members may join with the owner's consent to help edit the profile or shortlist matches; sending or accepting interests and chatting always remain the profile owner's alone.",
          ],
          bullets: [
            "One genuine profile per person; fake or duplicate accounts are not allowed.",
            "All information you provide must be true, current and your own.",
            "You are responsible for keeping your account and device secure.",
          ],
        },
        {
          heading: "2. Profile review and publication",
          paragraphs: [
            "Profiles and uploaded photos become visible to members only after review by our moderation team. We may decline, request changes to, or suspend any profile or photo with a reason.",
            "Shubhoshutro verifies only the mobile number (OTP) and reviews uploaded photos. We do not independently verify income, education, profession, identity or family details and make no guarantee about them.",
          ],
        },
        {
          heading: "3. Conduct and prohibited activity",
          paragraphs: ["Respectful behaviour is expected from every member. The following may lead to action against your account:"],
          bullets: [
            "Harassment, threats, hateful comments or sexual messages.",
            "Requesting money, gifts, investments, cryptocurrency or financial details, or defrauding anyone.",
            "Using another person's photos, identity or personal information without permission.",
            "Asking for OTPs, passwords or bank details; Shubhoshutro staff will never call to ask for these.",
            "Advertising, brokerage, matchmaking businesses or unrelated promotion.",
          ],
        },
        {
          heading: "4. Free service during launch",
          paragraphs: [
            "During launch, profile creation, discovery, interests, chat after mutual consent, verification and privacy controls are free. There is currently no paid membership, boost, contact unlock or payment gateway. If paid features are introduced later, we will say so clearly in advance, and features that are free today will not be moved behind a paywall.",
          ],
        },
        {
          heading: "5. Safety, reports and account closure",
          paragraphs: [
            "You can report, block or unmatch from any profile or conversation. Reporting automatically blocks that member for you, and our team reviews the report.",
            "You may pause your profile at any time or ask for your account to be deleted. Limited records may be retained where required for safety and legal obligations.",
          ],
        },
        {
          heading: "6. Limits of responsibility",
          paragraphs: [
            "Shubhoshutro introduces members to one another; it does not guarantee a marriage or a successful relationship. Decisions to communicate, meet or transact with another member are yours and at your own risk. Always meet first in a safe, public place.",
          ],
        },
        {
          heading: "7. Changes and contact",
          paragraphs: [
            "These terms may be updated from time to time. We will notify you in the app or on your registered mobile number for material changes. For questions about these terms, contact us through Help & safety.",
          ],
        },
      ],
    },
  },
  privacy: {
    bn: {
      title: "প্রাইভেসি নীতি",
      intro:
        "আপনার ব্যক্তিগত তথ্য আমাদের কাছে অত্যন্ত সংবেদনশীল। এই নীতিতে আমরা কী তথ্য সংগ্রহ করি, কেন করি, কীভাবে সুরক্ষিত রাখি এবং আপনার কী অধিকার আছে তা সহজ ভাষায় জানানো হয়েছে।",
      sections: [
        {
          heading: "১. আমরা যে তথ্য সংগ্রহ করি",
          paragraphs: ["পরিষেবা দেওয়ার জন্য আমরা নিম্নলিখিত শ্রেণির তথ্য সংগ্রহ করি:"],
          bullets: [
            "অ্যাকাউন্ট ও যাচাই: মোবাইল নম্বর, ইমেইল ঠিকানা (ইমেইল OTP বা Google সাইন-ইন ব্যবহার করলে), OTP যাচাইয়ের সময় ও সেশন তথ্য।",
            "প্রোফাইল: নাম (প্রকাশ্য ডিসপ্লে নাম ও গোপন পূর্ণ নাম), জন্মতারিখ (গোপন), লিঙ্গ, উচ্চতা, বৈবাহিক অবস্থা, সম্প্রদায়, শিক্ষা, পেশা, পারিবারিক বিবরণ, lifestyle ও আগ্রহ।",
            "কলকাতা সেটেলমেন্ট: বর্তমান এলাকা/শহর, ভবিষ্যতের পছন্দের এলাকা, সময়সূচি ও পুনঃনিশ্চিতকরণের তারিখ।",
            "ছবি: আপনার আপলোড করা ছবি, যা স্বয়ংক্রিয় নিরাপত্তা যাচাই ও মডারেশন পর্যালোচনার পর অনুমোদিত হলে তবেই অন্য সদস্যদের দেখা যায়।",
            "কার্যকলাপ: আগ্রহ, শর্টলিস্ট, পারস্পরিক সম্মতির পর চ্যাট বার্তা, রিপোর্ট, ব্লক ও নিরাপত্তা-সংক্রান্ত ফ্ল্যাগ।",
            "সহায়তা: আপনার পাঠানো অনুরোধ ও যোগাযোগের নম্বর; পরিবার-প্রবেশাধিকার থাকলে সম্মতির রেকর্ড।",
          ],
        },
        {
          heading: "২. কী publicly দেখা যায় না",
          paragraphs: [
            "আপনার পূর্ণ নাম, সঠিক জন্মতারিখ (শুধু বয়স দেখা যায়), মোবাইল নম্বর, শিক্ষাপ্রতিষ্ঠানের গোপন বিবরণ এবং আপনি আলাদা করে শেয়ার না করা যোগাযোগের তথ্য অন্য সদস্যদের দেখানো হয় না। সম্মতির পর চ্যাটে আপনি নিজে থেকে নম্বর শেয়ার করলে কেবল সেই কথোপকথনে তা দেখা যায়।",
          ],
        },
        {
          heading: "৩. তথ্যের ব্যবহার",
          paragraphs: ["আমরা তথ্য ব্যবহার করি প্রোফাইল তৈরি ও প্রদর্শন, উভয় পক্ষের পছন্দ অনুযায়ী প্রস্তাব সাজানো, আগ্রহ ও চ্যাট পরিচালনা, নিরাপত্তা ও প্রতারণা প্রতিরোধ, মডারেশন, সহায়তা এবং আইনি বাধ্যবাধকতা পালনের জন্য। আমরা আপনার প্রোফাইল বা ছবি বিজ্ঞাপনের জন্য তৃতীয় পক্ষের কাছে বিক্রি করি না।"],
        },
        {
          heading: "৪. কার সঙ্গে তথ্য শেয়ার হয়",
          paragraphs: [
            "অনুমোদিত সদস্যদের সঙ্গে কেবল আপনার প্রোফাইলের প্রকাশ্য অংশ এবং আপনার প্রাইভেসি সেটিং অনুযায়ী ছবি শেয়ার হয়। আপনার বেছে নেওয়া পরিবার-ম্যানেজার প্রোফাইল ও শর্টলিস্ট দেখতে পারেন, তবে চ্যাট বা আগ্রহের অ্যাক্সেস পান না।",
            "আমরা OTP পাঠানোর জন্য ভারতের SMS প্রদানকারী (MSG91 / 2Factor / Twilio), ইমেইল OTP-র জন্য Resend, ছবি নিরাপত্তা যাচাইয়ের জন্য Google Cloud Vision এবং PostgreSQL ডেটাবেস ও হোস্টিং সেবাদাতাদের ব্যবহার করি। আইনি অনুরোধ বা গুরুতর নিরাপত্তা ঝুঁকির ক্ষেত্রে আইন অনুযায়ী তথ্য দেওয়া হতে পারে।",
          ],
        },
        {
          heading: "৫. নিরাপত্তা ও ধারণকাল",
          paragraphs: [
            "পাসওয়ার্ডের বদলে OTP, এনক্রিপ্টেড সেশন কুকি, অ্যাক্সেস নিয়ন্ত্রণ ও ছবির জন্য অনুমোদিত-প্রবেশ সার্ভার ব্যবহার করা হয়। ছবি কখনও সর্বজনীন ওয়েব ঠিকানায় রাখা হয় না।",
            "সক্রিয় অ্যাকাউন্টের তথ্য পরিষেবা দেওয়ার জন্য রাখা হয়। অ্যাকাউন্ট মুছে ফেললে শনাক্তকারী প্রোফাইল তথ্য, ছবি ও সেশন মুছে ফেলা হয়; প্রতারণা প্রতিরোধ ও আইনি প্রয়োজনে রিপোর্টের অ-শনাক্তকারী রেকর্ড সীমিত সময় রাখা হতে পারে।",
          ],
        },
        {
          heading: "৬. আপনার অধিকার",
          paragraphs: [
            "আপনি যেকোনো সময় আপনার প্রোফাইল সম্পাদনা, প্রাইভেসি সেটিং পরিবর্তন, প্রোফাইল পজ, ডেটা ডাউনলোড, পরিবার-প্রবেশাধিকার প্রত্যাহার এবং অ্যাকাউন্ট মুছে ফেলার অনুরোধ করতে পারেন। তথ্যের কপি, সংশোধন বা অভিযোগের জন্য সহায়তা ও নিরাপত্তা পাতা অথবা grievance@shubhoshutro.in-এ যোগাযোগ করুন। অভিযোগ ২৪ ঘণ্টার মধ্যে নথিভুক্ত হয় এবং ১৫ দিনের মধ্যে নিষ্পত্তি করা হয়।",
          ],
        },
        {
          heading: "৭. শিশু ও সংবেদনশীল তথ্য",
          paragraphs: [
            "শুভসূত্র প্রাপ্তবয়স্কদের জন্য এবং আমরা জেনেশুনে কোনো শিশুর তথ্য সংগ্রহ করি না। ধর্মীয় বা স্বাস্থ্য-সংক্রান্ত অতিরিক্ত সংবেদনশীল তথ্য (যেমন মেডিকেল নথি) শেয়ার করার জন্য অনুরোধ করা হয় না; অনুগ্রহ করে এমন নথি কারও সঙ্গে শেয়ার করবেন না।",
          ],
        },
      ],
    },
    en: {
      title: "Privacy Policy",
      intro:
        "Your personal information is deeply sensitive to us. This policy explains, in plain language, what we collect, why we collect it, how we protect it and what rights you have.",
      sections: [
        {
          heading: "1. Information we collect",
          paragraphs: ["We collect the following categories of information to run the service:"],
          bullets: [
            "Account & verification: mobile number, email address (when using Email OTP or Google Sign-In), OTP verification times and session information.",
            "Profile: name (public display name and private full name), date of birth (private), gender, height, marital status, community, education, occupation, family details, lifestyle and interests.",
            "Kolkata settlement: current locality/city, preferred future areas, timeline and reconfirmation dates.",
            "Photos: images you upload, screened for safety and shown to other members only after moderation review and approval.",
            "Activity: interests, shortlists, chat messages after mutual consent, reports, blocks and safety flags.",
            "Support: requests you submit and your contact number; consent records where family access is granted.",
          ],
        },
        {
          heading: "2. What is not publicly visible",
          paragraphs: [
            "Your full name, exact date of birth (only age is shown), mobile number, private education details and any contact information you have not deliberately shared are not shown to other members. If you choose to share your number in a chat after a mutual connection, it appears only in that conversation.",
          ],
        },
        {
          heading: "3. How we use information",
          paragraphs: ["We use information to create and display profiles, rank suggestions using both sides' stated preferences, run interests and chat, prevent fraud and abuse, moderate content, provide support and meet legal obligations. We do not sell your profile or photos to third parties for advertising."],
        },
        {
          heading: "4. Who information is shared with",
          paragraphs: [
            "Approved members see only the public parts of your profile and the photos allowed by your privacy settings. A family manager you invite can view and help edit your profile and shortlist, but has no access to your interests or chats.",
            "We use infrastructure providers including Indian SMS providers (MSG91 / 2Factor / Twilio) to deliver OTPs, Resend for email OTPs, Google Cloud Vision for automated photo safety screening, and PostgreSQL hosting providers to run the service. Information may be disclosed where required by law or in response to a serious safety risk.",
          ],
        },
        {
          heading: "5. Security and retention",
          paragraphs: [
            "We use OTP-based sign-in instead of passwords, encrypted session cookies, access controls and authenticated server access for photos. Photos are never stored at public web addresses.",
            "Active account information is kept to provide the service. If you delete your account, identifying profile fields, photos and sessions are erased; non-identifying report records may be retained for a limited period to prevent fraud and meet legal obligations.",
          ],
        },
        {
          heading: "6. Your rights",
          paragraphs: [
            "You can edit your profile, change privacy settings, pause your profile, export your data, revoke family access and request account deletion at any time. For access, correction or complaints, contact our Grievance Officer through Help & safety or email grievance@shubhoshutro.in. Complaints are acknowledged within 24 hours and resolved within 15 days.",
          ],
        },
        {
          heading: "7. Children and sensitive information",
          paragraphs: [
            "Shubhoshutro is for adults and we do not knowingly collect information from children. We do not ask for extra-sensitive religious or health records (such as medical documents); please do not share such documents with anyone.",
          ],
        },
      ],
    },
  },
  guidelines: {
    bn: {
      title: "কমিউনিটি নির্দেশিকা",
      intro:
        "শুভসূত্রে আমরা এমন একটি পরিবেশ চাই যেখানে প্রতিটি সদস্য ও তাদের পরিবার সম্মান ও নিরাপত্তা অনুভব করে। এই নির্দেশিকাগুলো আমাদের সবার জন্য।",
      sections: [
        {
          heading: "সম্মান দিয়ে শুরু করুন",
          paragraphs: [
            "প্রতিটি প্রোফাইলের পেছনে একজন মানুষ ও একটি পরিবার আছে। প্রথম বার্তাতেই নিজের পরিচয় ও উদ্দেশ্য স্পষ্ট করুন। কেউ আগ্রহ না করলে তার সিদ্ধান্তকে সম্মান করুন এবং বারবার অনুরোধ করে বিরক্ত করবেন না।",
          ],
        },
        {
          heading: "সৎ তথ্যই ভিত্তি",
          paragraphs: [
            "নিজের সম্পর্কে সত্য লিখুন — শিক্ষা, পেশা, পরিবার, বৈবাহিক অবস্থা এবং কলকাতায় বসবাসের পরিকল্পনা। অন্য কারও ছবি বা পরিচয় ব্যবহার করা সম্পূর্ণ নিষিদ্ধ।",
          ],
        },
        {
          heading: "প্রতারণার সাধারণ লক্ষণ চিনে রাখুন",
          paragraphs: [
            "কেউ দ্রুত বাইরে চ্যাটে যেতে চাইলে, টাকা বা বিনিয়োগের প্রস্তাব দিলে, জরুরি পরিস্থিতির কথা বলে সাহায্য চাইলে, অথবা OTP, ব্যাংক বা UPI তথ্য চাইলে সতর্ক হন। শুভসূত্রের কেউ কখনও ফোন করে OTP বা পাসওয়ার্ড চাইবে না।",
          ],
        },
        {
          heading: "রিপোর্ট, ব্লক ও আনম্যাচ",
          paragraphs: [
            "অস্বস্তিকর কিছু হলে দেরি না করে রিপোর্ট বা ব্লক করুন। রিপোর্ট করলে সদস্যটি আপনার জন্য ব্লক হন এবং কথোপকথন বন্ধ হয়ে যায়। জরুরি অবস্থায় ১১২ এবং আর্থিক সাইবার প্রতারণায় ১৯৩০ নম্বরে যোগাযোগ করুন।",
          ],
        },
        {
          heading: "কী নিষিদ্ধ",
          paragraphs: ["শুভসূত্র থেকে অ্যাকাউন্ট স্থগিত বা বন্ধ করা হতে পারে এমন আচরণ:"],
          bullets: [
            "হয়রানি, ভয় দেখানো, অপমান, যৌনতামূলক বা অশ্লীল বার্তা বা ছবি।",
            "টাকা, উপহার, ক্রিপ্টোকারেন্সি বা আর্থিক তথ্য চাওয়া।",
            "ভুয়ো প্রোফাইল, পরিচয় চুরি বা একাধিক অ্যাকাউন্ট।",
            "অন্য সদস্যের ব্যক্তিগত তথ্য বা ছবি অনুমতি ছাড়া শেয়ার করা।",
            "ধর্ম, জাতি, লিঙ্গ বা দেখতে কেমন তা নিয়ে ঘৃণামূলক মন্তব্য।",
          ],
        },
        {
          heading: "পরিবারের জন্য পরামর্শ",
          paragraphs: [
            "অভিভাবক বা আত্মীয় হিসেবে সাহায্য করতে চাইলে প্রোফাইল মালিকের অনুমতি নিয়ে পরিবার-প্রবেশাধিকার ব্যবহার করুন। সিদ্ধান্ত প্রাপ্তবয়স্ক সদস্যেরই থাকা উচিত। প্রথম সাক্ষাতে পরিবারের কেউ উপস্থিত থাকলে নিরাপদ, প্রকাশ্য জায়গা বেছে নিন।",
          ],
        },
      ],
    },
    en: {
      title: "Community Guidelines",
      intro:
        "At Shubhoshutro we want every member and their family to feel respected and safe. These guidelines apply to all of us.",
      sections: [
        {
          heading: "Start with respect",
          paragraphs: [
            "Behind every profile is a person and a family. Introduce yourself clearly in your first message. If someone is not interested, respect their decision and do not keep pursuing them.",
          ],
        },
        {
          heading: "Honesty is the foundation",
          paragraphs: [
            "Be truthful about your education, profession, family, marital status and plans to settle in Kolkata. Using another person's photos or identity is strictly prohibited.",
          ],
        },
        {
          heading: "Know the common signs of fraud",
          paragraphs: [
            "Be cautious if someone rushes you off the app, proposes money-making or investments, asks for urgent financial help, or requests OTPs, bank or UPI details. Nobody from Shubhoshutro will ever call to ask for an OTP or password.",
          ],
        },
        {
          heading: "Report, block and unmatch",
          paragraphs: [
            "If anything feels uncomfortable, report or block without delay. Reporting blocks that member for you and ends the conversation. In an emergency call 112; for financial cyber fraud in India call 1930.",
          ],
        },
        {
          heading: "What is not allowed",
          paragraphs: ["The following may lead to your account being suspended or closed:"],
          bullets: [
            "Harassment, intimidation, insults or sexual messages or photos.",
            "Requests for money, gifts, cryptocurrency or financial details.",
            "Fake profiles, identity theft or multiple accounts.",
            "Sharing another member's private information or photos without permission.",
            "Hateful comments about religion, caste, gender or appearance.",
          ],
        },
        {
          heading: "Advice for families",
          paragraphs: [
            "If you are a parent or relative helping out, use family access only with the profile owner's consent. Decisions should belong to the adult member. If you attend a first meeting, choose a safe, public place.",
          ],
        },
      ],
    },
  },
};

export function getLegalDoc(slug: LegalSlug, locale: Locale): LegalDoc {
  return content[slug][locale];
}
