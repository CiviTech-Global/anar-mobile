import type { Lang } from './devices'

const fa = {
  title: 'انار | دنیای موبایل، با نگاهی تازه', desc: 'گوشی‌ها و ساعت‌های هوشمند را سه‌بعدی ببینید، در مقیاس واقعی مقایسه کنید و نزدیک‌ترین فروشگاه موبایل تهران را پیدا کنید.',
  skip: 'رفتن به محتوا', brand: 'انار', word: 'هوشمندانه', home: 'انار، صفحهٔ نخست', nav: 'ناوبری اصلی', menu: 'فهرست', close: 'بستن',
  devices: 'دستگاه‌ها', compare: 'مقایسه', journal: 'مجله', shops: 'فروشگاه‌ها', search: 'جستجو', other: 'English', otherShort: 'EN',
  h1: ['انتخاب هوشمندانه،', 'زندگی ساده‌تر.'], lead: 'گوشی بعدی‌تان را از هر سو ببینید، لایه‌به‌لایه باز کنید و بعد تصمیم بگیرید.',
  ctaA: 'مشاهدهٔ دستگاه‌ها', ctaB: 'مقایسهٔ دو گوشی', posterAlt: 'گوشی مشکی براق Mate 90 Air با لبهٔ آبی، ایستاده بر آب تیره در شب آبی تهران، جلوی یک واژهٔ بسیار بزرگ',
  inside: 'درون یک گوشی', steps: [
    ['نمایشگر', 'اندازه فقط نیمی از ماجراست', 'تراکم پیکسل می‌گوید نوشته‌ها چقدر تیز دیده می‌شوند و نرخ تازه‌سازی می‌گوید حرکت چقدر روان است. Honor 700 با ۴۵۸ پیکسل در اینچ و ۱۲۰ هرتز کار می‌کند؛ Choice T20 با ۲۵۶ و ۹۰.'],
    ['دوربین', 'حسگرها را بشمارید، نه حلقه‌ها را', 'سه حلقه پشت Choice T20 می‌بینید، اما فقط یکی دوربین است. Mate 90 Air پشت حلقهٔ بزرگش سه دوربین واقعی دارد: ۵۰، ۱۲ و ۸ مگاپیکسل.'],
    ['پردازنده', 'سرعتی که سال سوم هم بماند', 'پردازنده تعیین می‌کند گوشی چند سال سریع می‌ماند. رم و فضای ذخیره هم بعد از خرید عوض نمی‌شوند؛ از ابتدا کمی بیشتر از نیازتان بگیرید.'],
    ['باتری', 'ظرفیت و شارژ را با هم بخوانید', 'Choice T20 باتری ۷۰۰۰ میلی‌آمپرساعتی دارد ولی با ۱۵ وات پر می‌شود. Poco X7 Pro با ۶۰۰۰ میلی‌آمپرساعت، شارژ ۹۰ واتی می‌گیرد.'],
  ],
  manifesto: 'هر دستگاه این مجموعه را با ابعاد واقعی‌اش از نو ساخته‌ایم تا پیش از خرید، آن را از هر سو ببینید.',
  colTitle: 'دستگاه‌هایی برای زندگی امروز', filters: { all: 'همه', new: 'تازه‌وارد', flagship: 'پرچمدار', mid: 'میان‌رده', entry: 'اقتصادی', watch: 'ساعت هوشمند' }, filterLabel: 'دسته‌بندی دستگاه‌ها',
  searchPh: 'نام برند یا مدل', count: (n: string) => `${n} دستگاه`, empty: 'دستگاهی با این مشخصات در مجموعه نیست.', reset: 'نمایش همهٔ دستگاه‌ها', newTag: 'تازه‌وارد',
  open: 'مشاهده در نمای سه‌بعدی', addCompare: 'افزودن به مقایسه', added: (a: string, b: string) => `<bdi>${a}</bdi> در برابر <bdi>${b}</bdi>`, see: 'دیدن مقایسه',
  finish: 'مدل‌ها ساختهٔ انار و در رنگ‌های انار هستند؛ رنگ‌های رسمی سازنده متفاوت است.',
  cmpTitle: ['دو انتخاب.', 'یک تصمیم بهتر.'], cmpLead: 'هر دو گوشی در یک مقیاس کشیده شده‌اند. عدد بهتر در هر ردیف پررنگ‌تر است.', first: 'گوشی اول', second: 'گوشی دوم', swap: 'جابه‌جایی', better: 'بهتر', spec: 'مشخصه', scaleAlt: 'طرح مقیاسی دو گوشی انتخاب‌شده از روبه‌رو و پهلو', facing: 'روبه‌رو', edge: 'پهلو',
  jTitle: 'دانستن، بخشی از انتخاب است', read: 'خواندن', minutes: (n: string) => `${n} دقیقه مطالعه`,
  mapTitle: 'فروشگاه موبایل در تهران', mapLead: (n: string) => `${n} فروشگاه موبایل از دادهٔ آزاد OpenStreetMap. پیش از رفتن، ساعت کار را تلفنی بپرسید.`, mapSearch: 'نام فروشگاه یا خیابان', near: 'نزدیک من', nearFail: 'به موقعیت شما دسترسی نداریم. نام خیابان را جستجو کنید.', km: 'کیلومتر', m: 'متر', route: 'مسیریابی', call: 'تماس', mapFail: 'نقشه بارگذاری نشد، اما فهرست فروشگاه‌ها در دسترس است.', markets: 'بازارهای موبایل', mapEmpty: 'فروشگاهی با این نام پیدا نشد.', mapAria: 'نقشهٔ فروشگاه‌های موبایل تهران', mapNote: 'این فروشگاه‌ها وابسته به انار نیستند.',
  footLead: 'فناوری را بهتر بشناسید، هوشمندانه‌تر انتخاب کنید.', credits: 'دادهٔ شهر و فروشگاه‌ها © مشارکت‌کنندگان OpenStreetMap. نام دستگاه‌ها متعلق به سازندگان آن‌هاست.', privacy: 'این سایت کوکی ندارد. انتخاب‌های مقایسه فقط در مرورگر شما ذخیره می‌شود.',
  specs: 'مشخصات', sources: 'منابع', front: 'جلو', back: 'پشت', side: 'پهلو', drag: 'برای چرخاندن بکشید', viewerAria: 'مدل سه‌بعدی', loading: 'در حال آماده‌سازی مدل', viewFail: 'نمای سه‌بعدی در این مرورگر در دسترس نیست.',
}
const en: typeof fa = {
  title: 'Anar | Choose your next phone with clarity', desc: 'See phones and watches in 3D, compare them at true scale, and find a mobile shop in Tehran.',
  skip: 'Skip to content', brand: 'Anar', word: 'ANAR', home: 'Anar, home', nav: 'Main', menu: 'Menu', close: 'Close',
  devices: 'Devices', compare: 'Compare', journal: 'Journal', shops: 'Shops', search: 'Search', other: 'فارسی', otherShort: 'فا',
  h1: ['Choose with clarity,', 'live a little better.'], lead: 'See your next phone from every side, take it apart layer by layer, then decide.',
  ctaA: 'Explore devices', ctaB: 'Compare two phones', posterAlt: 'A glossy black Mate 90 Air with a blue edge, standing on dark water in front of one giant word, with Tehran at night behind it',
  inside: 'Inside a phone', steps: [
    ['Display', 'Size is only half of it', 'Pixel density decides how crisp text looks; refresh rate decides how smooth motion feels. The Honor 700 runs 458 ppi at 120 Hz. The Choice T20 runs 256 at 90.'],
    ['Camera', 'Count sensors, not rings', 'The Choice T20 has three rings on its back and one of them is a camera. Behind its single large ring, the Mate 90 Air has three real ones: 50, 12 and 8 megapixels.'],
    ['Processor', 'Fast in year three, not just day one', 'The processor decides how long a phone stays quick. Memory and storage can’t be changed after you buy, so choose slightly more than you need today.'],
    ['Battery', 'Read capacity and charging together', 'The Choice T20 holds 7,000 mAh but fills at 15 W. The Poco X7 Pro holds 6,000 and takes 90 W.'],
  ],
  manifesto: 'We rebuilt every device here at its true dimensions, so you can see it from every side before you buy.',
  colTitle: 'Devices for everyday life', filters: { all: 'All', new: 'New', flagship: 'Flagship', mid: 'Mid-range', entry: 'Affordable', watch: 'Watches' }, filterLabel: 'Device categories',
  searchPh: 'Brand or model', count: n => `${n} devices`, empty: 'No device in the collection matches that.', reset: 'Show every device', newTag: 'New',
  open: 'View in 3D', addCompare: 'Add to compare', added: (a, b) => `<bdi>${a}</bdi> against <bdi>${b}</bdi>`, see: 'See comparison',
  finish: 'Models are built by Anar and shown in Anar colours. Manufacturers’ own colours differ.',
  cmpTitle: ['Two choices.', 'One clearer decision.'], cmpLead: 'Both phones are drawn to the same scale. The better figure in each row stands out.', first: 'First phone', second: 'Second phone', swap: 'Swap', better: 'better', spec: 'Specification', scaleAlt: 'Scale drawing of the two selected phones, from the front and the edge', facing: 'Front', edge: 'Edge',
  jTitle: 'Knowledge is part of the choice', read: 'Read', minutes: n => `${n} min read`,
  mapTitle: 'Mobile shops in Tehran', mapLead: n => `${n} mobile shops from OpenStreetMap’s open data. Call ahead to check opening hours.`, mapSearch: 'Shop or street name', near: 'Near me', nearFail: 'We can’t access your location. Search for a street instead.', km: 'km', m: 'm', route: 'Directions', call: 'Call', mapFail: 'The map didn’t load, but the list of shops still works.', markets: 'Phone markets', mapEmpty: 'No shop matches that name.', mapAria: 'Map of mobile shops in Tehran', mapNote: 'These shops are not affiliated with Anar.',
  footLead: 'Understand technology. Choose with intention.', credits: 'City and shop data © OpenStreetMap contributors. Device names belong to their manufacturers.', privacy: 'This site sets no cookies. Your comparison is stored only in your browser.',
  specs: 'Specifications', sources: 'Sources', front: 'Front', back: 'Back', side: 'Edge', drag: 'Drag to turn', viewerAria: '3D model', loading: 'Preparing the model', viewFail: 'The 3D view isn’t available in this browser.',
}
export type Copy = typeof fa
export const COPY: Record<Lang, Copy> = { fa, en }

export interface Story { id: string; img: string; w: number; h: number; kind: Record<Lang, string>; title: Record<Lang, string>; alt: Record<Lang, string>; body: Record<Lang, string[]> }
/** Paragraphs that start with "## " become headings. */
export const STORIES: Story[] = [
  {
    id: 'choosing', img: 'lineup', w: 1600, h: 1120, kind: { fa: 'راهنمای خرید', en: 'Buying guide' },
    title: { fa: 'چطور گوشی مناسب سبک زندگی خود را انتخاب کنیم؟', en: 'How to choose a phone that fits your life' },
    alt: { fa: 'شش گوشی آبی، یخی و مشکی کنار هم روی سطحی تیره و براق', en: 'Six phones in blue, ice and black standing side by side on a dark glossy surface' },
    body: {
      fa: ['پیش از نگاه‌کردن به گوشی‌ها، یک روز عادی خودتان را مرور کنید. بیشتر وقت‌تان با پیام و تماس می‌گذرد، یا عکاسی، بازی و فیلم؟ شب که می‌رسید چند درصد شارژ مانده؟ پاسخ همین دو سؤال، نیمی از گزینه‌ها را کنار می‌گذارد.', '## از دست‌تان شروع کنید', 'اندازه را از روی عدد اینچ قضاوت نکنید. Osta O1 Pro نمایشگری ۶٫۳۹ اینچی دارد اما ۸۷ میلی‌متر پهناست؛ پهن‌تر از Mate 90 Air با نمایشگر ۷ اینچی. اگر با یک دست تایپ می‌کنید، پهنا از قطر صفحه مهم‌تر است.', '## باتری یعنی ظرفیت، به‌اضافهٔ شارژ', 'باتری بزرگ برای کسی که شب‌ها شارژ می‌کند کافی است. اگر معمولاً میان روز و باعجله شارژ می‌کنید، به وات نگاه کنید: فاصلهٔ ۱۵ تا ۹۰ وات، فاصلهٔ یک شب تا یک صبحانه است.', '## جای صرفه‌جویی کجاست؟', 'از دوربین‌های فرعی کم‌کیفیت بگذرید، ولی از رم و فضای ذخیره نه. این دو بعد از خرید عوض نمی‌شوند. اگر میان دو مدل مانده‌اید، آن‌ها را در بخش مقایسه کنار هم بگذارید و فقط ردیف‌هایی را بخوانید که در روز عادی شما اثر دارند.'],
      en: ['Before you look at any phone, walk through an ordinary day. Is it mostly messages and calls, or photos, games and film? How much charge is left when you get home? Those two answers rule out half the options.', '## Start with your hand', 'Don’t judge size by the inch figure. The Osta O1 Pro has a 6.39-inch display but is 87 mm wide, wider than the seven-inch Mate 90 Air. If you type with one hand, width matters more than the diagonal.', '## Battery means capacity plus charging', 'A large battery is enough if you charge overnight. If you usually top up in a hurry during the day, look at the watts: the gap between 15 W and 90 W is the gap between overnight and over breakfast.', '## Where to save', 'You can skip weak secondary cameras. Don’t skimp on memory and storage, because neither can be changed later. If you’re stuck between two models, put them side by side in Compare and read only the rows that touch your ordinary day.'],
    },
  },
  {
    id: 'design', img: 'macro', w: 1400, h: 1050, kind: { fa: 'طراحی', en: 'Design' },
    title: { fa: 'وقتی طراحی خوب، تجربه را ساده می‌کند', en: 'When good design makes things simpler' },
    alt: { fa: 'نمای نزدیک حلقهٔ دوربین یک گوشی مشکی با دانه‌های سرخ انار روی آن', en: 'Close view of a black phone’s camera ring with red pomegranate seeds resting on it' },
    body: {
      fa: ['طراحی خوب را معمولاً حس نمی‌کنید؛ نبودنش را حس می‌کنید. لبه‌ای که کف دست را می‌آزارد، دکمه‌ای که انگشت به آن نمی‌رسد، یا برآمدگی دوربینی که گوشی را روی میز لق می‌کند.', '## جای دوربین', 'حلقهٔ دوربین Mate 90 Air درست وسط پهنای بدنه است. گوشی روی میز به چپ و راست لق نمی‌زند و انگشت اشاره زیر حلقه تکیه‌گاه پیدا می‌کند. در بدنه‌های گوشه‌محور، انگشت راحت‌تر روی لنز می‌رود.', '## وزن، یا پراکندگی وزن', 'اختلاف ۱۹۵ و ۲۱۸ گرم روی کاغذ کوچک است. آنچه حس می‌کنید این است که وزن کجا نشسته. گوشی بلند و باریک، سرسنگین‌تر از گوشی کوتاه و پهنی با همان وزن به نظر می‌رسد.', '## چه چیزی را در فروشگاه امتحان کنیم', 'گوشی را با همان دستی بگیرید که همیشه می‌گیرید و شست را به بالای صفحه برسانید. بعد آن را روی میز بگذارید و گوشه‌اش را لمس کنید. این دو کار ده ثانیه طول می‌کشد و از هر عکسی گویاتر است.'],
      en: ['You rarely notice good design. You notice when it’s missing: an edge that digs into your palm, a button your finger can’t reach, a camera bump that makes the phone rock on the table.', '## Where the camera sits', 'The Mate 90 Air’s camera ring sits exactly mid-width. The phone doesn’t rock from side to side on a table, and your index finger finds a rest beneath it. With corner-mounted cameras, a finger strays onto the lens more easily.', '## Weight, and where it sits', 'The gap between 195 and 218 grams looks small on paper. What you feel is where the weight is. A tall, narrow phone feels more top-heavy than a short, wide one of the same weight.', '## What to try in a shop', 'Hold the phone in the hand you always use and reach for the top of the screen with your thumb. Then lay it on a table and tap a corner. The two checks take ten seconds and tell you more than any photograph.'],
    },
  },
  {
    id: 'smooth', img: 'surface', w: 1400, h: 1050, kind: { fa: 'فناوری', en: 'Technology' },
    title: { fa: 'نمایشگرهای روان؛ فراتر از یک عدد', en: 'Smooth displays: more than a number' },
    alt: { fa: 'نمای نزدیک نمایشگر گوشی با نوارهای آبی روان', en: 'Close view of a phone display showing flowing blue ribbons' },
    body: {
      fa: ['نرخ تازه‌سازی یعنی نمایشگر در هر ثانیه چند بار تصویر را از نو می‌کشد. در ۶۰ هرتز، هر تصویر حدود ۱۶٫۷ میلی‌ثانیه می‌ماند. در ۹۰ هرتز ۱۱٫۱ و در ۱۲۰ هرتز ۸٫۳ میلی‌ثانیه.', '## پرش اول بزرگ‌تر است', 'از ۶۰ به ۹۰ هرتز، ۵٫۶ میلی‌ثانیه کم می‌شود و از ۹۰ به ۱۲۰ فقط ۲٫۸. برای همین تفاوت ۶۰ و ۹۰ به چشم بیشتر می‌آید و ۹۰ هرتز در یک گوشی اقتصادی، امتیاز واقعی است.', '## روان‌بودن فقط کار نمایشگر نیست', 'نمایشگر ۱۲۰ هرتزی فقط وقتی روان است که پردازنده هم ۱۲۰ تصویر در ثانیه آماده کند. اگر نرسد، تصویر قبلی تکرار می‌شود و پرش می‌بینید. عدد نمایشگر را همیشه کنار پردازنده بخوانید.', '## و باتری', 'تصویر بیشتر، انرژی بیشتر می‌خواهد. پنل‌های LTPO نرخ را هنگام خواندن متن پایین می‌آورند؛ نمایشگر Galaxy S25 Ultra میان ۱ تا ۱۲۰ هرتز جابه‌جا می‌شود. اگر گوشی شما این قابلیت را ندارد، کم‌کردن نرخ در تنظیمات ساده‌ترین راه رسیدن به آخر روز است.'],
      en: ['Refresh rate is how many times a second the display redraws. At 60 Hz each image stays up for about 16.7 milliseconds. At 90 Hz it’s 11.1, and at 120 Hz it’s 8.3.', '## The first jump is the bigger one', 'Going from 60 to 90 Hz saves 5.6 milliseconds per image. Going from 90 to 120 saves only 2.8. That’s why the step from 60 to 90 is easier to see, and why 90 Hz on an affordable phone is a genuine advantage.', '## Smoothness isn’t only the display', 'A 120 Hz panel is only smooth if the processor can prepare 120 images a second. When it can’t, the last image repeats and you see a stutter. Always read the display figure next to the processor.', '## And the battery', 'More images take more energy. LTPO panels slow down while you read; the Galaxy S25 Ultra moves between 1 and 120 Hz. If your phone can’t do that, lowering the rate in settings is the simplest way to reach the end of the day.'],
    },
  },
]
export const readingTime = (s: Story, l: Lang) => Math.max(1, Math.round(s.body[l].join(' ').split(/\s+/).length / 180))
