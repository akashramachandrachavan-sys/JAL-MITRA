// Official Vijayapura (Bijapur) District Geography Directory
// 13 Taluks · 15 Urban Local Bodies (1 CC, 5 TMCs, 9 TPs = 305 Urban Wards) · 328 Key Villages + Custom Tanda/Hamlet support

export type UlbType = 'CC' | 'TMC' | 'TP';
export type AreaType = 'urban' | 'rural';

export interface UlbInfo {
  id: string;
  name_en: string;
  name_kn: string;
  type: UlbType;
  wards: number;
  lat: number;
  lng: number;
}

export interface TalukInfo {
  id: string;
  name_en: string;
  name_kn: string;
  lat: number;
  lng: number;
  control_phone: string;
  urban_bodies: readonly UlbInfo[];
  villages: readonly string[];
}

export const VIJAYAPURA_CENTER: readonly [number, number] = [16.8302, 75.71];

export const VIJAYAPURA_TALUKS: readonly TalukInfo[] = [
  {
    id: 'vijayapura',
    name_en: 'Vijayapura',
    name_kn: 'ವಿಜಯಪುರ',
    lat: 16.8302,
    lng: 75.71,
    control_phone: '+91-8352-250030',
    urban_bodies: [
      {
        id: 'vijayapura-cc',
        name_en: 'Vijayapura City Corporation',
        name_kn: 'ವಿಜಯಪುರ ಮಹಾನಗರ ಪಾಲಿಕೆ',
        type: 'CC',
        wards: 35,
        lat: 16.8302,
        lng: 75.71,
      },
    ],
    villages: [
      'Aheri', 'Ainapur', 'Aliyabad', 'Ankalagi', 'Bommanalli', 'Buranpur', 'Domanal', 'Dyaberi',
      'Gunaki', 'Hadagali', 'Hegadihal', 'Hittinahalli', 'Honnalli', 'Honnutagi', 'Hunsyal',
      'Jambagi (A)', 'Jumnal', 'Kaggod', 'Kannal', 'Kannur', 'Katakanahalli', 'Kaulagi',
      'Khatijapur', 'Kumatagi', 'Madasanal', 'Madhabhavi', 'Makanapur', 'Minchinal', 'Nagathan',
      'Shirnal', 'Shivanagi', 'Tidagundi', 'Ukumanal', 'Utnal',
    ],
  },
  {
    id: 'basavana-bagewadi',
    name_en: 'Basavana Bagewadi',
    name_kn: 'ಬಸವನ ಬಾಗೇವಾಡಿ',
    lat: 16.5724,
    lng: 75.9708,
    control_phone: '+91-8358-245108',
    urban_bodies: [
      {
        id: 'basavana-bagewadi-tmc',
        name_en: 'Basavana Bagewadi TMC',
        name_kn: 'ಬಸವನ ಬಾಗೇವಾಡಿ ಪುರಸಭೆ',
        type: 'TMC',
        wards: 23,
        lat: 16.5724,
        lng: 75.9708,
      },
      {
        id: 'managuli-tp',
        name_en: 'Managuli TP',
        name_kn: 'ಮನಗೂಳಿ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 16,
        lat: 16.6575,
        lng: 75.8169,
      },
    ],
    villages: [
      'Agasabal', 'Ambalanur', 'Bisanal', 'Byakod', 'Deginal', 'Dindawar', 'Donur', 'Hanchinal',
      'Hangargi', 'Hattarkihal', 'Huvina Hippargi', 'Ingaleshwar', 'Ivanagi', 'Jayawadgi',
      'Kanakal', 'Kannal', 'Kudari Salawadgi', 'Mannur', 'Masabinal', 'Muttagi', 'Nagawad',
      'Narasalgi', 'Neginal', 'Sankanal', 'Solawadagi', 'Takkalki', 'Ukkali', 'Wadawadagi',
      'Yarnal',
    ],
  },
  {
    id: 'muddebihal',
    name_en: 'Muddebihal',
    name_kn: 'ಮುದ್ದೇಬಿಹಾಳ',
    lat: 16.3389,
    lng: 76.1322,
    control_phone: '+91-8356-220232',
    urban_bodies: [
      {
        id: 'muddebihal-tmc',
        name_en: 'Muddebihal TMC',
        name_kn: 'ಮುದ್ದೇಬಿಹಾಳ ಪುರಸಭೆ',
        type: 'TMC',
        wards: 23,
        lat: 16.3389,
        lng: 76.1322,
      },
      {
        id: 'nalatawad-tp',
        name_en: 'Nalatawad TP',
        name_kn: 'ನಾಲತವಾಡ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 17,
        lat: 16.2562,
        lng: 76.1972,
      },
    ],
    villages: [
      'Adavihulagabal', 'Agasabal', 'Alur', 'Balabatti', 'Baladinni', 'Bidarakundi', 'Bylakur',
      'Dhavalagi', 'Garsangi', 'Gudnal', 'Gundakanal', 'Hallur', 'Hokrani', 'Hullur',
      'Ingalageri', 'Jammaladinni', 'Kavadimatti', 'Kolur', 'Konnur', 'Kuntoji', 'Madikeshwar',
      'Nagabenal', 'Nalatwad (Rural)', 'Rakkasagi', 'Rudagi', 'Shirawal', 'Tangadagi', 'Yarazari',
    ],
  },
  {
    id: 'indi',
    name_en: 'Indi',
    name_kn: 'ಇಂಡಿ',
    lat: 17.1764,
    lng: 75.9592,
    control_phone: '+91-8359-225034',
    urban_bodies: [
      {
        id: 'indi-tmc',
        name_en: 'Indi TMC',
        name_kn: 'ಇಂಡಿ ಪುರಸಭೆ',
        type: 'TMC',
        wards: 23,
        lat: 17.1764,
        lng: 75.9592,
      },
    ],
    villages: [
      'Agasanal', 'Ahirsang', 'Arjunagi', 'Atharga', 'Ballolli', 'Banthanala', 'Benakanahalli',
      'Bhuyar', 'Chickbevanur', 'Deginal', 'Gornal', 'Gulsaram', 'Halsangi', 'Hanjagi', 'Hingani',
      'Hirebevanur', 'Horti', 'Ingalagi', 'Jevoor', 'Jigajeevani', 'Kannur', 'Lachyan',
      'Loni (B.K.)', 'Masali (B.K.)', 'Masali (K.D.)', 'Miragi', 'Nandaragi', 'Nimbal (B.K.)',
      'Nimbal (K.D.)', 'Padanur', 'Salotagi', 'Savalasang', 'Shirakanahalli', 'Tadavalaga',
      'Tamba', 'Tenihalli',
    ],
  },
  {
    id: 'sindagi',
    name_en: 'Sindagi',
    name_kn: 'ಸಿಂದಗಿ',
    lat: 16.9189,
    lng: 76.2336,
    control_phone: '+91-8488-221142',
    urban_bodies: [
      {
        id: 'sindagi-tmc',
        name_en: 'Sindagi TMC',
        name_kn: 'ಸಿಂದಗಿ ಪುರಸಭೆ',
        type: 'TMC',
        wards: 23,
        lat: 16.9189,
        lng: 76.2336,
      },
    ],
    villages: [
      'Asantapur', 'Balaganur', 'Bandal', 'Bantanur', 'Benakotagi', 'Bommanahalli', 'Byakod',
      'Chandakavathe', 'Chikka Sindagi', 'Devangaon', 'Gabasavalagi', 'Ganihar', 'Golageri',
      'Gudadalli', 'Handiganur', 'Hanjagi', 'Hippargi', 'Hunashyal', 'Kalkeri', 'Kannolli',
      'Kerur', 'Korahalli', 'Kulekumatagi', 'Madari', 'Moratagi', 'Nandageri', 'Otihal', 'Rampur',
      'Shambewad', 'Sungathan', 'Tarapur', 'Yargal',
    ],
  },
  {
    id: 'talikoti',
    name_en: 'Talikoti',
    name_kn: 'ತಾಳಿಕೋಟಿ',
    lat: 16.4735,
    lng: 76.3106,
    control_phone: '+91-8356-266124',
    urban_bodies: [
      {
        id: 'talikoti-tmc',
        name_en: 'Talikoti TMC',
        name_kn: 'ತಾಳಿಕೋಟಿ ಪುರಸಭೆ',
        type: 'TMC',
        wards: 23,
        lat: 16.4735,
        lng: 76.3106,
      },
    ],
    villages: [
      'Bailakur', 'Bantanur', 'Belur', 'Bommanahalli', 'Budihal', 'Chokavi', 'Donakamadu',
      'Fatepur', 'Gonal', 'Harnal', 'Hirenur', 'Hosahalli', 'Kalagi', 'Kembhavi', 'Lakkundi',
      'Maileshwar', 'Minajagi', 'Navadagi', 'Padekanur', 'Peerapur', 'Salvadagi', 'Tamadaddi',
      'Tumbagi',
    ],
  },
  {
    id: 'almel',
    name_en: 'Almel',
    name_kn: 'ಆಲಮೇಲ',
    lat: 17.0781,
    lng: 76.2242,
    control_phone: '+91-8488-262044',
    urban_bodies: [
      {
        id: 'almel-tp',
        name_en: 'Almel TP',
        name_kn: 'ಆಲಮೇಲ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 19,
        lat: 17.0781,
        lng: 76.2242,
      },
    ],
    villages: [
      'Aheri', 'Asangi', 'Bagalur', 'Bommanahalli', 'Byadagihal', 'Devaranavadagi', 'Ganganalli',
      'Gundagi', 'Hanchinal', 'Haranal', 'Kadani', 'Kalahalli', 'Kenginal', 'Kerur', 'Korahalli',
      'Kumashagi', 'Madanahippargi', 'Malaghan', 'Moratagi', 'Rampur', 'Sungathan', 'Vibhutihalli',
    ],
  },
  {
    id: 'chadchan',
    name_en: 'Chadchan',
    name_kn: 'ಚಡಚಣ',
    lat: 17.3133,
    lng: 75.6725,
    control_phone: '+91-8359-265218',
    urban_bodies: [
      {
        id: 'chadchan-tp',
        name_en: 'Chadchan TP',
        name_kn: 'ಚಡಚಣ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 19,
        lat: 17.3133,
        lng: 75.6725,
      },
    ],
    villages: [
      'Anachi', 'Bardol', 'Chanegaon', 'Dasur', 'Devaranimbargi', 'Dhulakhed', 'Godihal', 'Gotyal',
      'Halahalli', 'Hattalli', 'Havinal', 'Inchageri', 'Jevoor', 'Kerur', 'Loni (K.D.)', 'Maragur',
      'Nandaragi', 'Revatgaon', 'Shiradon', 'Umarani', 'Zalki',
    ],
  },
  {
    id: 'devara-hipparagi',
    name_en: 'Devara Hipparagi',
    name_kn: 'ದೇವರ ಹಿಪ್ಪರಗಿ',
    lat: 16.7169,
    lng: 76.0594,
    control_phone: '+91-8488-256112',
    urban_bodies: [
      {
        id: 'devara-hipparagi-tp',
        name_en: 'Devara Hipparagi TP',
        name_kn: 'ದೇವರ ಹಿಪ್ಪರಗಿ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 17,
        lat: 16.7169,
        lng: 76.0594,
      },
    ],
    villages: [
      'Aski', 'Babanagar', 'Bekinal', 'Bommanajogi', 'Budihal', 'Chattarki', 'Chikkarugi',
      'Gudihal', 'Hanchinal', 'Harnal', 'Hittinahalli', 'Hunashyal', 'Jalawad', 'Kakkalameli',
      'Kerutagi', 'Kondaguli', 'Korawar', 'Kudagi', 'Mannur', 'Markabbinahalli', 'Nagaral',
      'Padaganur', 'Salotagi', 'Yalawar',
    ],
  },
  {
    id: 'kolhar',
    name_en: 'Kolhar',
    name_kn: 'ಕೊಲ್ಹಾರ',
    lat: 16.4375,
    lng: 75.7219,
    control_phone: '+91-8358-264109',
    urban_bodies: [
      {
        id: 'kolhar-tp',
        name_en: 'Kolhar TP',
        name_kn: 'ಕೊಲ್ಹಾರ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 17,
        lat: 16.4375,
        lng: 75.7219,
      },
    ],
    villages: [
      'Asangi', 'Baluti', 'Benal', 'Chikkalaki', 'Gani', 'Hanamapur', 'Hebbal', 'Korti',
      'Kupakaddi', 'Malaghan', 'Maradagi', 'Masuti', 'Mulawad', 'Ronihal', 'Sitimani', 'Telagi',
    ],
  },
  {
    id: 'nidagundi',
    name_en: 'Nidagundi',
    name_kn: 'ನಿಡಗುಂದಿ',
    lat: 16.3458,
    lng: 75.8997,
    control_phone: '+91-8358-281214',
    urban_bodies: [
      {
        id: 'nidagundi-tp',
        name_en: 'Nidagundi TP',
        name_kn: 'ನಿಡಗುಂದಿ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 16,
        lat: 16.3458,
        lng: 75.8997,
      },
    ],
    villages: [
      'Abbinal', 'Alamatti', 'Araladinni', 'Beerakabbi', 'Benal', 'Budihal', 'Chimmalagi',
      'Golasangi', 'Gudihal', 'Halerolli', 'Hebbal', 'Itagi', 'Maradagi', 'Vandal', 'Yalagur',
    ],
  },
  {
    id: 'tikota',
    name_en: 'Tikota',
    name_kn: 'ತಿಕೋಟಾ',
    lat: 16.8414,
    lng: 75.5247,
    control_phone: '+91-8352-274115',
    urban_bodies: [
      {
        id: 'tikota-tp',
        name_en: 'Tikota TP',
        name_kn: 'ತಿಕೋಟಾ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 17,
        lat: 16.8414,
        lng: 75.5247,
      },
    ],
    villages: [
      'Arakeri', 'Baratagi', 'Bijjaragi', 'Dhanyal', 'Gonasagi', 'Hanchinal', 'Honawad', 'Hubanur',
      'Itangihal', 'Jalageri', 'Kallakavatagi', 'Kanamadi', 'Kotyal', 'Rampur', 'Takkalagi',
      'Toravi',
    ],
  },
  {
    id: 'babaleshwar',
    name_en: 'Babaleshwar',
    name_kn: 'ಬಬಲೇಶ್ವರ',
    lat: 16.6789,
    lng: 75.5761,
    control_phone: '+91-8352-272108',
    urban_bodies: [
      {
        id: 'babaleshwar-tp',
        name_en: 'Babaleshwar TP',
        name_kn: 'ಬಬಲೇಶ್ವರ ಪಟ್ಟಣ ಪಂಚಾಯತ್',
        type: 'TP',
        wards: 17,
        lat: 16.6789,
        lng: 75.5761,
      },
    ],
    villages: [
      'Arjunagi', 'Babalad', 'Bellubbi', 'Bolachikkalaki', 'Chikka Galagali', 'Dasyal', 'Devapur',
      'Devara Gennur', 'Gunadal', 'Halagani', 'Hangaragi', 'Honaganahalli', 'Jainapur',
      'Kakhandaki', 'Kambagi', 'Kanabur', 'Karjol', 'Kengalagutti', 'Kodabagi', 'Kumathe',
      'Mamadapur', 'Mangalur', 'Nandyal', 'Nidoni', 'Sarawad', 'Savanalli', 'Shegunashi',
      'Shirabur', 'Sutagundi', 'Tajapur', 'Tiganibidare', 'Yakkundi',
    ],
  },
];

export const ALL_ULBS: readonly UlbInfo[] = VIJAYAPURA_TALUKS.flatMap((t) => t.urban_bodies);

export const DISTRICT_TOTALS = {
  taluks: VIJAYAPURA_TALUKS.length,
  ulbs: VIJAYAPURA_TALUKS.reduce((sum, t) => sum + t.urban_bodies.length, 0),
  urbanWards: VIJAYAPURA_TALUKS.reduce(
    (sum, t) => sum + t.urban_bodies.reduce((s, u) => s + u.wards, 0),
    0,
  ),
  villages: VIJAYAPURA_TALUKS.reduce((sum, t) => sum + t.villages.length, 0),
} as const;

export function slugifyVillage(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const talukMap = new Map(VIJAYAPURA_TALUKS.map((t) => [t.id, t]));
const ulbMap = new Map(
  VIJAYAPURA_TALUKS.flatMap((t) => t.urban_bodies.map((u) => [u.id, { ulb: u, taluk: t }] as const)),
);

export function getTaluk(talukId: string): TalukInfo | undefined {
  return talukMap.get(talukId);
}

export function getUlb(ulbId: string): { ulb: UlbInfo; taluk: TalukInfo } | undefined {
  return ulbMap.get(ulbId);
}

export interface ResolvedLocation {
  location_key: string;
  taluk_id: string;
  area_type: AreaType;
  ulb_id: string | null;
  ward_no: number | null;
  village_name: string | null;
  lat: number;
  lng: number;
}

/**
 * Validates a Vijayapura location selection.
 * - Urban: strictly enforces official Taluk -> ULB -> Ward (1..ulb.wards) bounds.
 * - Rural: matches listed villages (normalizing canonical casing), OR accepts a custom
 *   hamlet / tanda name when `allowCustomVillage` is true (so all 690+ villages/tandas
 *   in Vijayapura can be reported, while still preventing cross-taluk mismatches).
 */
export function resolveVijayapuraLocation(input: {
  taluk_id: string;
  area_type: AreaType;
  ulb_id?: string | null;
  ward_no?: number | null;
  village_name?: string | null;
  custom_village?: boolean;
}): ResolvedLocation | null {
  const taluk = talukMap.get(input.taluk_id);
  if (!taluk) return null;

  if (input.area_type === 'urban') {
    const ulb = taluk.urban_bodies.find((u) => u.id === input.ulb_id);
    const wardNo = typeof input.ward_no === 'number' ? input.ward_no : Number(input.ward_no);
    if (!ulb || !Number.isInteger(wardNo) || wardNo < 1 || wardNo > ulb.wards) return null;
    return {
      location_key: `urban:${taluk.id}:${ulb.id}:ward-${wardNo}`,
      taluk_id: taluk.id,
      area_type: 'urban',
      ulb_id: ulb.id,
      ward_no: wardNo,
      village_name: null,
      lat: ulb.lat,
      lng: ulb.lng,
    };
  }

  const trimmed = (input.village_name ?? '').trim();
  if (trimmed.length < 2 || trimmed.length > 80) return null;

  const listedMatch = taluk.villages.find((v) => v.toLowerCase() === trimmed.toLowerCase());
  if (listedMatch) {
    return {
      location_key: `rural:${taluk.id}:${slugifyVillage(listedMatch)}`,
      taluk_id: taluk.id,
      area_type: 'rural',
      ulb_id: null,
      ward_no: null,
      village_name: listedMatch,
      lat: taluk.lat,
      lng: taluk.lng,
    };
  }

  if (!input.custom_village) return null;

  // Guard: reject if the typed name is actually a listed village exclusively belonging to another taluk.
  const belongsElsewhereOnly = VIJAYAPURA_TALUKS.some(
    (other) => other.id !== taluk.id && other.villages.some((v) => v.toLowerCase() === trimmed.toLowerCase()),
  );
  if (belongsElsewhereOnly) return null;

  const slug = slugifyVillage(trimmed);
  if (slug.length < 2) return null;

  return {
    location_key: `rural:${taluk.id}:${slug}`,
    taluk_id: taluk.id,
    area_type: 'rural',
    ulb_id: null,
    ward_no: null,
    village_name: trimmed,
    lat: taluk.lat,
    lng: taluk.lng,
  };
}

export function formatLocationLabel(
  loc: {
    taluk_id: string;
    area_type: AreaType;
    ulb_id?: string | null;
    ward_no?: number | null;
    village_name?: string | null;
  },
  lang: 'en' | 'kn',
): { primary: string; secondary: string } {
  const taluk = talukMap.get(loc.taluk_id);
  const talukLabel = taluk ? (lang === 'kn' ? `${taluk.name_kn} ತಾಲೂಕು` : `${taluk.name_en} Taluk`) : loc.taluk_id;

  if (loc.area_type === 'urban') {
    const ulb = taluk?.urban_bodies.find((u) => u.id === loc.ulb_id);
    const ulbLabel = ulb ? (lang === 'kn' ? ulb.name_kn : ulb.name_en) : (loc.ulb_id ?? '');
    const wardWord = lang === 'kn' ? 'ವಾರ್ಡ್' : 'Ward';
    return {
      primary: `${ulbLabel} · ${wardWord} ${loc.ward_no ?? ''}`,
      secondary: talukLabel,
    };
  }

  const villageSuffix = lang === 'kn' ? 'ಗ್ರಾಮ' : 'Village';
  return {
    primary: `${loc.village_name ?? ''} (${villageSuffix})`,
    secondary: talukLabel,
  };
}

export function describeLocationKey(key: string, lang: 'en' | 'kn'): string {
  const parts = key.split(':');
  if (parts[0] === 'urban' && parts.length === 4) {
    const [, talukId, ulbId, wardPart] = parts as [string, string, string, string];
    const wardNo = Number(wardPart.replace('ward-', ''));
    const f = formatLocationLabel({ taluk_id: talukId, area_type: 'urban', ulb_id: ulbId, ward_no: wardNo }, lang);
    return `${f.primary} (${f.secondary})`;
  }
  if (parts[0] === 'rural' && parts.length === 3) {
    const [, talukId, villageSlug] = parts as [string, string, string];
    const taluk = talukMap.get(talukId);
    const village =
      taluk?.villages.find((v) => slugifyVillage(v) === villageSlug) ??
      villageSlug
        .split('-')
        .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ''))
        .join(' ');
    const f = formatLocationLabel({ taluk_id: talukId, area_type: 'rural', village_name: village }, lang);
    return `${f.primary} (${f.secondary})`;
  }
  return key;
}
