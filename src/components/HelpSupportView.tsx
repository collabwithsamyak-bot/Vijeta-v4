import React from 'react';
import { BookCheck, Database, HelpCircle, Lock, ShieldCheck } from 'lucide-react';
import type { Language } from '../types/vijeta.ts';

export const HelpSupportView: React.FC<{
  lang: Language;
  onOpenSettings: () => void;
}> = ({ lang, onOpenSettings }) => {
  const sections =
    lang === 'hi'
      ? [
          {
            icon: BookCheck,
            title: '5-विकल्प प्रणाली (RPSC विकल्प E सहित)',
            body: 'हर प्रश्न में A–D के साथ विकल्प E (अनुत्तरित) उपलब्ध है। विकल्प E चुनने पर 0 अंक मिलते हैं और नकारात्मक कटौती नहीं होती। "उत्तर हटाएँ" (Clear Answer) चुनने पर प्रश्न अनुत्तरित श्रेणी में रहता है।',
          },
          {
            icon: Database,
            title: 'ऑफ़लाइन पैक व SHA-256 सत्यापन',
            body: 'प्रारंभिक सिंक केवल हल्का स्टार्टर पैक लाता है ताकि कम स्टोरेज खर्च हो। आप अभ्यास टैब से किसी भी अध्याय के पूर्ण नोट्स, फ्लैशकार्ड्स और प्रश्न SHA-256 जाँच के साथ ऑफ़लाइन कैश कर सकते हैं।',
          },
          {
            icon: ShieldCheck,
            title: 'दैनिक स्ट्रीक एवं सटीक विश्लेषण',
            body: 'किसी दिन की स्ट्रीक जुड़ने के लिए उस दिन कम से कम 10 प्रश्न हल करना आवश्यक है। प्रत्येक टेस्ट अपने समय की अंकन योजना (+2 / −2/3 या कस्टम) को सुरक्षित रखता है ताकि पुराने परिणाम कभी न बदलें।',
          },
          {
            icon: Lock,
            title: 'गोपनीयता एवं खाता नियंत्रण',
            body: 'आपका फ़ोन नंबर, ईमेल या व्यक्तिगत विवरण सार्वजनिक लीडरबोर्ड या साझा किए गए स्कोरकार्ड में कभी नहीं दिखाया जाता। आप सेटिंग्स से किसी भी समय अपना खाता और स्थानीय प्रगति डेटा हटा सकते हैं।',
          },
        ]
      : [
          {
            icon: BookCheck,
            title: '5-Option Engine (Selectable Option E)',
            body: 'Every question includes Options A–D plus Option E (Not Attempted, 0 marks), distinct from Clear Answer (Unanswered). Historical test results store their marking snapshot so later edits never alter past scores.',
          },
          {
            icon: Database,
            title: 'On-Demand Chapter Packs & SHA-256 Verification',
            body: 'First launch syncs only the manifest and a compact starter pack. Download full chapter packs (1,015+ notes and 1,320+ flashcards) on demand from Practice with SHA-256 checksum verification.',
          },
          {
            icon: ShieldCheck,
            title: 'Daily Streak & Authentic Analytics',
            body: 'Solving at least 10 questions in a day counts toward your study streak. Cohort percentiles are only displayed when enough comparable attempts exist — no fabricated ranks or XP gimmicks.',
          },
          {
            icon: Lock,
            title: 'Privacy & Self-Service Deletion',
            body: 'Email and device IDs never appear on scorecards or the optional leaderboard. You can opt out of the leaderboard or permanently delete all local data anytime in Settings.',
          },
        ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'hi' ? 'सहायता एवं अक्सर पूछे जाने वाले प्रश्न' : 'Help & Support'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {lang === 'hi'
              ? 'VIJETA राजस्थान GK अभ्यास इंजन के नियम, ऑफ़लाइन उपयोग और गोपनीयता जानकारी।'
              : 'Rules, offline storage, scoring precision, and privacy controls in VIJETA.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSettings}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <HelpCircle className="h-4 w-4 text-blue-600" />
          <span>{lang === 'hi' ? 'सेटिंग्स खोलें' : 'Open Settings'}</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map((item) => {
          const Icon = item.icon;
          return (
            <section
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center gap-2.5">
                <Icon className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h2>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.body}
              </p>
            </section>
          );
        })}
      </div>
    </div>
  );
};
