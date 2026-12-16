import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Power } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

// Sized by the browser from srcSet so phones don't download the desktop image
const HERO = 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&q=75';

const tones = [
  { k: 3000, ar: 'دافئ', en: 'Warm', tint: '#ffae56', filter: 'sepia(.32) saturate(1.28)' },
  { k: 4000, ar: 'طبيعي', en: 'Natural', tint: '#fff4db', filter: 'none' },
  { k: 6500, ar: 'بارد', en: 'Cool', tint: '#90c6ff', filter: 'saturate(.68)' },
];

export default function LightShowroom() {
  const { isRTL } = useLanguage();
  const [tone, select] = useState(tones[0]);
  const [on, light] = useState(true);
  const Arrow = isRTL ? ArrowLeft : ArrowRight;
  return (
    <section className="container pt-4 md:pt-6" aria-labelledby="showroom-title">
      <div className="grid overflow-hidden rounded-[2rem] bg-[#201f1b] text-white md:grid-cols-[42%_58%]">
        <div className="flex flex-col justify-center px-6 py-7 md:px-9 md:py-14 lg:px-14">
          <p className="flex items-center gap-3 text-xs font-semibold text-[#efc897]">
            <span className="h-px w-9 bg-current" />{isRTL ? 'كواليتي لايت  ·  حولي، الكويت' : 'QUALITY LIGHT  /  HAWALLI, KUWAIT'}
          </p>
          <h1 id="showroom-title" className="mt-4 text-4xl font-bold leading-[1.28] lg:text-[clamp(2.7rem,4.5vw,4.8rem)] lg:leading-[1.22]">
            {isRTL ? 'نفس المكان.' : 'One room.'}<br />
            <span className="text-[#efc897]">{isRTL ? 'إحساس ثاني.' : 'Three moods.'}</span>
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-7 text-stone-200 lg:text-base">
            {isRTL ? 'جرّب درجات النور على الصالة، واختار الإضاءة اللي تناسب بيتك.' : 'Try each light tone in the living room and find the right fit for your home.'}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-5">
            <Link to="/shop?dept=indoor-lighting" className="inline-flex items-center gap-3 rounded-full bg-[#f6ddba] px-5 py-3 text-sm font-bold text-stone-950 hover:bg-white">
              {isRTL ? 'تسوّق الإضاءة' : 'Shop lighting'}<Arrow size={17} />
            </Link>
            <Link to="/configure" className="text-sm font-semibold underline decoration-white/50 underline-offset-4">{isRTL ? 'صمّم إضاءتك' : 'Configure lighting'}</Link>
          </div>
        </div>
        <div className="relative isolate min-h-[330px] overflow-hidden bg-[#64594b] md:min-h-[490px]">
          <img src={`${HERO}&w=1600`} srcSet={[640, 960, 1280, 1600].map((w) => `${HERO}&w=${w} ${w}w`).join(', ')}
            sizes="(min-width: 768px) 58vw, 100vw"
            alt={isRTL ? 'صالة لمعاينة درجات الإضاءة' : 'Living room lighting preview'} fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover motion-safe:transition-[filter] motion-safe:duration-500"
            style={{filter: on ? tone.filter : 'brightness(.28) saturate(.3)'}} />
          <div className="absolute inset-0 mix-blend-hard-light motion-safe:transition-colors motion-safe:duration-500" style={{backgroundColor:on ? tone.tint+'55' : 'transparent'}} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
          {/* Start corner: the floating WhatsApp button sits on the end side and would cover it on phones */}
          <button type="button" aria-pressed={on} aria-label={isRTL?'إضاءة الغرفة':'Room light'} onClick={()=>light(!on)}
            className="absolute start-5 top-5 grid h-12 w-12 place-items-center rounded-full border border-white/50 bg-black/55 text-white backdrop-blur hover:bg-black/75">
            <Power size={21} />
          </button>
          <div className="absolute inset-x-3 bottom-4 mx-auto max-w-md sm:inset-x-6 md:bottom-7">
            <p className="mx-auto mb-2 w-fit rounded-full bg-black/75 px-3 py-1 text-center text-xs font-semibold" aria-live="polite">
              {on ? (isRTL?'محاكاة تقريبية لدرجة الضوء':'Simulated light tones') : (isRTL?'النور مطفأ • اختار درجة':'Light off · Choose a tone')}
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-3xl border border-white/25 bg-stone-950/70 p-1.5 backdrop-blur-md">
              {tones.map(t=>{
                const active=on && tone.k===t.k;
                return <button type="button" key={t.k} aria-pressed={active} onClick={()=>{select(t); light(true);}}
                  className={'rounded-[1.15rem] py-3 text-xs font-bold '+(active?'bg-white text-stone-950':'text-white hover:bg-white/15')}>
                  <span className="flex items-center justify-center gap-1.5"><span className="h-3 w-3 rounded-full border border-black/10" style={{background:t.tint}} />{isRTL?t.ar:t.en}</span>
                  <span dir="ltr" className="mt-1 block text-[11px] font-medium">{t.k} K</span>
                </button>;
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
