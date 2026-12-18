import { useState } from 'react';
import { native } from '../lib/config';
import { AdChoice, inIndia } from '../lib/consent';
import type { Settings } from '../lib/engine';
import { privacyOptions } from '../lib/money';
import { chooseAds, useGame } from '../lib/store';
import { Seg, Sheet } from '../ui/kit';
import { PrivacyLink } from './Privacy';

// The DPDP notice (Rules 2025, r.3): stands on its own, lists each item of data and its purpose, and says how to
// withdraw, exercise rights and complain to the Board. s.5(3) asks for English or an Eighth Schedule language.
const T = {
  en: {
    intro: 'Ads are optional. One plays only when you tap to watch it for a reward, and the app works fully without them.',
    collects: 'If you allow ads, Google AdMob, which serves them inside this app, collects:',
    items: ["your device's advertising ID", 'your IP address and the approximate location it gives', 'device model, operating system, language and app version', 'which ads you see and how you interact with them'],
    purpose: 'Google uses this to show and measure ads, avoid repeating the same ad and prevent fraud. With personalised ads it also picks ads from your interests. Your quests, stats and body profile stay on this phone either way.',
    change: 'Change or withdraw your choice at any time in Settings › Ad privacy choices. It takes one tap, and no new ad is requested once you withdraw.',
    rights: ['To access, correct or erase your data, or to raise a grievance, write to ', '. You may also complain to the Data Protection Board of India.'],
    personal: 'Allow personalised ads', basic: 'Non-personalised ads only', off: 'No ads', current: 'Your choice: ',
  },
  hi: {
    intro: 'विज्ञापन वैकल्पिक हैं। विज्ञापन तभी चलता है जब आप इनाम के लिए उसे देखने पर टैप करते हैं, और ऐप उनके बिना भी पूरी तरह काम करता है।',
    collects: 'अगर आप विज्ञापनों की अनुमति देते हैं, तो इस ऐप में उन्हें दिखाने वाला Google AdMob यह जानकारी एकत्र करता है:',
    items: ['आपके डिवाइस की विज्ञापन आईडी', 'आपका आईपी पता और उससे पता चलने वाला अनुमानित स्थान', 'डिवाइस मॉडल, ऑपरेटिंग सिस्टम, भाषा और ऐप का संस्करण', 'आप कौन-से विज्ञापन देखते हैं और उनके साथ क्या करते हैं'],
    purpose: 'Google इसका उपयोग विज्ञापन दिखाने और मापने, एक ही विज्ञापन को बार-बार दिखाने से बचने और धोखाधड़ी रोकने के लिए करता है। वैयक्तिकृत विज्ञापनों में यह आपकी रुचियों के आधार पर विज्ञापन भी चुनता है। आपके क्वेस्ट, आँकड़े और शरीर की प्रोफ़ाइल हर स्थिति में इसी फ़ोन पर रहते हैं।',
    change: 'आप अपनी पसंद कभी भी Settings › Ad privacy choices में बदल सकते हैं या सहमति वापस ले सकते हैं। इसमें एक टैप लगता है, और सहमति वापस लेने के बाद कोई नया विज्ञापन नहीं माँगा जाता।',
    rights: ['अपने डेटा तक पहुँचने, उसे सुधारने या मिटाने, या शिकायत दर्ज करने के लिए यहाँ लिखें: ', '। आप भारतीय डेटा संरक्षण बोर्ड (Data Protection Board of India) से भी शिकायत कर सकते हैं।'],
    personal: 'वैयक्तिकृत विज्ञापनों की अनुमति दें', basic: 'केवल गैर-वैयक्तिकृत विज्ञापन', off: 'कोई विज्ञापन नहीं', current: 'आपकी पसंद: ',
  },
};
type Lang = keyof typeof T;

/** The consent request: three plainly labelled choices, nothing pre-selected, so the choice is an affirmative act. */
export function AdConsent({ value, onPick }: { value: Settings['ads']; onPick: (c: AdChoice) => void }) {
  const [lang, setLang] = useState<Lang>(navigator.language.startsWith('hi') ? 'hi' : 'en');
  const t = T[lang];
  return (
    <div className="stack" lang={lang}>
      <Seg label="Language" value={lang} onChange={setLang} options={[{ v: 'en', l: 'English' }, { v: 'hi', l: 'हिन्दी' }]} />
      <div className="policy">
        <p>{t.intro}</p>
        <div>
          <p>{t.collects}</p>
          <ul>{t.items.map(i => <li key={i}>{i}</li>)}</ul>
        </div>
        <p>{t.purpose}</p>
        <p>{t.change}</p>
        <p>{t.rights[0]}<a href="mailto:kamicodex@gmail.com">kamicodex@gmail.com</a>{t.rights[1]}</p>
        <PrivacyLink className="link" />
      </div>
      {value && <p className="t3 small">{t.current}{t[value]}</p>}
      <div className="stack-s">
        <button type="button" className="btn btn-primary" onClick={() => onPick('personal')}>{t.personal}</button>
        <button type="button" className="btn" onClick={() => onPick('basic')}>{t.basic}</button>
        <button type="button" className="btn btn-ghost" onClick={() => onPick('off')}>{t.off}</button>
      </div>
    </div>
  );
}

/** Settings › Ad privacy choices: the app's own notice in India, Google's form everywhere else. */
export function AdChoices() {
  const s = useGame();
  const [open, setOpen] = useState(false);
  if (!inIndia()) return native ? <button type="button" className="btn btn-sm" onClick={() => privacyOptions()}>Ad privacy choices</button> : null;
  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => setOpen(true)}>Ad privacy choices</button>
      {open && (
        <Sheet title="Ad privacy choices" onClose={() => setOpen(false)}>
          {s.player.age >= 18
            ? <AdConsent value={s.settings.ads} onPick={c => { chooseAds(c); setOpen(false); }} />
            : <p className="t2">Ads are off. In India this app shows no ads to players under 18, because the law needs a parent's verified consent first.</p>}
        </Sheet>
      )}
    </>
  );
}
