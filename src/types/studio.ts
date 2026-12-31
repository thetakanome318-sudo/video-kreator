export type AspectRatio = '9:16' | '16:9' | '1:1';
export type MusicMood = 'ambient' | 'upbeat' | 'cinematic' | 'lofi' | 'none';
export type AccentPreset = 'amber' | 'emerald' | 'rose' | 'ocean';
export type VisualPreset = 'coffee' | 'desk' | 'mountain' | 'culinary' | 'fitness';
export type MotionKind = 'zoom-in' | 'zoom-out' | 'pan-left' | 'pan-right';
export type FilterPreset = 'original' | 'cinematic' | 'contrast' | 'retro' | 'mono' | 'fresh';
export type NavTab = 'studio' | 'remix' | 'library' | 'share';

export interface VideoScene {
  id: string;
  headline: string;
  subtext: string;
  narration: string;
  durationSec: number;
  visualPreset: VisualPreset;
  motion: MotionKind;
  badge: string;
  customImageUrl?: string;
}

export interface ShareCopyPack {
  youtubeTitle: string;
  youtubeDescription: string;
  youtubeTags: string[];
  facebookCaption: string;
  instagramCaption: string;
  tiktokCaption: string;
  whatsappText: string;
  xText: string;
  hashtags: string[];
}

export interface StudioProject {
  id: string;
  mode: 'prompt' | 'remix';
  title: string;
  hook: string;
  prompt: string;
  creatorHandle: string;
  aspectRatio: AspectRatio;
  musicMood: MusicMood;
  accentPreset: AccentPreset;
  filterPreset: FilterPreset;
  scenes: VideoScene[];
  share: ShareCopyPack;
  createdAt: string;
  durationSec: number;
  thumbnailUrl?: string;
  hasExportedVideo?: boolean;
  // Optional remix settings persisted cleanly
  overlayTop?: string;
  overlayBottom?: string;
  captionSegments?: CaptionSegment[];
  sourceTemplateId?: string;
}

export interface CaptionSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
}

export interface ReadyTemplateVideo {
  id: string;
  title: string;
  category: string;
  aspectRatio: AspectRatio;
  durationSec: number;
  visualPreset: VisualPreset;
  musicMood: MusicMood;
  accentPreset: AccentPreset;
  filterPreset: FilterPreset;
  hook: string;
  overlayTop: string;
  overlayBottom: string;
  scenes: VideoScene[];
  share: ShareCopyPack;
}

export const VISUAL_ASSETS: Record<VisualPreset, { label: string; src: string }> = {
  coffee: {
    label: 'Kafe & Kopi',
    src: '/src/assets/images/scene_jakarta_coffee_1798761063878.jpg',
  },
  desk: {
    label: 'Studio Kreator',
    src: '/src/assets/images/scene_creator_desk_1798761063832.jpg',
  },
  mountain: {
    label: 'Pemandangan Alam',
    src: '/src/assets/images/scene_mountain_sunrise_1798761064224.jpg',
  },
  culinary: {
    label: 'Kuliner Malam',
    src: '/src/assets/images/scene_street_culinary_1798761065060.jpg',
  },
  fitness: {
    label: 'Olahraga Pagi',
    src: '/src/assets/images/scene_fitness_urban_1798761065017.jpg',
  },
};

export const ACCENT_COLORS: Record<AccentPreset, { label: string; hex: string; soft: string }> = {
  amber: { label: 'Koral Amber', hex: '#F97316', soft: 'rgba(249, 115, 22, 0.22)' },
  emerald: { label: 'Hijau Zamrud', hex: '#10B981', soft: 'rgba(16, 185, 129, 0.22)' },
  rose: { label: 'Merah Mawar', hex: '#F43F5E', soft: 'rgba(244, 63, 94, 0.22)' },
  ocean: { label: 'Biru Laut', hex: '#38BDF8', soft: 'rgba(56, 189, 248, 0.22)' },
};

export const FILTER_CSS: Record<FilterPreset, { label: string; css: string }> = {
  original: { label: 'Asli', css: 'none' },
  cinematic: { label: 'Sinematik', css: 'contrast(1.12) saturate(1.16) sepia(0.14) brightness(0.96)' },
  contrast: { label: 'Tajam', css: 'contrast(1.26) saturate(1.18) brightness(0.98)' },
  retro: { label: 'Retro Film', css: 'sepia(0.32) contrast(1.06) brightness(0.94) saturate(0.88)' },
  mono: { label: 'Monokrom', css: 'grayscale(1) contrast(1.18) brightness(0.98)' },
  fresh: { label: 'Segar', css: 'brightness(1.06) saturate(1.28) contrast(1.04)' },
};

export const ASPECT_DIMENSIONS: Record<AspectRatio, { width: number; height: number; label: string; sub: string }> = {
  '9:16': { width: 720, height: 1280, label: '9:16', sub: 'Reels / Shorts / TikTok' },
  '16:9': { width: 1280, height: 720, label: '16:9', sub: 'YouTube / Facebook' },
  '1:1': { width: 900, height: 900, label: '1:1', sub: 'Feed IG / FB' },
};

export const PROMPT_STARTERS = [
  '3 tips membuat kopi susu gula aren ala kafe di rumah',
  'Cara mulai jadi konten kreator modal HP dari kamar',
  'Wisata sunrise di pegunungan Indonesia yang wajib dikunjungi',
  'Rahasia nasi goreng kaki lima seenak restoran',
  'Rutinitas lari pagi 20 menit untuk menjaga stamina kerja',
];

export const READY_TEMPLATES: ReadyTemplateVideo[] = [
  {
    id: 'tpl-coffee-reels',
    title: 'Racikan Kopi Susu Gula Aren',
    category: 'Kuliner & Lifestyle',
    aspectRatio: '9:16',
    durationSec: 18,
    visualPreset: 'coffee',
    musicMood: 'lofi',
    accentPreset: 'amber',
    filterPreset: 'cinematic',
    hook: 'Bikin kopi kafe Rp35 ribu cuma modal Rp7 ribu!',
    overlayTop: 'RESEP KOPI KAFE RUMAHAN',
    overlayBottom: 'Simpan & coba besok pagi',
    scenes: [
      {
        id: 'cf-1',
        headline: 'Kopi Kafe Modal Hemat',
        subtext: 'Nikmati es kopi susu gula aren creamy langsung dari dapurmu.',
        narration: 'Nggak perlu jajan mahal lagi! Kamu bisa bikin es kopi susu gula aren seenak kafe di rumah.',
        durationSec: 5,
        visualPreset: 'coffee',
        motion: 'zoom-in',
        badge: 'HOOK',
      },
      {
        id: 'cf-2',
        headline: 'Siapkan Espresso & Aren',
        subtext: 'Padukan 2 sendok gula aren cair dengan shot kopi hangat.',
        narration: 'Langkah pertama, tuang gula aren cair asli lalu tambahkan es batu dan susu full cream dingin.',
        durationSec: 6,
        visualPreset: 'coffee',
        motion: 'pan-right',
        badge: 'LANGKAH 1',
      },
      {
        id: 'cf-3',
        headline: 'Tuang Perlahan & Sajikan',
        subtext: 'Aduk ringan untuk motif marbling yang cantik sebelum difoto.',
        narration: 'Terakhir, tuang espresso pelan-pelan biar warnanya cantik. Simpan resep ini biar nggak lupa!',
        durationSec: 7,
        visualPreset: 'coffee',
        motion: 'zoom-out',
        badge: 'CTA',
      },
    ],
    share: {
      youtubeTitle: 'Resep Es Kopi Susu Gula Aren Ala Kafe Cuma 7 Ribu #Shorts',
      youtubeDescription: 'Cara mudah membuat es kopi susu gula aren creamy di rumah tanpa mesin mahal. Cocok buat teman kerja dan ngonten pagi!',
      youtubeTags: ['kopi susu', 'gula aren', 'resep kopi', 'shorts', 'kuliner'],
      facebookCaption: 'Siapa yang tiap pagi wajib ngopi? ☕ Ternyata bikin es kopi susu gula aren ala kafe di rumah gampang banget dan jauh lebih hemat. Coba sendiri dan tulis di komentar versi favorit kamu!',
      instagramCaption: 'Kopi kafe modal hemat ✨ Simpan reels ini buat dicoba besok pagi. #KopiSusu #GulaAren #ResepKopi #KreatorIndonesia',
      tiktokCaption: 'Bikin es kopi susu gula aren seenak kafe cuma modal 7 ribuan! #kopisusu #ngopi #resepviral #fyp',
      whatsappText: 'Coba resep es kopi susu gula aren ala kafe ini, gampang dan hemat banget!',
      xText: 'Tips hemat ngopi pagi: gula aren cair + es batu penuh + susu dingin + espresso tuang pelan. Seenak kafe.',
      hashtags: ['#KopiSusu', '#GulaAren', '#ResepKopi', '#TipsHemat', '#KreatorIndonesia'],
    },
  },
  {
    id: 'tpl-creator-desk',
    title: 'Setup Studio Kreator Pemula',
    category: 'Edukasi & Tech',
    aspectRatio: '16:9',
    durationSec: 20,
    visualPreset: 'desk',
    musicMood: 'ambient',
    accentPreset: 'ocean',
    filterPreset: 'contrast',
    hook: 'Mulai bikin video profesional dari meja kamarmu.',
    overlayTop: 'SETUP KREATOR PEMULA',
    overlayBottom: 'Subscribe untuk tips berikutnya',
    scenes: [
      {
        id: 'dk-1',
        headline: 'Studio Simpel, Hasil Tajam',
        subtext: 'Tiga elemen penting agar video terlihat seperti produksi profesional.',
        narration: 'Kamu nggak butuh studio besar untuk mulai. Cukup tiga elemen ini di meja kamarmu.',
        durationSec: 6,
        visualPreset: 'desk',
        motion: 'zoom-in',
        badge: 'INTRO',
      },
      {
        id: 'dk-2',
        headline: 'Cahaya & Suara Nomor Satu',
        subtext: 'Satu softbox hangat dan mic dekat sudah jauh mengalahkan kamera mahal.',
        narration: 'Prioritaskan pencahayaan lembut dari depan dan mikrofon yang jernih agar penonton betah menonton.',
        durationSec: 7,
        visualPreset: 'desk',
        motion: 'pan-left',
        badge: 'TIPS UTAMA',
      },
      {
        id: 'dk-3',
        headline: 'Konsisten Unggah Tiap Minggu',
        subtext: 'Bangun audiens di YouTube, Facebook, dan TikTok secara bertahap.',
        narration: 'Kunci utamanya adalah konsisten. Mulai hari ini dan biarkan kualitasmu berkembang tiap video!',
        durationSec: 7,
        visualPreset: 'desk',
        motion: 'zoom-out',
        badge: 'PENUTUP',
      },
    ],
    share: {
      youtubeTitle: 'Setup Studio Konten Kreator Pemula di Kamar (Rapi & Sinematik)',
      youtubeDescription: 'Panduan singkat menata meja rekaman untuk YouTube dan Facebook. Fokus di pencahayaan dan audio jernih tanpa harus keluar biaya besar.',
      youtubeTags: ['konten kreator', 'setup studio', 'youtube pemula', 'lighting video', 'mikrofon'],
      facebookCaption: 'Baru mau mulai jadi konten kreator tapi bingung soal alat? Fokus dulu ke 2 hal: cahaya lembut dan suara jernih. Simpan postingan ini buat referensi meja studio kamu!',
      instagramCaption: 'Meja kecil, hasil maksimal 🎬 Simpan panduan setup ini buat upgrade kontenmu minggu ini. #KontenKreator #SetupStudio',
      tiktokCaption: 'Jangan beli kamera mahal dulu sebelum benerin lighting & mic ini! #kontenkreator #tipsyoutube #setupmeja',
      whatsappText: 'Ini referensi setup studio konten kreator pemula yang simpel tapi sinematik.',
      xText: 'Aturan emas bikin video: audio bagus + lighting lembut selalu menang dibanding kamera mahal dengan ruangan gelap.',
      hashtags: ['#KontenKreator', '#SetupStudio', '#TipsVideo', '#YouTubePemula'],
    },
  },
  {
    id: 'tpl-mountain-travel',
    title: 'Sunrise Negeri di Atas Awan',
    category: 'Travel & Alam',
    aspectRatio: '16:9',
    durationSec: 18,
    visualPreset: 'mountain',
    musicMood: 'cinematic',
    accentPreset: 'emerald',
    filterPreset: 'cinematic',
    hook: 'Pagi yang tidak akan pernah kamu lupakan di Indonesia.',
    overlayTop: 'PESONA SUNRISE NUSANTARA',
    overlayBottom: 'Tag teman jalanmu sekarang',
    scenes: [
      {
        id: 'mt-1',
        headline: 'Bangun Sebelum Fajar Tiba',
        subtext: 'Kabut tipis menyelimuti lembah hijau dan puncak gunung vulkanik.',
        narration: 'Terkadang, satu perjalanan pagi sudah cukup untuk mengisi ulang energi selama berbulan-bulan.',
        durationSec: 6,
        visualPreset: 'mountain',
        motion: 'pan-right',
        badge: 'TRAVEL',
      },
      {
        id: 'mt-2',
        headline: 'Cahaya Emas di Balik Awan',
        subtext: 'Langit berubah hangat saat matahari perlahan muncul dari timur.',
        narration: 'Lihat bagaimana langit perlahan berubah menjadi jingga keemasan di atas lautan awan.',
        durationSec: 6,
        visualPreset: 'mountain',
        motion: 'zoom-in',
        badge: 'MOMEN',
      },
      {
        id: 'mt-3',
        headline: 'Masukkan ke Daftar Liburan',
        subtext: 'Bagikan ke teman perjalanan yang sudah lama ingin diajak mendaki.',
        narration: 'Bagikan video ini ke teman liburanmu dan mulai rencanakan perjalanan berikutnya!',
        durationSec: 6,
        visualPreset: 'mountain',
        motion: 'zoom-out',
        badge: 'AJAKAN',
      },
    ],
    share: {
      youtubeTitle: 'Pesona Sunrise Negeri di Atas Awan Indonesia | Cinematic Travel',
      youtubeDescription: 'Momen matahari terbit di atas pegunungan Indonesia dengan pemandangan lautan awan yang menenangkan.',
      youtubeTags: ['travel indonesia', 'sunrise gunung', 'wisata alam', 'cinematic video'],
      facebookCaption: 'Kapan terakhir kali kamu bangun pagi dan langsung melihat lautan awan seperti ini? 🌄 Tag teman yang wajib diajak liburan ke sini!',
      instagramCaption: 'Keindahan pagi di atas awan Indonesia 🌄 #ExploreIndonesia #SunriseGunung #TravelVideo',
      tiktokCaption: 'View sunrise yang bikin langsung pengen ambil cuti! #exploreindonesia #healing #travel',
      whatsappText: 'Lihat pemandangan sunrise ini, kapan kita jalan bareng ke sini?',
      xText: 'Tidak ada alarm yang lebih baik daripada cahaya sunrise pertama di atas lembah pegunungan Indonesia.',
      hashtags: ['#ExploreIndonesia', '#Sunrise', '#WisataAlam', '#TravelKreator'],
    },
  },
  {
    id: 'tpl-culinary-night',
    title: 'Nasi Goreng Api Besar Malam Hari',
    category: 'Kuliner Jalanan',
    aspectRatio: '9:16',
    durationSec: 16,
    visualPreset: 'culinary',
    musicMood: 'upbeat',
    accentPreset: 'rose',
    filterPreset: 'cinematic',
    hook: 'Aroma asap wajan ini langsung bikin lapar!',
    overlayTop: 'KULINER MALAM LEGENDARIS',
    overlayBottom: 'Jangan ditonton saat lapar',
    scenes: [
      {
        id: 'cl-1',
        headline: 'Wajan Panas, Aroma Juara',
        subtext: 'Rahasia nasi goreng kaki lima terletak di api besar dan bumbu matang.',
        narration: 'Ini dia rahasia kenapa nasi goreng gerobak malam selalu punya rasa asap yang bikin nagih.',
        durationSec: 5,
        visualPreset: 'culinary',
        motion: 'zoom-in',
        badge: 'KULINER',
      },
      {
        id: 'cl-2',
        headline: 'Bumbu Meresap Sempurna',
        subtext: 'Aduk cepat di atas bara agar setiap butir nasi harum dan gurih.',
        narration: 'Begitu bumbu dan kecap kena wajan panas, aromanya langsung menyebar ke seluruh jalan!',
        durationSec: 6,
        visualPreset: 'culinary',
        motion: 'pan-left',
        badge: 'PROSES',
      },
      {
        id: 'cl-3',
        headline: 'Rating Malam Ini: Wajib Coba',
        subtext: 'Sebutkan nasi goreng langganan terbaik di kotamu.',
        narration: 'Kalau lewat malam-malam, dijamin nggak bakal kuat nahan lapar. Mana langganan kamu?',
        durationSec: 5,
        visualPreset: 'culinary',
        motion: 'zoom-out',
        badge: 'CTA',
      },
    ],
    share: {
      youtubeTitle: 'Rahasia Nasi Goreng Kaki Lima Api Besar Yang Bikin Nagih #Shorts',
      youtubeDescription: 'Dokumentasi singkat kuliner malam Indonesia: teknik api besar yang menciptakan aroma khas nasi goreng jalanan.',
      youtubeTags: ['nasi goreng', 'kuliner malam', 'street food indonesia', 'shorts kuliner'],
      facebookCaption: 'Jujur, siapa yang nggak bisa nolak aroma nasi goreng malam hari? 🔥 Tulis rekomendasi nasi goreng paling enak di kota kamu!',
      instagramCaption: 'Aroma asap wajan yang nggak pernah gagal 🔥 #KulinerMalam #NasiGoreng #StreetFoodID',
      tiktokCaption: 'Jam segini liat nasi goreng api besar langsung pengen keluar beli! #kulinermalam #nasigoreng #fyp',
      whatsappText: 'Awas ngiler! Liat video nasi goreng malam ini deh.',
      xText: 'Nasi goreng paling enak itu selalu yang dimasak pakai wajan besi tua dan api besar pas malam hari.',
      hashtags: ['#KulinerMalam', '#NasiGoreng', '#StreetFoodIndonesia', '#FoodKreator'],
    },
  },
  {
    id: 'tpl-fitness-dawn',
    title: 'Energi Lari Pagi 20 Menit',
    category: 'Kesehatan & Motivasi',
    aspectRatio: '9:16',
    durationSec: 16,
    visualPreset: 'fitness',
    musicMood: 'upbeat',
    accentPreset: 'amber',
    filterPreset: 'fresh',
    hook: 'Ubah suasana hatimu sebelum jam 7 pagi.',
    overlayTop: 'RUTINITAS LARI PAGI',
    overlayBottom: 'Mulai dari 10 menit hari ini',
    scenes: [
      {
        id: 'ft-1',
        headline: 'Menang di Jam Pertama',
        subtext: 'Lari ringan saat matahari terbit membantu fokus sepanjang hari.',
        narration: 'Cukup dua puluh menit di luar sebelum kerja, pikiran jadi jauh lebih jernih dan ringan.',
        durationSec: 5,
        visualPreset: 'fitness',
        motion: 'zoom-in',
        badge: 'MOTIVASI',
      },
      {
        id: 'ft-2',
        headline: 'Jaga Ritme, Bukan Kecepatan',
        subtext: 'Mulai perlahan dan nikmati udara pagi kota tanpa tergesa.',
        narration: 'Nggak harus kencang. Yang penting langkahmu konsisten setiap minggu.',
        durationSec: 6,
        visualPreset: 'fitness',
        motion: 'pan-right',
        badge: 'TIP',
      },
      {
        id: 'ft-3',
        headline: 'Ajak Partner Lari Kamu',
        subtext: 'Komitmen kecil bersama teman terasa dua kali lebih mudah.',
        narration: 'Kirim video ini ke teman lari kamu buat jadwal akhir pekan nanti!',
        durationSec: 5,
        visualPreset: 'fitness',
        motion: 'zoom-out',
        badge: 'TANTANGAN',
      },
    ],
    share: {
      youtubeTitle: 'Manfaat Lari Pagi 20 Menit Sebelum Kerja | Motivasi Kreator',
      youtubeDescription: 'Rutinitas singkat lari pagi untuk menjaga energi dan fokus saat berkarya seharian.',
      youtubeTags: ['lari pagi', 'motivasi olahraga', 'hidup sehat', 'shorts motivasi'],
      facebookCaption: 'Tantangan minggu ini: cukup 20 menit jalan cepat atau lari pagi 3x seminggu. Siapa yang ikut? 🏃‍♀️',
      instagramCaption: 'Mulai pelan, yang penting konsisten 🌅 #LariPagi #HidupSehat #MotivasiPagi',
      tiktokCaption: 'Jangan nunggu mood bagus baru olahraga, olahraga bikin mood bagus! #laripagi #running #motivasi',
      whatsappText: 'Yuk mulai jadwal lari pagi bareng minggu ini!',
      xText: 'Investasi energi paling murah: sepatu lari, 20 menit sebelum jam 7 pagi, dan udara luar ruangan.',
      hashtags: ['#LariPagi', '#HidupSehat', '#MotivasiHarian', '#RunningIndonesia'],
    },
  },
];

// Fix typo filterPreset in tpl-culinary-night cleanly
READY_TEMPLATES[3].filterPreset = 'cinematic';

export function getBestVideoMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  if (typeof MediaRecorder === 'undefined') return 'video/webm';
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return 'video/webm';
}

export function formatTimecode(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
