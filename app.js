/* Ora — app logic. Three calendars (Roman, Byzantine, Sarum), daily readings, prayer flows, art, saints, audio. */
(() => {
  'use strict';
  // Do not initialize with missing startup dependencies. Keep the entry page's recovery card.
  if (typeof LitCal === 'undefined' || typeof Sarum === 'undefined' || !Sarum ||
      typeof CONTENT === 'undefined' || typeof LITDATA === 'undefined' ||
      typeof LiturgicalFormat === 'undefined' || !LiturgicalFormat ||
      typeof LiturgicalColors === 'undefined' || !LiturgicalColors ||
      typeof LitCal.byzantineSourcesReady !== 'function' || !LitCal.byzantineSourcesReady()) return;
  const L = LitCal, SA = Sarum, C = CONTENT;
  L.setData(LITDATA); SA.setData(LITDATA);

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Calendar and feast labels share a display-only capitalization rule.
  // Underlying calendar data, Scripture, and prayers remain untouched.
  const displayTitle = LiturgicalFormat.displayTitle;
  const pad = n => String(n).padStart(2, '0');
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ }
    }
  };
  const todayISO = () => { const t = new Date(); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; };
  const P = s => L.D(+s.slice(0, 4), +s.slice(5, 7), +s.slice(8, 10));
  const addISO = (s, n) => L.iso(L.add(P(s), n));
  const fmtShort = s => { const d = P(s); return `${L.DN[d.getUTCDay()].slice(0, 3)}, ${L.MN[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
  const fmtLong = s => { const d = P(s); return `${L.DN[d.getUTCDay()]}, ${L.MN[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`; };
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const COLORS = { blue: LiturgicalColors.blue, y: '#d4a017', w: '#f0e8da', r: '#a8232a', g: '#3d7a4a', v: '#6a3f9a', rose: '#d9899e', k: '#1c1c1c', gold: '#c9a227', dark: '#6b5871' };
  const col = c => COLORS[c] || COLORS.g;
  const MAJOR = /Solemnity|Principal|Great Feast|Triduum|Holy Week|Class I$/;
  const RITES = { roman: 'Roman (modern)', byz: 'Byzantine', sarum: 'Traditional' };

  /* ---------- settings & state ---------- */
  const S = Object.assign({}, L.DEFAULTS, { ascension:'sunday', corpus:'sunday', epiphany:'sunday', ladyDayTransfer: true, rite: 'roman', rate: 0.95, voice: '', readingSize: 'comfortable', theme:'system' }, store.get('ora.settings', {}));
  S.byzPascha = 'gregorian'; S.byzOldCal = false;   // Byzantine calendar on the Gregorian reckoning, matching the Roman
  if (!Object.hasOwn(RITES, S.rite)) S.rite = 'roman';
  if (!['ukrainian', 'melkite'].includes(S.byzChurch)) S.byzChurch = 'ukrainian';
  S.byzLiturgyChurch = S.byzChurch;
  S.byzAnna = 'default'; // Ukrainian and Melkite calendars observe Saint Anna on December 9.
  S.byzSource = 'edmonton';
  if (!['compact', 'comfortable', 'large'].includes(S.readingSize)) S.readingSize = 'comfortable';
  const applyReadingSize = () => document.documentElement.style.setProperty('--reading-scale', { compact: .94, comfortable: 1, large: 1.18 }[S.readingSize]);
  applyReadingSize();
  const save = () => store.set('ora.settings', S);
  if(!['system','light','dark'].includes(S.theme))S.theme='system';
  const systemAppearance=matchMedia('(prefers-color-scheme: dark)');
  const applyTheme=()=>{document.documentElement.dataset.theme=S.theme==='system'?(systemAppearance.matches?'dark':'light'):S.theme;};
  applyTheme();
  systemAppearance.addEventListener('change',applyTheme);

  // Preserve the Ukrainian/Melkite choice and move Ukrainian sources to Edmonton.
  if (!S.edmonton2026) { S.edmonton2026 = true; save(); }
  const st = { tab: 'today', date: todayISO(), followToday: true, month: null, sel: null, layers: { roman: true, byz: true, sarum: true }, readRite: S.rite || 'roman',
    prayView: 'office', liturgyView: 'byz', christmasMassForm: 'default', kind: new Date().getHours() < 14 ? 'morning' : 'evening', artShift: 0, quoteShift: 0, popeShift: 0, shour: (h => h < 4 ? 'C' : h < 6 ? 'M' : h < 9 ? 'L' : h < 16 ? 'LH' : h < 20 ? 'V' : 'C')(new Date().getHours()), active: -1, readings: {}, art: {} };

  {
    // Restore the current navigation after a refresh, without persisting the
    // selected calendar date or overriding explicit links to a tab.
    const remembered = store.get('ora.navigation', {});
    const validTabs = ['today', 'pray', 'readings', 'liturgy', 'justice', 'calendar', 'more'];
    if (validTabs.includes(remembered.tab)) st.tab = remembered.tab;
    if (['roman', 'byz', 'sarum'].includes(remembered.readRite)) st.readRite = remembered.readRite;
    if (['mass', 'byz'].includes(remembered.liturgyView)) st.liturgyView = remembered.liturgyView;
    const validDate = date => /^\d{4}-\d\d-\d\d$/.test(date || '') && +date.slice(0, 4) >= 1000 && L.iso(P(date)) === date;
    const q = new URLSearchParams(location.search), date = q.get('date');
    if (validTabs.includes(q.get('tab'))) st.tab = q.get('tab');
    if (validDate(date)) {
      st.date = date;
      st.followToday = false;
    }
    const requestedKind = q.get('kind');
    if (['morning', 'evening', 'night'].includes(requestedKind)) st.kind = requestedKind;
    else if (['readings', 'daytime', 'terce', 'sext', 'none'].includes(requestedKind)) st.kind = 'morning';
    if (Object.hasOwn(RITES, q.get('rite'))) S.rite = q.get('rite');
    if (Object.hasOwn(RITES, q.get('rite'))) st.readRite = S.rite;

    // An accepted update gets one tab-local handoff. The original link is
    // unchanged and still controls ordinary opens and subsequent reloads.
    try {
      const { oraUpdateResume, ...originalState } = history.state || {};
      if (oraUpdateResume) {
        history.replaceState(Object.keys(originalState).length ? originalState : null, '');
        if (validTabs.includes(oraUpdateResume.tab)) st.tab = oraUpdateResume.tab;
        if (Object.hasOwn(RITES, oraUpdateResume.rite)) S.rite = oraUpdateResume.rite;
        if (Object.hasOwn(RITES, oraUpdateResume.readRite)) st.readRite = oraUpdateResume.readRite;
        if (['mass', 'byz'].includes(oraUpdateResume.liturgyView)) st.liturgyView = oraUpdateResume.liturgyView;
        if (['morning', 'evening', 'night'].includes(oraUpdateResume.kind)) st.kind = oraUpdateResume.kind;
        if (['M', 'L', 'LH', 'V', 'C'].includes(oraUpdateResume.shour)) st.shour = oraUpdateResume.shour;
        if (oraUpdateResume.followToday === true) {
          st.date = todayISO();
          st.followToday = true;
        } else if (validDate(oraUpdateResume.date)) {
          st.date = oraUpdateResume.date;
          st.followToday = false;
        }
      }
    } catch (_) { /* the day's reader still opens if history state is unavailable */ }
  }

  /* ---------- calendar data ---------- */
  const infoCache = new Map();
  const cacheKey = iso => iso + JSON.stringify([S.ascension, S.corpus, S.epiphany, S.byzPascha, S.byzOldCal, S.byzChurch, S.byzAnna, S.ladyDayTransfer]);
  function dayInfo(iso) {
    const k = cacheKey(iso); if (infoCache.has(k)) return infoCache.get(k);
    const d = P(iso), v = { iso, roman: L.roman(d, S), byz: L.byzantine(d, S), sarum: SA.sarum(d, S), ugcc: userEvents(LITDATA.ugcc, iso) };
    infoCache.set(k, v); return v;
  }
  function userEvents(list, iso) {
    const day = [], span = [], d0 = P(iso);
    for (const [a, b, n] of list) {
      if (iso < a || iso >= b) continue;
      (Math.round((P(b) - P(a)) / 864e5) <= 1 ? day : span).push({ n, a, b });
    }
    return { day, span };
  }
  function tagsFor(v) {
    const t = new Set(['general']), r = v.roman, b = v.byz, s = (r.season || '').toLowerCase(), title = (r.title + ' ' + b.title).toLowerCase();
    if (/advent/.test(s)) t.add('advent'); if (/christmas/.test(s)) t.add('christmas');
    if (/holy week|triduum/.test(s)) t.add('holyweek'); else if (/lent/.test(s)) t.add('lent');
    if (/easter/.test(s)) t.add('easter'); if (/pentecost/.test(title) && !/after pentecost|sunday after/.test(title)) t.add('pentecost');
    if (/great and holy|holy week|palm/.test(b.title.toLowerCase())) t.add('holyweek');
    if (/triodion/.test((b.season || '').toLowerCase()) && !t.has('holyweek')) t.add('lent');
    if (/pentecostarion/.test((b.season || '').toLowerCase())) t.add('easter');
    if (/epiphany|theophany|baptism/.test(title)) t.add('epiphany');
    if (/transfiguration/.test(title)) t.add('transfiguration'); if (/assumption|dormition/.test(title)) t.add('dormition');
    if (/michael|michaelmas/.test(title)) t.add('michaelmas'); if (/nicholas/.test(title)) t.add('nicholas');
    if (/virgin mary|mother of god|theotokos|lady day|annunciation|immaculate|our lady|nativity of the virgin/.test(title)) t.add('marian');
    return t;
  }
  /* day-by-day rotation: key starts with the ISO date, so each day moves one step through the list (no repeats until it wraps) */
  const mix = s => { let h = hash(s); h ^= h >>> 16; h = Math.imul(h, 0x45d9f3b) >>> 0; h ^= h >>> 16; return h >>> 0; };
  function pick(list, key, shift, tags, rite) {
    const day = Math.round(P(key.slice(0, 10)).getTime() / 864e5), salt = mix(key.slice(10));
    let pool = list.filter(x => x.tags && x.tags.some(g => g !== 'general' && tags.has(g)));
    if (!pool.length || mix(key) % 3 === 0) pool = list.filter(x => !x.tags || x.tags.includes('general') || x.tags.some(g => tags.has(g)));
    if (rite) { const pref = rite === 'byz' ? 'East' : null; if (pref) { const e = pool.filter(x => x.tr === pref); if (e.length && mix(key + 'x') % 3 !== 0) pool = e; } }
    return pool[(((day + salt + shift) % pool.length) + pool.length) % pool.length];
  }
  // Restrict saint quotations to the chosen tradition; seasonal tags rank within that pool.
  // Roman includes the full Catholic collection; Byzantine uses early Eastern Fathers;
  // Traditional uses Western saints whose lives ended before AD 1500.
  const EARLY_WEST = new Set([
    'St. Augustine of Hippo', 'St. Thomas Aquinas', 'St. Benedict of Nursia',
    'St. Bernard of Clairvaux', 'St. Jerome', 'St. Irenaeus of Lyons',
    'St. Francis of Assisi', 'St. Clare of Assisi'
  ]);
  const quoteEligible = (q, rite) => rite === 'byz' ? q.tr === 'East'
    : rite === 'sarum' ? q.tr === 'West' && EARLY_WEST.has(q.s)
    : q.tr === 'West' || q.tr === 'East';
  const quoteFor = (v, rite) => {
    const eligible = C.QUOTES.filter(q => quoteEligible(q, rite));
    return pick(eligible, v.iso + rite, st.quoteShift, tagsFor(v), null);
  };
  // Seasonal works lead the deck; Another can reach every eligible artwork.
  const artFor = (v, rite) => {
    const ordered = SacredArt.order(C.ART, rite, v.iso, tagsFor(v));
    if (!ordered.length) return null;
    const start = ((st.artShift % ordered.length) + ordered.length) % ordered.length;
    const deck = ordered.slice(start).concat(ordered.slice(0, start));
    return deck.find(a => !st.art[a.q] || st.art[a.q] === 'loading' || st.art[a.q].img) || ordered[start];
  };

  /* ---------- readings ---------- */
  /* Roman readings come from readings.json, built daily from the official USCCB RSS feed by fetch_readings.py.
     Fallbacks: the public citations API, then plain links. */
  const READINGS_API = 'https://cpbjr.github.io/catholic-readings-api/readings';
  const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
  // Source: USCCB Lectionary 41 for Holy Saturday, March 27, 2027.
  const EASTER_VIGIL_2027 = '2027-03-27';
  const christmasMass = iso => iso.slice(5) === '12-25';
  const CHRISTMAS_DAY_LABEL = 'Mass during the Day';
  const CHRISTMAS_EVE_2026 = '2026-12-24';
  const CHRISTMAS_DAY_2026 = '2026-12-25';
  const CHRISTMAS_EVE_2027 = '2027-12-24';
  const CHRISTMAS_DAY_2027 = '2027-12-25';
  const isChristmasEveMass = iso => iso === CHRISTMAS_EVE_2026 || iso === CHRISTMAS_EVE_2027;
  const CHRISTMAS_DAY_TRACK_2026 = '2439185304';
  const CHRISTMAS_EVE_MORNING = Object.freeze({
    first: '2 Samuel 7:1-5, 8b-12, 14a, 16',
    psalm: 'Psalm 89:2-3, 4-5, 27 and 29',
    gospel: 'Luke 1:67-79',
    sourceNote: 'Thursday of the Fourth Week of Advent · U.S. Lectionary 200.',
    track: '2439184818'
  });
  const CHRISTMAS_MASS_FORMS = {
    [CHRISTMAS_EVE_2026]: {
      defaultLabel: 'Mass in the Morning',
      alternatives: {
        vigil: {
          label: 'Christmas Vigil Mass',
          first: 'Isaiah 62:1-5',
          psalm: 'Psalm 89:4-5, 16-17, 27, 29',
          second: 'Acts 13:16-17, 22-25',
          gospel: 'Matthew 1:1-25 or Matthew 1:18-25',
          sourceNote: 'Christmas Eve Vigil · U.S. Lectionary 13.',
          source: 'https://bible.usccb.org/bible/readings/122526-Vigil.cfm',
          podcast: 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-25-2026-vigil',
          track: '2439185064'
        }
      }
    },
    [CHRISTMAS_DAY_2026]: {
      defaultLabel: CHRISTMAS_DAY_LABEL,
      alternatives: {
        night: {
          label: 'Mass during the Night',
          first: 'Isaiah 9:1-6',
          psalm: 'Psalm 96:1-2, 2-3, 11-12, 13',
          second: 'Titus 2:11-14',
          acclamation: 'Luke 2:10-11',
          gospel: 'Luke 2:1-14',
          sourceNote: 'Christmas Mass during the Night · U.S. Lectionary 14.',
          source: 'https://bible.usccb.org/bible/readings/122526-Night.cfm',
          podcast: 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-25-2026-night',
          track: '2439185385'
        },
        dawn: {
          label: 'Mass at Dawn',
          first: 'Isaiah 62:11-12',
          psalm: 'Psalm 97:1, 6, 11-12',
          second: 'Titus 3:4-7',
          acclamation: 'Luke 2:14',
          gospel: 'Luke 2:15-20',
          sourceNote: 'Christmas Mass at Dawn · U.S. Lectionary 15.',
          source: 'https://bible.usccb.org/bible/readings/122526-Dawn.cfm',
          podcast: 'https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-december-25-2026-dawn',
          track: '2439185202'
        }
      }
    }
  };
  const christmas2027References = (mass, form) => {
    const {podcast, track, ...references} = mass;
    return {...references, source: `https://bible.usccb.org/bible/readings/122527-${form}.cfm`};
  };
  CHRISTMAS_MASS_FORMS[CHRISTMAS_EVE_2027] = {
    defaultLabel: 'Mass in the Morning',
    alternatives: {vigil: christmas2027References(CHRISTMAS_MASS_FORMS[CHRISTMAS_EVE_2026].alternatives.vigil, 'Vigil')}
  };
  CHRISTMAS_MASS_FORMS[CHRISTMAS_DAY_2027] = {
    defaultLabel: CHRISTMAS_DAY_LABEL,
    alternatives: {
      night: christmas2027References(CHRISTMAS_MASS_FORMS[CHRISTMAS_DAY_2026].alternatives.night, 'Night'),
      dawn: christmas2027References(CHRISTMAS_MASS_FORMS[CHRISTMAS_DAY_2026].alternatives.dawn, 'Dawn')
    }
  };
  const christmasAlternate = (iso, form) => CHRISTMAS_MASS_FORMS[iso]?.alternatives[form];
  function christmasFormLabel(iso, form) {
    const label = christmasAlternate(iso, form)?.label || CHRISTMAS_MASS_FORMS[iso]?.defaultLabel;
    return christmasMass(iso) ? `Christmas ${label || CHRISTMAS_DAY_LABEL}` : label || '';
  }
  // The USCCB publishes two different Masses on each of these dates.
  const ASCENSION_2027 = {
    first: 'Acts 1:1-11',
    psalm: 'Psalm 47:2-3, 6-7, 8-9',
    second: 'Ephesians 1:17-23 or Ephesians 4:1-13 or Ephesians 4:1-7, 11-13',
    acclamation: 'Matthew 28:19a, 20b',
    gospel: 'Mark 16:15-20',
    sourceNote: 'Ascension of the Lord · U.S. Lectionary 58.',
    solemnity: true
  };
  const ASCENSION_READINGS_2027 = {
    '2027-05-06': {
      thursday: {...ASCENSION_2027, page:'050627-Ascension'},
      sunday: {
        first:'Acts 18:1-8', psalm:'Psalm 98:1, 2-3ab, 3cd-4',
        acclamation:'See John 14:18', gospel:'John 16:16-20',
        sourceNote:'Thursday of the Sixth Week of Easter · U.S. Lectionary 294.', page:'050627-Thursday.cfm'
      }
    },
    '2027-05-09': {
      thursday: {
        first:'Acts 1:15-17, 20a, 20c-26', psalm:'Psalm 103:1-2, 11-12, 19-20',
        second:'1 John 4:11-16', acclamation:'Cf. John 14:18', gospel:'John 17:11b-19',
        sourceNote:'Seventh Sunday of Easter · U.S. Lectionary 60.', page:'050927-Sunday.cfm'
      },
      sunday: {...ASCENSION_2027, page:'050927-Ascension.cfm'}
    }
  };
  const ascensionMass = iso => ASCENSION_READINGS_2027[iso]?.[S.ascension === 'thursday' ? 'thursday' : 'sunday'];
  // 2027 U.S. liturgical calendar, printed p. 27, and the dated USCCB Lectionary pages.
  const PENTECOST_VIGIL_DATE = '2027-05-15', PENTECOST_DAY_DATE = '2027-05-16';
  const PENTECOST_DAY_GOSPELS = ['John 20:19-23', 'John 15:26-27; 16:12-15'];
  const PENTECOST_DAY_MASS = {
    first: 'Acts 2:1-11', psalm: 'Psalm 104:1, 24, 29-30, 31, 34',
    second: '1 Corinthians 12:3b-7, 12-13 or Galatians 5:16-25',
    gospel: PENTECOST_DAY_GOSPELS.join(' or '),
    sourceNote: 'Pentecost Mass during the Day · U.S. Lectionary 63. Follow the USCCB link for the Sequence and full readings.',
    page: '051627-Day.cfm'
  };
  const EPIPHANY_MASS = {
    first: 'Isaiah 60:1-6', psalm: 'Psalm 72:1-2, 7-8, 10-11, 12-13', second: 'Ephesians 3:2-3a, 5-6',
    acclamation: 'Matthew 2:2', gospel: 'Matthew 2:1-12', sourceNote: 'Epiphany of the Lord · Roman Lectionary 20.'
  };
  // Roman Lectionary 212–214 begin on Jan 7 where Epiphany is kept on Jan 6.
  // Compare USCCB's 2027 calendar and Vatican News's Italian readings for Jan 3–9.
  const AFTER_EPIPHANY_212 = {
    first: '1 John 3:22-4:6', psalm: 'Psalm 2:7bc-8, 10-12a', acclamation: 'See Matthew 4:23',
    gospel: 'Matthew 4:12-17, 23-25', sourceNote: 'After Epiphany · Roman Lectionary 212.'
  };
  const AFTER_EPIPHANY_213 = {
    first: '1 John 4:7-10', psalm: 'Psalm 72:1-2, 3-4, 7-8', acclamation: 'Luke 4:18',
    gospel: 'Mark 6:34-44', sourceNote: 'After Epiphany · Roman Lectionary 213.'
  };
  const AFTER_EPIPHANY_214 = {
    first: '1 John 4:11-18', psalm: 'Psalm 72:1-2, 10, 12-13', acclamation: '1 Timothy 3:16',
    gospel: 'Mark 6:45-52', sourceNote: 'After Epiphany · Roman Lectionary 214.'
  };
  const EPIPHANY_READINGS_2027 = {
    '2027-01-03': {
      sunday: EPIPHANY_MASS,
      jan6: {
        first: 'Sirach 24:1-2, 8-12', psalm: 'Psalm 147:12-13, 14-15, 19-20', second: 'Ephesians 1:3-6, 15-18',
        acclamation: 'See 1 Timothy 3:16', gospel: 'John 1:1-18', sourceNote: 'Second Sunday after Christmas · Roman Lectionary 19.'
      }
    },
    '2027-01-04': {
      sunday: AFTER_EPIPHANY_212,
      jan6: {first: '1 John 3:7-10', psalm: 'Psalm 98:1, 7-8, 9', gospel: 'John 1:35-42', sourceNote: 'Before Epiphany · Roman Lectionary 207.'}
    },
    '2027-01-05': {
      sunday: AFTER_EPIPHANY_213,
      jan6: {first: '1 John 3:11-21', psalm: 'Psalm 100:1b-2, 3, 4, 5', gospel: 'John 1:43-51', sourceNote: 'Before Epiphany · Roman Lectionary 208.'}
    },
    '2027-01-06': {sunday: AFTER_EPIPHANY_214, jan6: EPIPHANY_MASS},
    '2027-01-07': {
      sunday: {
        first: '1 John 4:19-5:4', psalm: 'Psalm 72:1-2, 14 and 15bc, 17', acclamation: 'Luke 4:18',
        gospel: 'Luke 4:14-22', sourceNote: 'After Epiphany · Roman Lectionary 215.'
      },
      jan6: AFTER_EPIPHANY_212
    },
    '2027-01-08': {
      sunday: {
        first: '1 John 5:5-13', psalm: 'Psalm 147:12-13, 14-15, 19-20', acclamation: 'See Matthew 4:23',
        gospel: 'Luke 5:12-16', sourceNote: 'After Epiphany · Roman Lectionary 216.'
      },
      jan6: AFTER_EPIPHANY_213
    },
    '2027-01-09': {
      sunday: {
        first: '1 John 5:14-21', psalm: 'Psalm 149:1-2, 3-4, 5-6a and 9b', acclamation: 'Matthew 4:16',
        gospel: 'John 3:22-30', sourceNote: 'After Epiphany · Roman Lectionary 217.'
      },
      jan6: AFTER_EPIPHANY_214
    }
  };
  const usesFixedEpiphany = iso => EPIPHANY_READINGS_2027[iso] && S.epiphany === 'jan6';
  const ADVENT_MONDAY_2027 = '2027-11-29';
  const ADVENT_MONDAY_2027_MASS = {
    first: 'Isaiah 2:1-5', psalm: 'Psalm 122:1-2, 3-4b, 4cd-5, 6-7, 8-9',
    acclamation: 'See Psalm 80:4', gospel: 'Matthew 8:5-11',
    sourceNote: 'The U.S. calendar appoints Isaiah 2:1–5 for this Year C Monday (Lectionary 175). The matching USCCB reference is linked below.'
  };
  const IRENAEUS_DAY_2027 = '2027-06-28';
  const PETER_PAUL_DAY_2027 = '2027-06-29';
  const PETER_PAUL_READINGS_2027 = {
    [IRENAEUS_DAY_2027]: {
      first: 'Genesis 18:16-33', psalm: 'Psalm 103:1b-2, 3-4, 8-9, 10-11',
      acclamation: 'Psalm 95:8', gospel: 'Matthew 8:18-22',
      sourceNote: 'Saint Irenaeus, daytime · U.S. Lectionary 377.'
    },
    [PETER_PAUL_DAY_2027]: {
      first: 'Acts 12:1-11', psalm: 'Psalm 34:2-3, 4-5, 6-7, 8-9',
      second: '2 Timothy 4:6-8, 17-18', acclamation: 'Matthew 16:18', gospel: 'Matthew 16:13-19',
      page: '062927-Day.cfm', sourceNote: 'Saints Peter and Paul, Mass during the Day · U.S. Lectionary 591.'
    }
  };
  const TRANSFIGURATION_2027 = '2027-08-06';
  const TRANSFIGURATION_2027_MASS = Object.freeze({
    first: 'Daniel 7:9-10, 13-14', psalm: 'Psalm 97:1-2, 5-6, 9',
    second: '2 Peter 1:16-19', acclamation: 'Matthew 17:5', gospel: 'Mark 9:2-10',
    sourceNote: 'Transfiguration of the Lord, Year B · U.S. Lectionary 614.'
  });
  const VISITATION_2027 = '2027-05-31';
  const VISITATION_2027_FIRST_READINGS = ['Zephaniah 3:14-18a', 'Romans 12:9-16'];
  const VISITATION_2027_MASS = Object.freeze({
    first: VISITATION_2027_FIRST_READINGS.join(' or '), psalm: 'Isaiah 12:2-3, 4bcd, 5-6',
    acclamation: 'See Luke 1:45', gospel: 'Luke 1:39-56',
    sourceNote: 'Visitation of the Blessed Virgin Mary · U.S. Lectionary 572.'
  });
  const SORROWS_2027 = '2027-09-15';
  const SORROWS_2027_GOSPELS = ['John 19:25-27', 'Luke 2:33-35'];
  const SORROWS_2027_MASS = Object.freeze({
    first: '1 Timothy 3:14-16', psalm: 'Psalm 111:1-2, 3-4, 5-6',
    gospel: SORROWS_2027_GOSPELS.join(' or '),
    sourceNote: 'Our Lady of Sorrows · U.S. Lectionary 445/639. See the USCCB page for the optional Sequence and Gospel Acclamation.'
  });
  const NOVEMBER_18_2027 = '2027-11-18';
  const NOVEMBER_18_2027_MASS = Object.freeze({
    first: '1 Maccabees 2:15-29', psalm: 'Psalm 50:1b-2, 5-6, 14-15',
    acclamation: 'Psalm 95:8', gospel: 'Luke 19:41-44',
    sourceNote: 'Thursday of the Thirty-third Week in Ordinary Time · U.S. Lectionary 500.'
  });
  // Dated USCCB pages: 101827.cfm and 102827.cfm.
  const OCTOBER_FEAST_READINGS_2027 = Object.freeze({
    '2027-10-18': Object.freeze({
      first: '2 Timothy 4:10-17b', psalm: 'Psalm 145:10-11, 12-13, 17-18',
      acclamation: 'See John 15:16', gospel: 'Luke 10:1-9',
      sourceNote: 'Feast of Saint Luke, Evangelist · U.S. Lectionary 661.'
    }),
    '2027-10-28': Object.freeze({
      first: 'Ephesians 2:19-22', psalm: 'Psalm 19:2-3, 4-5',
      acclamation: 'See Te Deum', gospel: 'Luke 6:12-16',
      sourceNote: 'Feast of Saints Simon and Jude, Apostles · U.S. Lectionary 666.'
    })
  });
  const CHRISTMAS_EVE_2027_MORNING = Object.freeze({
    first: CHRISTMAS_EVE_MORNING.first, psalm: CHRISTMAS_EVE_MORNING.psalm,
    gospel: CHRISTMAS_EVE_MORNING.gospel,
    sourceNote: 'Friday of the Fourth Week of Advent · U.S. Lectionary 200.'
  });
  // USCCB 120827.cfm, U.S. Lectionary 689.
  const IMMACULATE_CONCEPTION_2027 = '2027-12-08';
  const IMMACULATE_CONCEPTION_MASS_2027 = Object.freeze({
    first: 'Genesis 3:9-15, 20', psalm: 'Psalm 98:1, 2-3ab, 3cd-4',
    second: 'Ephesians 1:3-6, 11-12', acclamation: 'See Luke 1:28', gospel: 'Luke 1:26-38',
    sourceNote: 'Immaculate Conception of the Blessed Virgin Mary · U.S. Lectionary 689.'
  });
  // USCCB 032627.cfm, U.S. Lectionary 40, Celebration of the Lord’s Passion.
  const GOOD_FRIDAY_2027 = '2027-03-26';
  const GOOD_FRIDAY_READINGS_2027 = Object.freeze({
    first: 'Isaiah 52:13-53:12',
    psalm: 'Psalm 31:2, 6, 12-13, 15-16, 17, 25',
    second: 'Hebrews 4:14-16; 5:7-9',
    acclamation: 'Philippians 2:8-9',
    gospel: 'John 18:1-19:42',
    sourceNote: 'Celebration of the Lord’s Passion · U.S. Lectionary 40 · verified references only.'
  });
  // USCCB 021427.cfm, U.S. Lectionary 23 (Year B).
  const FIRST_LENT_SUNDAY_2027 = '2027-02-14';
  const FIRST_LENT_MASS_2027 = Object.freeze({
    first: 'Genesis 9:8-15', psalm: 'Psalm 25:4-5, 6-7, 8-9',
    second: '1 Peter 3:18-22', acclamation: 'Matthew 4:4b', gospel: 'Mark 1:12-15',
    sourceNote: 'First Sunday of Lent · U.S. Lectionary 23.'
  });
  // USCCB 122026.cfm and its dated USCCB podcast; Lectionary 11, Year B.
  const FOURTH_ADVENT_2026 = '2026-12-20';
  const FOURTH_ADVENT_MASS_2026 = Object.freeze({
    first: '2 Samuel 7:1-5, 8b-12, 14a, 16', psalm: 'Psalm 89:2-3, 4-5, 27, 29',
    second: 'Romans 16:25-27', acclamation: 'Luke 1:38', gospel: 'Luke 1:26-38',
    track: '2439184323', sourceNote: 'Fourth Sunday of Advent · U.S. Lectionary 11.'
  });
  const LATE_MAY_SOLEMNITY_MASSES_2027 = Object.freeze({
    // Dated USCCB pages 052327.cfm and 053027.cfm.
    '2027-05-23': Object.freeze({
      first: 'Deuteronomy 4:32-34, 39-40', psalm: 'Psalm 33:4-5, 6, 9, 18-19, 20, 22',
      second: 'Romans 8:14-17', acclamation: 'Revelation 1:8', gospel: 'Matthew 28:16-20',
      sourceNote: 'The Most Holy Trinity · U.S. Lectionary 165.'
    }),
    '2027-05-30': Object.freeze({
      first: 'Exodus 24:3-8', psalm: 'Psalm 116:12-13, 15-16, 17-18',
      second: 'Hebrews 9:11-15', acclamation: 'John 6:51', gospel: 'Mark 14:12-16, 22-26',
      sourceNote: 'The Most Holy Body and Blood of Christ · U.S. Lectionary 168.'
    })
  });
  const ADVENT_DEC22_23_MASSES_2026 = Object.freeze({
    // Dated USCCB pages and their corresponding official podcasts.
    '2026-12-22': Object.freeze({
      first: '1 Samuel 1:24-28', psalm: '1 Samuel 2:1, 4-5, 6-7, 8abcd',
      acclamation: 'O King of all nations', gospel: 'Luke 1:46-56',
      track: '2439184614', sourceNote: 'Fourth Week of Advent · U.S. Lectionary 198.'
    }),
    '2026-12-23': Object.freeze({
      first: 'Malachi 3:1-4, 23-24', psalm: 'Psalm 25:4-5ab, 8-9, 10 and 14',
      acclamation: 'O King of all nations', gospel: 'Luke 1:57-66',
      track: '2439184740', sourceNote: 'Fourth Week of Advent · U.S. Lectionary 199.'
    })
  });
  const selectedMass = iso => (iso === CHRISTMAS_EVE_2026 ? CHRISTMAS_EVE_MORNING : iso === PENTECOST_DAY_DATE ? PENTECOST_DAY_MASS : null) ||
    (iso === ADVENT_MONDAY_2027 ? ADVENT_MONDAY_2027_MASS : null) || PETER_PAUL_READINGS_2027[iso] ||
    (iso === CHRISTMAS_EVE_2027 ? CHRISTMAS_EVE_2027_MORNING : null) ||
    (iso === TRANSFIGURATION_2027 ? TRANSFIGURATION_2027_MASS : null) ||
    (iso === VISITATION_2027 ? VISITATION_2027_MASS : null) ||
    (iso === SORROWS_2027 ? SORROWS_2027_MASS : null) ||
    (iso === NOVEMBER_18_2027 ? NOVEMBER_18_2027_MASS : null) || OCTOBER_FEAST_READINGS_2027[iso] ||
    (iso === IMMACULATE_CONCEPTION_2027 ? IMMACULATE_CONCEPTION_MASS_2027 : null) ||
    (iso === GOOD_FRIDAY_2027 ? GOOD_FRIDAY_READINGS_2027 : null) ||
    (iso === FIRST_LENT_SUNDAY_2027 ? FIRST_LENT_MASS_2027 : null) ||
    (iso === FOURTH_ADVENT_2026 ? FOURTH_ADVENT_MASS_2026 : null) || LATE_MAY_SOLEMNITY_MASSES_2027[iso] ||
    ADVENT_DEC22_23_MASSES_2026[iso] || ascensionMass(iso) || EPIPHANY_READINGS_2027[iso]?.[usesFixedEpiphany(iso) ? 'jan6' : 'sunday'];
  const romanReadingSource = iso => {
    if (usesFixedEpiphany(iso)) return {
      url: `https://www.vaticannews.va/it/vangelo-del-giorno-e-parola-del-giorno/${iso.replace(/-/g, '/')}.html`,
      label: 'Vatican News (Italian)'
    };
    const date = iso.slice(5, 7) + iso.slice(8, 10) + iso.slice(2, 4);
    const page = selectedMass(iso)?.page || `${date}${christmasMass(iso) ? '-Day' : ''}.cfm`;
    return {url: `https://bible.usccb.org/bible/readings/${page}`, label: 'USCCB page'};
  };
  const usccbAudio = (iso, suffix) => {
    const [year, month, day] = iso.split('-');
    const variant = christmasMass(iso) ? 'day' : isChristmasEveMass(iso) ? '' : suffix;
    const ending = typeof variant === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(variant) ? `-${variant}` : '';
    return `https://bible.usccb.org/podcasts/audio/daily-mass-reading-podcast-${MONTHS[+month - 1]}-${+day}-${year}${ending}`;
  };
  const officialTrack = (iso, record) => {
    const track = String(record?.audio || '');
    if (!/^\d+$/.test(track)) return '';
    const adventMass = iso === FOURTH_ADVENT_2026 ? FOURTH_ADVENT_MASS_2026 : ADVENT_DEC22_23_MASSES_2026[iso];
    if (adventMass)
      return track === adventMass.track && !record.audio_suffix &&
        (!record.sections?.length || hasReadingSections(record, iso)) ? track : '';
    if (iso === ADVENT_MONDAY_2027)
      return !record.audio_suffix && hasReadingSections(record, iso) ? track : '';
    if (PETER_PAUL_READINGS_2027[iso]) {
      const suffix = record.audio_suffix || '';
      if (suffix && !(iso === PETER_PAUL_DAY_2027 && suffix === 'day')) return '';
      return hasReadingSections(record, iso) ||
        (iso === PETER_PAUL_DAY_2027 && suffix === 'day' && !record.sections?.length) ? track : '';
    }
    if (iso === GOOD_FRIDAY_2027)
      return !record.audio_suffix && (!record.sections?.length || hasReadingSections(record, iso)) ? track : '';
    if (iso === TRANSFIGURATION_2027 || iso === VISITATION_2027 || iso === SORROWS_2027 || iso === NOVEMBER_18_2027 || iso === IMMACULATE_CONCEPTION_2027 || iso === FIRST_LENT_SUNDAY_2027 || LATE_MAY_SOLEMNITY_MASSES_2027[iso] || OCTOBER_FEAST_READINGS_2027[iso])
      return !record.audio_suffix && (!record.sections?.length || hasReadingSections(record, iso)) ? track : '';
    if (iso === CHRISTMAS_EVE_2026) return track === CHRISTMAS_EVE_MORNING.track ? track : '';
    if (iso === CHRISTMAS_EVE_2027)
      return !record.audio_suffix && (!record.sections?.length || hasReadingSections(record, iso)) ? track : '';
    if (iso === CHRISTMAS_DAY_2026 && track !== CHRISTMAS_DAY_TRACK_2026) return '';
    if (iso === CHRISTMAS_DAY_2027)
      return record.audio_suffix === 'day' && (!record.sections?.length || hasReadingSections(record, iso)) ? track : '';
    if (christmasMass(iso)) return record.audio_suffix === 'day' ? track : '';
    if (iso === PENTECOST_DAY_DATE) {
      const readsDay = hasReadingSections(record, iso);
      return (record.audio_suffix === 'day' && (!record.sections?.length || readsDay) ||
        !record.audio_suffix && readsDay) ? track : '';
    }
    if (usesFixedEpiphany(iso)) return '';
    if (EPIPHANY_READINGS_2027[iso]) {
      // The USCCB's dated podcast follows the US Sunday calendar. Reject an
      // archive entry if its accompanying reading sections disagree with it.
      return !record.audio_suffix && (!record.sections?.length || hasReadingSections(record, iso)) ? track : '';
    }
    const mass = ascensionMass(iso);
    if (!mass) return track;
    if (mass.solemnity) return record.audio_suffix === 'ascension' ? track : '';
    return !record.audio_suffix && hasReadingSections(record, iso) ? track : '';
  };
  const readingRecording = reading => reading?.recording || reading?.full;
  const offerRomanReadingsAudio = (iso, track) => !usesFixedEpiphany(iso) &&
    (Boolean(track) || (!ascensionMass(iso) && iso !== PENTECOST_DAY_DATE && iso !== ADVENT_MONDAY_2027 && !PETER_PAUL_READINGS_2027[iso]));
  function romanReadingAudio(iso, recording, alternate) {
    // A date-only track does not establish that the recording is for the Vigil.
    if (iso === EASTER_VIGIL_2027) return null;
    if (alternate) {
      if (!alternate.podcast) return null;
      const label = christmasMass(iso) ? `Christmas ${alternate.label}` : alternate.label;
      return {track: alternate.track, url: alternate.podcast, label: `${label} recording`};
    }
    const track = officialTrack(iso, recording);
    if (!offerRomanReadingsAudio(iso, track)) return null;
    const label = christmasMass(iso) ? `Christmas ${CHRISTMAS_DAY_LABEL} recording`
      : track ? 'Open official recording' : '▶ Listen to daily Mass readings';
    return {track, label, url: usccbAudio(iso, OCTOBER_FEAST_READINGS_2027[iso] || iso === IMMACULATE_CONCEPTION_2027 || iso === FIRST_LENT_SUNDAY_2027 || iso === FOURTH_ADVENT_2026 || ADVENT_DEC22_23_MASSES_2026[iso] || LATE_MAY_SOLEMNITY_MASSES_2027[iso] ? undefined : recording?.audio_suffix)};
  }
  const normalizeMassCitation = cite => String(cite || '').toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, '').replace(/\.$/, '');
  function hasReadingSections(record, iso) {
    const sections = record?.sections;
    if (!Array.isArray(sections) || !sections.length) return false;
    const mass = selectedMass(iso);
    if (!mass && !christmasMass(iso)) return true;
    if (iso === GOOD_FRIDAY_2027) {
      // This is the Celebration of the Lord's Passion, not an ordinary Mass.
      // A partial Passion or mislabelled acclamation must not displace all
      // five independently verified citations, or settle the text refresh.
      const appointed = [
        [/^(?:Reading (?:1|I)|First Reading)$/i, mass.first],
        [/^(?:Responsorial Psalm|Psalm)$/i, mass.psalm],
        [/^(?:Reading (?:2|II)|Second Reading)$/i, mass.second],
        [/^(?:Verse Before the Gospel|Gospel Acclamation|Lenten Gospel Acclamation)$/i, mass.acclamation],
        [/^Gospel$/i, mass.gospel]
      ];
      return sections.length === appointed.length && appointed.every(([label, cite], i) =>
        label.test(String(sections[i]?.label || '').trim()) &&
        normalizeMassCitation(sections[i]?.cite) === normalizeMassCitation(cite) &&
        typeof sections[i]?.text === 'string' && Boolean(sections[i].text.trim()) &&
        (!sections[i].alternatives || Array.isArray(sections[i].alternatives) && !sections[i].alternatives.length));
    }
    const gospels = sections.filter(s => /^Gospel\s*$/i.test(s?.label || ''));
    if (iso === PENTECOST_DAY_DATE) {
      const pentecostCite = cite => normalizeMassCitation(cite).replace(/^jn(?=\d)/, 'john');
      const dayGospels = PENTECOST_DAY_GOSPELS.map(pentecostCite);
      return normalizeMassCitation(sections[0]?.cite) === 'acts2:1-11' && gospels.length > 0 &&
        gospels.every(s => dayGospels.includes(pentecostCite(s.cite))) &&
        !sections.some(s => pentecostCite(s?.cite).includes('john7:37-39'));
    }
    if (PETER_PAUL_READINGS_2027[iso]) {
      const canon = cite => normalizeMassCitation(cite).replace(/^(gn|mt|jn|gal)(?=\d)/,
        (_, book) => ({gn:'genesis', mt:'matthew', jn:'john', gal:'galatians'})[book]);
      const vigilCites = new Set(['acts3:1-10', 'galatians1:11-20', 'john21:15-19']);
      return canon(sections[0]?.cite) === canon(mass.first) && gospels.length > 0 &&
        gospels.every(s => canon(s.cite) === canon(mass.gospel)) &&
        !sections.some(s => vigilCites.has(canon(s?.cite)));
    }
    if (iso === SORROWS_2027) {
      const choices = SORROWS_2027_GOSPELS.map(normalizeMassCitation);
      const firstGospel = sections.indexOf(gospels[0]);
      const alternateGospels = firstGospel < 0 ? [] : sections.slice(firstGospel + 1)
        .filter(s => /^or:?\s*$/i.test(s?.label || '') && s.cite);
      return normalizeMassCitation(sections[0]?.cite) === normalizeMassCitation(mass.first) &&
        gospels.length > 0 && [...gospels, ...alternateGospels].every(s =>
          choices.includes(normalizeMassCitation(s.cite)));
    }
    if (iso === FOURTH_ADVENT_2026) {
      const seconds = sections.filter(s => /^Reading 2\s*$/i.test(s?.label || ''));
      if (seconds.length !== 1 || normalizeMassCitation(seconds[0].cite) !== normalizeMassCitation(mass.second))
        return false;
    }
    if (mass) {
      const matches = (actual, expected) => normalizeMassCitation(actual) === normalizeMassCitation(expected);
      const first = sections[0]?.cite;
      const matchesFirst = iso === VISITATION_2027 ? VISITATION_2027_FIRST_READINGS.some(cite => matches(first,cite)) : matches(first, mass.first);
      return matchesFirst && gospels.length > 0 && gospels.every(s => matches(s.cite, mass.gospel));
    }
    if (iso === CHRISTMAS_DAY_2027) {
      const dayGospels = new Set(['john1:1-18', 'john1:1-5,9-14']);
      const firstGospel = sections.indexOf(gospels[0]);
      const alternatives = firstGospel < 0 ? [] : sections.slice(firstGospel + 1)
        .filter(s => /^or:?\s*$/i.test(s?.label || '') && s.cite);
      return normalizeMassCitation(sections[0]?.cite) === 'isaiah52:7-10' &&
        gospels.length > 0 && [...gospels, ...alternatives].every(s => dayGospels.has(normalizeMassCitation(s.cite)));
    }
    // Older archives can contain a generic December 25 entry. Verify the
    // daytime citations before pairing any archived text with its podcast.
    return /^Isaiah 52:7\s*[-–—]\s*10\b/i.test(sections[0]?.cite || '') && gospels.length > 0 &&
      gospels.every(s => /^John 1:1\s*[-–—]\s*(?:18|5)\b/i.test(s.cite || ''));
  }
  const meaningfulReadingSections = record => (Array.isArray(record?.sections) ? record.sections : []).filter(section =>
    [section?.label, section?.cite, section?.text].some(value => typeof value === 'string' && value.trim()));
  const hasReadingText = section => typeof section.text === 'string' && Boolean(section.text.trim());
  const completeReadingText = record => {
    const sections = meaningfulReadingSections(record);
    return sections.length > 0 && sections.every(hasReadingText);
  };
  const readingSectionKey = section => JSON.stringify([section.label, normalizeMassCitation(section.cite)]);
  function improvesReadingText(previous, incoming) {
    const before = meaningfulReadingSections(previous).filter(hasReadingText).map(readingSectionKey);
    const after = meaningfulReadingSections(incoming).filter(hasReadingText).map(readingSectionKey);
    return after.length > before.length && before.every(key => after.includes(key));
  }
  let feed = null;
  // A successful HTTP response can still contain an empty or partial feed.
  // Never replace the last usable readings with one that has no dated text.
  const hasReadingsFeed = data => data && typeof data === 'object' && !Array.isArray(data) &&
    Object.keys(data).some(day => /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Array.isArray(data[day]?.sections) && data[day].sections.length > 0);
  const cachedFeed = () => {
    const saved = store.get('ora.feed', {});
    return hasReadingsFeed(saved) ? saved : {};
  };
  const fetchReadingsFeed = () => fetch('readings.json', { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (!hasReadingsFeed(data)) return feed || cachedFeed();
      store.set('ora.feed', data);
      return data;
    })
    .catch(() => feed || cachedFeed())
    .then(data => { feed = data; return feed; });
  let feedP = fetchReadingsFeed();
  let readingsRefreshPending = false;
  feedP.then(() => { if (st.tab === 'justice') render(); });
  const hasReadingCitations = data => data && typeof data === 'object' && !Array.isArray(data) &&
    ['first', 'psalm', 'second', 'gospel'].some(key => typeof data[key] === 'string' && data[key].trim());
  const CHRISTMAS_DAY_CITATIONS = Object.freeze({
    first: 'Isaiah 52:7-10',
    psalm: 'Psalm 98:1, 2-3, 3-4, 5-6',
    second: 'Hebrews 1:1-6',
    gospel: 'John 1:1-18 or John 1:1-5, 9-14',
    sourceNote: 'Christmas Mass during the Day · U.S. Lectionary 16.'
  });
  // Verified U.S. Lectionary references for dates that need a local fallback.
  const VERIFIED_MASS_CITATIONS = Object.freeze({
    // Dated USCCB Lectionary pages 011727.cfm, 012427.cfm and 013127.cfm (Year B).
    '2027-01-17': Object.freeze({
      first: '1 Samuel 3:3b-10, 19', psalm: 'Psalm 40:2, 4, 7-8, 8-9, 10',
      second: '1 Corinthians 6:13c-15a, 17-20', acclamation: 'John 1:41, 17b', gospel: 'John 1:35-42',
      sourceNote: 'Second Sunday in Ordinary Time · U.S. Lectionary 65.'
    }),
    '2027-01-24': Object.freeze({
      first: 'Jonah 3:1-5, 10', psalm: 'Psalm 25:4-5, 6-7, 8-9',
      second: '1 Corinthians 7:29-31', acclamation: 'Mark 1:15', gospel: 'Mark 1:14-20',
      sourceNote: 'Third Sunday in Ordinary Time · U.S. Lectionary 68.'
    }),
    '2027-01-31': Object.freeze({
      first: 'Deuteronomy 18:15-20', psalm: 'Psalm 95:1-2, 6-7, 7-9',
      second: '1 Corinthians 7:32-35', acclamation: 'Matthew 4:16', gospel: 'Mark 1:21-28',
      sourceNote: 'Fourth Sunday in Ordinary Time · U.S. Lectionary 71.'
    }),
    // Dated USCCB page 121326.cfm.
    '2026-12-13': Object.freeze({
      first: 'Isaiah 61:1-2a, 10-11', psalm: 'Luke 1:46-48, 49-50, 53-54',
      second: '1 Thessalonians 5:16-24',
      acclamation: 'Isaiah 61:1 (cited in Luke 4:18)', gospel: 'John 1:6-8, 19-28',
      sourceNote: 'Third Sunday of Advent · U.S. Lectionary 8.'
    }),
    // Dated USCCB pages 121426.cfm through 121626.cfm.
    '2026-12-14': Object.freeze({
      first: 'Numbers 24:2-7, 15-17a', psalm: 'Psalm 25:4-5ab, 6 and 7bc, 8-9',
      acclamation: 'Psalm 85:8', gospel: 'Matthew 21:23-27',
      sourceNote: 'Memorial of Saint John of the Cross · U.S. Lectionary 187.'
    }),
    '2026-12-15': Object.freeze({
      first: 'Zephaniah 3:1-2, 9-13', psalm: 'Psalm 34:2-3, 6-7, 17-18, 19 and 23',
      acclamation: 'Come, O Lord, do not delay', gospel: 'Matthew 21:28-32',
      sourceNote: 'Tuesday of the Third Week of Advent · U.S. Lectionary 188.'
    }),
    '2026-12-16': Object.freeze({
      first: 'Isaiah 45:6c-8, 18, 21c-25', psalm: 'Psalm 85:9ab, 10, 11-12, 13-14',
      acclamation: 'See Isaiah 40:9-10', gospel: 'Luke 7:18b-23',
      sourceNote: 'Wednesday of the Third Week of Advent · U.S. Lectionary 189.'
    }),
    // Dated USCCB page 121726.cfm.
    '2026-12-17': Object.freeze({
      first: 'Genesis 49:2, 8-10', psalm: 'Psalm 72:1-2, 3-4ab, 7-8, 17',
      acclamation: 'O Wisdom of our God Most High', gospel: 'Matthew 1:1-17',
      sourceNote: 'Thursday of the Third Week of Advent · U.S. Lectionary 193.'
    }),
    // Dated USCCB page 121826.cfm.
    '2026-12-18': Object.freeze({
      first: 'Jeremiah 23:5-8', psalm: 'Psalm 72:1-2, 12-13, 18-19',
      acclamation: 'O Leader of the House of Israel', gospel: 'Matthew 1:18-25',
      sourceNote: 'Friday of the Third Week of Advent · U.S. Lectionary 194.'
    }),
    // Dated USCCB pages 121926.cfm and 122126.cfm. Acclamation incipits only.
    '2026-12-19': Object.freeze({
      first: 'Judges 13:2-7, 24-25a', psalm: 'Psalm 71:3-4a, 5-6ab, 16-17',
      acclamation: 'O Root of Jesse', gospel: 'Luke 1:5-25',
      sourceNote: 'Saturday of the Third Week of Advent · U.S. Lectionary 195.'
    }),
    '2026-12-21': Object.freeze({
      first: 'Song of Songs 2:8-14 or Zephaniah 3:14-18a', psalm: 'Psalm 33:2-3, 11-12, 20-21',
      acclamation: 'O Emmanuel', gospel: 'Luke 1:39-45',
      sourceNote: 'Monday of the Fourth Week of Advent · U.S. Lectionary 197.'
    }),
    // Dated USCCB pages 122626.cfm through 010227.cfm and 011027.cfm, checked December 11, 2026.
    // Options are listed in printed order; acclamations without a printed citation use their incipit.
    '2026-12-26': Object.freeze({
      first: 'Acts 6:8-10; 7:54-59', psalm: 'Psalm 31:3cd-4, 6 and 8ab, 16bc and 17',
      acclamation: 'Psalm 118:26a, 27a', gospel: 'Matthew 10:17-22',
      sourceNote: 'Feast of Saint Stephen, First Martyr · U.S. Lectionary 696.'
    }),
    '2026-12-27': Object.freeze({
      first: 'Sirach 3:2-6, 12-14 or Genesis 15:1-6; 21:1-3',
      psalm: 'Psalm 128:1-2, 3, 4-5 or Psalm 105:1-2, 3-4, 5-6, 8-9',
      second: 'Colossians 3:12-21 or Colossians 3:12-17 or Hebrews 11:8, 11-12, 17-19',
      acclamation: 'Colossians 3:15a, 16a or Hebrews 1:1-2', gospel: 'Luke 2:22-40 or Luke 2:22, 39-40',
      sourceNote: 'The Holy Family of Jesus, Mary and Joseph · U.S. Lectionary 17.'
    }),
    '2026-12-28': Object.freeze({
      first: '1 John 1:5—2:2', psalm: 'Psalm 124:2-3, 4-5, 7cd-8',
      acclamation: 'We praise you, O God', gospel: 'Matthew 2:13-18',
      sourceNote: 'Feast of the Holy Innocents, Martyrs · U.S. Lectionary 698.'
    }),
    '2026-12-29': Object.freeze({
      first: '1 John 2:3-11', psalm: 'Psalm 96:1-2a, 2b-3, 5b-6',
      acclamation: 'Luke 2:32', gospel: 'Luke 2:22-35',
      sourceNote: 'Fifth Day in the Octave of Christmas · U.S. Lectionary 202.'
    }),
    '2026-12-30': Object.freeze({
      first: '1 John 2:12-17', psalm: 'Psalm 96:7-8a, 8b-9, 10',
      acclamation: 'A holy day has dawned upon us', gospel: 'Luke 2:36-40',
      sourceNote: 'Sixth Day in the Octave of Christmas · U.S. Lectionary 203.'
    }),
    '2026-12-31': Object.freeze({
      first: '1 John 2:18-21', psalm: 'Psalm 96:1-2, 11-12, 13',
      acclamation: 'John 1:14a, 12a', gospel: 'John 1:1-18',
      sourceNote: 'Seventh Day in the Octave of Christmas · U.S. Lectionary 204.'
    }),
    '2027-01-01': Object.freeze({
      first: 'Numbers 6:22-27', psalm: 'Psalm 67:2-3, 5, 6, 8', second: 'Galatians 4:4-7',
      acclamation: 'Hebrews 1:1-2', gospel: 'Luke 2:16-21',
      sourceNote: 'Solemnity of Mary, the Holy Mother of God · U.S. Lectionary 18.'
    }),
    '2027-01-02': Object.freeze({
      first: '1 John 2:22-28', psalm: 'Psalm 98:1, 2-3ab, 3cd-4',
      acclamation: 'Hebrews 1:1-2', gospel: 'John 1:19-28',
      sourceNote: 'Memorial of Saints Basil the Great and Gregory Nazianzen · U.S. Lectionary 205.'
    }),
    '2027-01-10': Object.freeze({
      first: 'Isaiah 42:1-4, 6-7 or Isaiah 55:1-11',
      psalm: 'Psalm 29:1-2, 3-4, 3, 9-10 or Isaiah 12:2-3, 4bcd, 5-6',
      second: 'Acts 10:34-38 or 1 John 5:1-9', acclamation: 'See Mark 9:7 or Cf. John 1:29',
      gospel: 'Mark 1:7-11',
      sourceNote: 'The Baptism of the Lord · U.S. Lectionary 21.'
    }),
    // U.S. Lectionary 593: https://bible.usccb.org/bible/readings/070327.cfm
    '2027-07-03': Object.freeze({
      first: 'Ephesians 2:19-22', psalm: 'Psalm 117:1bc, 2',
      acclamation: 'John 20:29', gospel: 'John 20:24-29',
      sourceNote: 'Feast of Saint Thomas, Apostle · U.S. Lectionary 593.'
    }),
    // The dated USCCB page is a menu. Lectionary 506 is the ordinary weekday form.
    '2026-11-26': Object.freeze({
      first: 'Revelation 18:1-2, 21-23; 19:1-3, 9a',
      psalm: 'Psalm 100:1b-2, 3, 4, 5',
      acclamation: 'Luke 21:28',
      gospel: 'Luke 21:20-28',
      sourceNote: 'Ordinary Time weekday · U.S. Lectionary 506.'
    }),
    // https://bible.usccb.org/bible/readings/011327.cfm
    '2027-01-13': Object.freeze({
      first: 'Hebrews 2:14-18',
      psalm: 'Psalm 105:1-2, 3-4, 6-7, 8-9',
      acclamation: 'John 10:27',
      gospel: 'Mark 1:29-39',
      sourceNote: 'U.S. Lectionary 307 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/011427.cfm
    '2027-01-14': Object.freeze({
      first: 'Hebrews 3:7-14',
      psalm: 'Psalm 95:6-7c, 8-9, 10-11',
      acclamation: 'Matthew 4:23',
      gospel: 'Mark 1:40-45',
      sourceNote: 'U.S. Lectionary 308 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/011527.cfm
    '2027-01-15': Object.freeze({
      first: 'Hebrews 4:1-5, 11',
      psalm: 'Psalm 78:3 & 4bc, 6c-7, 8',
      acclamation: 'Luke 7:16',
      gospel: 'Mark 2:1-12',
      sourceNote: 'U.S. Lectionary 309 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/011627.cfm
    '2027-01-16': Object.freeze({
      first: 'Hebrews 4:12-16',
      psalm: 'Psalm 19:8, 9, 10, 15',
      acclamation: 'Luke 4:18',
      gospel: 'Mark 2:13-17',
      sourceNote: 'U.S. Lectionary 310 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/011827.cfm
    '2027-01-18': Object.freeze({
      first: 'Hebrews 5:1-10',
      psalm: 'Psalm 110:1, 2, 3, 4',
      acclamation: 'Hebrews 4:12',
      gospel: 'Mark 2:18-22',
      sourceNote: 'U.S. Lectionary 311 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/011927.cfm
    '2027-01-19': Object.freeze({
      first: 'Hebrews 6:10-20',
      psalm: 'Psalm 111:1-2, 4-5, 9, 10c',
      acclamation: 'Ephesians 1:17-18',
      gospel: 'Mark 2:23-28',
      sourceNote: 'U.S. Lectionary 312 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/012027.cfm
    '2027-01-20': Object.freeze({
      first: 'Hebrews 7:1-3, 15-17',
      psalm: 'Psalm 110:1, 2, 3, 4',
      acclamation: 'See Matthew 4:23',
      gospel: 'Mark 3:1-6',
      sourceNote: 'U.S. Lectionary 313 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/012127.cfm (default, not linked memorial readings)
    '2027-01-21': Object.freeze({
      first: 'Hebrews 7:25—8:6',
      psalm: 'Psalm 40:7-8a, 8b-9, 10, 17',
      acclamation: '2 Timothy 1:10',
      gospel: 'Mark 3:7-12',
      sourceNote: 'U.S. Lectionary 314 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/012227.cfm (default, not linked Lectionary 516A)
    '2027-01-22': Object.freeze({
      first: 'Hebrews 8:6-13',
      psalm: 'Psalm 85:8 and 10, 11-12, 13-14',
      acclamation: '2 Corinthians 5:19',
      gospel: 'Mark 3:13-19',
      sourceNote: 'U.S. Lectionary 315 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/012327.cfm (weekday, not either optional memorial)
    '2027-01-23': Object.freeze({
      first: 'Hebrews 9:2-3, 11-14',
      psalm: 'Psalm 47:2-3, 6-7, 8-9',
      acclamation: 'See Acts 16:14b',
      gospel: 'Mark 3:20-21',
      sourceNote: 'U.S. Lectionary 316 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // https://bible.usccb.org/bible/readings/012527.cfm (Conversion of Saint Paul).
    '2027-01-25': Object.freeze({
      first: 'Acts 22:3-16 or Acts 9:1-22', psalm: 'Psalm 117:1bc, 2',
      acclamation: 'John 15:16', gospel: 'Mark 16:15-18',
      sourceNote: 'Conversion of Saint Paul, Apostle · U.S. Lectionary 519.'
    }),
    // https://bible.usccb.org/bible/readings/012727.cfm (weekday, not the linked optional memorial)
    '2027-01-27': Object.freeze({
      first: 'Hebrews 10:11-18', psalm: 'Psalm 110:1, 2, 3, 4', gospel: 'Mark 4:1-20',
      sourceNote: 'U.S. Lectionary 319 · no separate Alleluia citation is printed.'
    }),
    // https://bible.usccb.org/bible/readings/012627.cfm (dated default, never the separate memorial link).
    '2027-01-26': Object.freeze({
      first: '2 Timothy 1:1-8 or Titus 1:1-5', psalm: 'Psalm 96:1-2a, 2b-3, 7-8a, 10',
      acclamation: 'See Matthew 11:25', gospel: 'Mark 3:31-35',
      sourceNote: 'U.S. Lectionary 520/318 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/012827.cfm (dated default, never the separate memorial link).
    '2027-01-28': Object.freeze({
      first: 'Hebrews 10:19-25', psalm: 'Psalm 24:1-2, 3-4ab, 5-6',
      acclamation: 'Psalm 119:105', gospel: 'Mark 4:21-25',
      sourceNote: 'U.S. Lectionary 320 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/012927.cfm
    '2027-01-29': Object.freeze({
      first: 'Hebrews 10:32-39', psalm: 'Psalm 37:3-4, 5-6, 23-24, 39-40',
      acclamation: 'See Matthew 11:25', gospel: 'Mark 4:26-34',
      sourceNote: 'U.S. Lectionary 321 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/013027.cfm (the responsorial is the Benedictus).
    '2027-01-30': Object.freeze({
      first: 'Hebrews 11:1-2, 8-19', psalm: 'Luke 1:69-70, 71-72, 73-75',
      acclamation: 'John 3:16', gospel: 'Mark 4:35-41',
      sourceNote: 'U.S. Lectionary 322 · dated readings.'
    }),
    // Independently verified English USCCB dated pages 020427 and 020827.
    // https://bible.usccb.org/bible/readings/020127.cfm
    '2027-02-01': Object.freeze({
      first: 'Hebrews 11:32-40', psalm: 'Psalm 31:20, 21, 22, 23, 24',
      acclamation: 'Luke 7:16', gospel: 'Mark 5:1-20',
      sourceNote: 'U.S. Lectionary 323 · dated readings.'
    }),
    '2027-02-04': Object.freeze({
      first: 'Hebrews 12:18-19, 21-24', psalm: 'Psalm 48:2-3ab, 3cd-4, 9, 10-11',
      acclamation: 'Mark 1:15', gospel: 'Mark 6:7-13',
      sourceNote: 'U.S. Lectionary 326 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/020627.cfm
    '2027-02-06': Object.freeze({
      first: 'Hebrews 13:15-17, 20-21', psalm: 'Psalm 23:1-3a, 3b-4, 5, 6',
      acclamation: 'John 10:27', gospel: 'Mark 6:30-34',
      sourceNote: 'U.S. Lectionary 328 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/020727.cfm
    '2027-02-07': Object.freeze({
      first: 'Job 7:1-4, 6-7', psalm: 'Psalm 147:1-2, 3-4, 5-6',
      second: '1 Corinthians 9:16-19, 22-23', acclamation: 'Matthew 8:17',
      gospel: 'Mark 1:29-39', sourceNote: 'U.S. Lectionary 74 · dated readings.'
    }),
    '2027-02-08': Object.freeze({
      first: 'Genesis 1:1-19', psalm: 'Psalm 104:1-2a, 5-6, 10, 12, 24, 35c',
      acclamation: 'Matthew 4:23', gospel: 'Mark 6:53-56',
      sourceNote: 'U.S. Lectionary 329 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/021227.cfm
    '2027-02-12': Object.freeze({
      first: 'Isaiah 58:1-9a', psalm: 'Psalm 51:3-4, 5-6ab, 18-19',
      acclamation: 'See Amos 5:14', gospel: 'Matthew 9:14-15',
      sourceNote: 'Friday after Ash Wednesday · U.S. Lectionary 221.'
    }),
    // https://bible.usccb.org/bible/readings/021327.cfm
    '2027-02-13': Object.freeze({
      first: 'Isaiah 58:9b-14', psalm: 'Psalm 86:1-2, 3-4, 5-6',
      acclamation: 'Ezekiel 33:11', gospel: 'Luke 5:27-32',
      sourceNote: 'Saturday after Ash Wednesday · U.S. Lectionary 222.'
    }),
    // https://bible.usccb.org/bible/readings/021527.cfm
    '2027-02-15': Object.freeze({
      first: 'Leviticus 19:1-2, 11-18', psalm: 'Psalm 19:8, 9, 10, 15',
      acclamation: '2 Corinthians 6:2b', gospel: 'Matthew 25:31-46',
      sourceNote: 'Monday of the First Week of Lent · U.S. Lectionary 224.'
    }),
    // https://bible.usccb.org/bible/readings/021827.cfm
    '2027-02-18': Object.freeze({
      first: 'Esther C:12, 14-16, 23-25', psalm: 'Psalm 138:1-2ab, 2cde-3, 7c-8',
      acclamation: 'Psalm 51:12a, 14a', gospel: 'Matthew 7:7-12',
      sourceNote: 'U.S. Lectionary 227 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/022027.cfm
    '2027-02-20': Object.freeze({
      first: 'Deuteronomy 26:16-19', psalm: 'Psalm 119:1-2, 4-5, 7-8',
      acclamation: '2 Corinthians 6:2b', gospel: 'Matthew 5:43-48',
      sourceNote: 'U.S. Lectionary 229 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/022227.cfm
    '2027-02-22': Object.freeze({
      first: '1 Peter 5:1-4', psalm: 'Psalm 23:1-3a, 4, 5, 6',
      acclamation: 'Matthew 16:18', gospel: 'Matthew 16:13-19',
      sourceNote: 'U.S. Lectionary 535 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/022427.cfm
    '2027-02-24': Object.freeze({
      first: 'Jeremiah 18:18-20', psalm: 'Psalm 31:5-6, 14, 15-16',
      acclamation: 'John 8:12', gospel: 'Matthew 20:17-28',
      sourceNote: 'U.S. Lectionary 232 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/022627.cfm
    '2027-02-26': Object.freeze({
      first: 'Genesis 37:3-4, 12-13a, 17b-28a', psalm: 'Psalm 105:16-17, 18-19, 20-21',
      acclamation: 'John 3:16', gospel: 'Matthew 21:33-43, 45-46',
      sourceNote: 'U.S. Lectionary 234 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/030227.cfm
    '2027-03-02': Object.freeze({
      first: 'Daniel 3:25, 34-43', psalm: 'Psalm 25:4-5ab, 6 and 7bc, 8-9',
      acclamation: 'Joel 2:12-13', gospel: 'Matthew 18:21-35',
      sourceNote: 'U.S. Lectionary 238 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/030427.cfm
    '2027-03-04': Object.freeze({
      first: 'Jeremiah 7:23-28', psalm: 'Psalm 95:1-2, 6-7, 8-9',
      acclamation: 'Joel 2:12-13', gospel: 'Luke 11:14-23',
      sourceNote: 'U.S. Lectionary 240 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/030627.cfm
    '2027-03-06': Object.freeze({
      first: 'Hosea 6:1-6', psalm: 'Psalm 51:3-4, 18-19, 20-21ab',
      acclamation: 'Psalm 95:8', gospel: 'Luke 18:9-14',
      sourceNote: 'U.S. Lectionary 242 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/030827.cfm
    '2027-03-08': Object.freeze({
      first: 'Isaiah 65:17-21', psalm: 'Psalm 30:2 and 4, 5-6, 11-12a and 13b',
      acclamation: 'Amos 5:14', gospel: 'John 4:43-54',
      sourceNote: 'U.S. Lectionary 244 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/031027.cfm
    '2027-03-10': Object.freeze({
      first: 'Isaiah 49:8-15', psalm: 'Psalm 145:8-9, 13cd-14, 17-18',
      acclamation: 'John 11:25a, 26', gospel: 'John 5:17-30',
      sourceNote: 'U.S. Lectionary 246 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/031227.cfm
    '2027-03-12': Object.freeze({
      first: 'Wisdom 2:1a, 12-22', psalm: 'Psalm 34:17-18, 19-20, 21 and 23',
      acclamation: 'Matthew 4:4b', gospel: 'John 7:1-2, 10, 25-30',
      sourceNote: 'U.S. Lectionary 248 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/031727.cfm
    '2027-03-17': Object.freeze({
      first: 'Daniel 3:14-20, 91-92, 95', psalm: 'Daniel 3:52, 53, 54, 55, 56',
      acclamation: 'See Luke 8:15', gospel: 'John 8:31-42',
      sourceNote: 'U.S. Lectionary 253 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/032027.cfm
    '2027-03-20': Object.freeze({
      first: 'Ezekiel 37:21-28', psalm: 'Jeremiah 31:10, 11-12abcd, 13',
      acclamation: 'Ezekiel 18:31', gospel: 'John 11:45-56',
      sourceNote: 'U.S. Lectionary 256 · dated readings.'
    }),
    // https://bible.usccb.org/bible/readings/032227.cfm — no citation printed for the verse.
    '2027-03-22': Object.freeze({
      first: 'Isaiah 42:1-7', psalm: 'Psalm 27:1, 2, 3, 13-14',
      acclamation: 'No Scripture citation printed', gospel: 'John 12:1-11',
      sourceNote: 'U.S. Lectionary 257 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/032927.cfm
    '2027-03-29': Object.freeze({
      first: 'Acts 2:14, 22-33', psalm: 'Psalm 16:1-2a and 5, 7-8, 9-10, 11',
      acclamation: 'Psalm 118:24', gospel: 'Matthew 28:8-15',
      sourceNote: 'U.S. Lectionary 261 · dated readings. Follow the USCCB link for the optional Sequence.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/033127.cfm
    '2027-03-31': Object.freeze({
      first: 'Acts 3:1-10', psalm: 'Psalm 105:1-2, 3-4, 6-7, 8-9',
      acclamation: 'Psalm 118:24', gospel: 'Luke 24:13-35',
      sourceNote: 'U.S. Lectionary 263 · dated readings. Follow the USCCB link for the optional Sequence.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/040227.cfm
    '2027-04-02': Object.freeze({
      first: 'Acts 4:1-12', psalm: 'Psalm 118:1-2 and 4, 22-24, 25-27a',
      acclamation: 'Psalm 118:24', gospel: 'John 21:1-14',
      sourceNote: 'U.S. Lectionary 265 · dated readings. Follow the USCCB link for the optional Sequence.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/040327.cfm
    '2027-04-03': Object.freeze({
      first: 'Acts 4:13-21', psalm: 'Psalm 118:1 and 14-15ab, 16-18, 19-21',
      acclamation: 'Psalm 118:24', gospel: 'Mark 16:9-15',
      sourceNote: 'U.S. Lectionary 266 · dated readings. Follow the USCCB link for the optional Sequence.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/041427.cfm
    '2027-04-14': Object.freeze({
      first: 'Acts 8:1b-8', psalm: 'Psalm 66:1-3a, 4-5, 6-7a',
      acclamation: 'See John 6:40', gospel: 'John 6:35-40',
      sourceNote: 'U.S. Lectionary 275 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/041627.cfm
    '2027-04-16': Object.freeze({
      first: 'Acts 9:1-20', psalm: 'Psalm 117:1bc, 2',
      acclamation: 'John 6:56', gospel: 'John 6:52-59',
      sourceNote: 'U.S. Lectionary 277 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/041727.cfm
    '2027-04-17': Object.freeze({
      first: 'Acts 9:31-42', psalm: 'Psalm 116:12-13, 14-15, 16-17',
      acclamation: 'See John 6:63c, 68c', gospel: 'John 6:60-69',
      sourceNote: 'U.S. Lectionary 278 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/041927.cfm
    '2027-04-19': Object.freeze({
      first: 'Acts 11:1-18', psalm: 'Psalm 42:2-3; 43:3, 4',
      acclamation: 'John 10:14', gospel: 'John 10:1-10',
      sourceNote: 'U.S. Lectionary 279 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/042127.cfm
    '2027-04-21': Object.freeze({
      first: 'Acts 12:24—13:5a', psalm: 'Psalm 67:2-3, 5, 6 and 8',
      acclamation: 'John 8:12', gospel: 'John 12:44-50',
      sourceNote: 'U.S. Lectionary 281 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/042327.cfm
    '2027-04-23': Object.freeze({
      first: 'Acts 13:26-33', psalm: 'Psalm 2:6-7, 8-9, 10-11ab',
      acclamation: 'John 14:6', gospel: 'John 14:1-6',
      sourceNote: 'U.S. Lectionary 283 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/042527.cfm
    '2027-04-25': Object.freeze({
      first: 'Acts 9:26-31', psalm: 'Psalm 22:26-27, 28, 30, 31-32',
      second: '1 John 3:18-24', acclamation: 'John 15:4a, 5b',
      gospel: 'John 15:1-8',
      sourceNote: 'U.S. Lectionary 53 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/042727.cfm
    '2027-04-27': Object.freeze({
      first: 'Acts 14:19-28', psalm: 'Psalm 145:10-11, 12-13ab, 21',
      acclamation: 'See Luke 24:46, 26', gospel: 'John 14:27-31a',
      sourceNote: 'U.S. Lectionary 286 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/042927.cfm
    '2027-04-29': Object.freeze({
      first: 'Acts 15:7-21', psalm: 'Psalm 96:1-2a, 2b-3, 10',
      acclamation: 'John 10:27', gospel: 'John 15:9-11',
      sourceNote: 'U.S. Lectionary 288 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/050127.cfm
    '2027-05-01': Object.freeze({
      first: 'Acts 16:1-10', psalm: 'Psalm 100:1b-2, 3, 5',
      acclamation: 'Colossians 3:1', gospel: 'John 15:18-21',
      sourceNote: 'U.S. Lectionary 290 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/050327.cfm
    '2027-05-03': Object.freeze({
      first: '1 Corinthians 15:1-8', psalm: 'Psalm 19:2-3, 4-5',
      acclamation: 'John 14:6b, 9c', gospel: 'John 14:6-14',
      sourceNote: 'U.S. Lectionary 561 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/050527.cfm
    '2027-05-05': Object.freeze({
      first: 'Acts 17:15, 22—18:1', psalm: 'Psalm 148:1-2, 11-12, 13, 14',
      acclamation: 'John 14:16', gospel: 'John 16:12-15',
      sourceNote: 'U.S. Lectionary 293 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/050727.cfm
    '2027-05-07': Object.freeze({
      first: 'Acts 18:9-18', psalm: 'Psalm 47:2-3, 4-5, 6-7',
      acclamation: 'See Luke 24:46, 26', gospel: 'John 16:20-23',
      sourceNote: 'U.S. Lectionary 295 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/051027.cfm
    '2027-05-10': Object.freeze({
      first: 'Acts 19:1-8', psalm: 'Psalm 68:2-3ab, 4-5acd, 6-7ab',
      acclamation: 'Colossians 3:1', gospel: 'John 16:29-33',
      sourceNote: 'U.S. Lectionary 297 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/051427.cfm
    '2027-05-14': Object.freeze({
      first: 'Acts 1:15-17, 20-26', psalm: 'Psalm 113:1-2, 3-4, 5-6, 7-8',
      acclamation: 'See John 15:16', gospel: 'John 15:9-17',
      sourceNote: 'U.S. Lectionary 564 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page 051727.cfm and the confirmed 572A proper (USCCB Mother of the Church readings PDF).
    '2027-05-17': Object.freeze({
      first: 'Genesis 3:9-15, 20 or Acts 1:12-14', psalm: 'Psalm 87:1-2, 3 and 5, 6-7',
      gospel: 'John 19:25-34',
      sourceNote: 'U.S. Lectionary 572A · two first-reading options; no separate Alleluia citation is printed.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/051927.cfm
    '2027-05-19': Object.freeze({
      first: 'Sirach 4:11-19', psalm: 'Psalm 119:165, 168, 171, 172, 174, 175',
      acclamation: 'John 14:6', gospel: 'Mark 9:38-40',
      sourceNote: 'U.S. Lectionary 343 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/052127.cfm
    '2027-05-21': Object.freeze({
      first: 'Sirach 6:5-17', psalm: 'Psalm 119:12, 16, 18, 27, 34, 35',
      acclamation: 'John 17:17b, 17a', gospel: 'Mark 10:1-12',
      sourceNote: 'U.S. Lectionary 345 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/052527.cfm
    '2027-05-25': Object.freeze({
      first: 'Sirach 35:1-12', psalm: 'Psalm 50:5-6, 7-8, 14, 23',
      acclamation: 'Matthew 11:25', gospel: 'Mark 10:28-31',
      sourceNote: 'U.S. Lectionary 348 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/052727.cfm
    '2027-05-27': Object.freeze({
      first: 'Sirach 42:15-25', psalm: 'Psalm 33:2-3, 4-5, 6-7, 8-9',
      acclamation: 'John 8:12', gospel: 'Mark 10:46-52',
      sourceNote: 'U.S. Lectionary 350 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/052927.cfm
    '2027-05-29': Object.freeze({
      first: 'Sirach 51:12 cd-20', psalm: 'Psalm 19:8, 9, 10, 11',
      acclamation: 'See Colossians 3:16a, 17c', gospel: 'Mark 11:27-33',
      sourceNote: 'U.S. Lectionary 352 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/060127.cfm
    '2027-06-01': Object.freeze({
      first: 'Tobit 2:9-14', psalm: 'Psalm 112:1-2, 7-8, 9',
      acclamation: 'See Ephesians 1:17-18', gospel: 'Mark 12:13-17',
      sourceNote: 'U.S. Lectionary 354 · dated readings; the USCCB page includes alternate Psalm refrains.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/060327.cfm
    '2027-06-03': Object.freeze({
      first: 'Tobit 6:10-11; 7:1bcde, 9-17; 8:4-9a', psalm: 'Psalm 128:1-2, 3, 4-5',
      acclamation: 'See 2 Timothy 1:10', gospel: 'Mark 12:28-34',
      sourceNote: 'U.S. Lectionary 356 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/060627.cfm
    '2027-06-06': Object.freeze({
      first: 'Genesis 3:9-15', psalm: 'Psalm 130:1-2, 3-4, 5-6, 7-8',
      second: '2 Corinthians 4:13—5:1', acclamation: 'John 12:31b-32',
      gospel: 'Mark 3:20-35', sourceNote: 'U.S. Lectionary 89 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/060827.cfm
    '2027-06-08': Object.freeze({
      first: '2 Corinthians 1:18-22', psalm: 'Psalm 119:129, 130, 131, 132, 133, 135',
      acclamation: 'Matthew 5:16', gospel: 'Matthew 5:13-16',
      sourceNote: 'U.S. Lectionary 360 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/061027.cfm
    '2027-06-10': Object.freeze({
      first: '2 Corinthians 3:15 - 4:1, 3-6', psalm: 'Psalm 85:9ab and 10, 11-12, 13-14',
      acclamation: 'John 13:34', gospel: 'Matthew 5:20-26',
      sourceNote: 'U.S. Lectionary 362 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/061227.cfm
    '2027-06-12': Object.freeze({
      first: '2 Corinthians 5:14-21', psalm: 'Psalm 103:1-2, 3-4, 9-10, 11-12',
      acclamation: 'Psalm 119:36a, 29b', gospel: 'Matthew 5:33-37',
      sourceNote: 'U.S. Lectionary 364 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/061427.cfm
    '2027-06-14': Object.freeze({
      first: '2 Corinthians 6:1-10', psalm: 'Psalm 98:1, 2b, 3ab, 3cd-4',
      acclamation: 'Psalm 119:105', gospel: 'Matthew 5:38-42',
      sourceNote: 'U.S. Lectionary 365 · dated readings.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/061627.cfm
    '2027-06-16': Object.freeze({
      first: '2 Corinthians 9:6-11', psalm: 'Psalm 112:1bc-2, 3-4, 9',
      acclamation: 'John 14:23', gospel: 'Matthew 6:1-6, 16-18',
      sourceNote: 'U.S. Lectionary 367 · dated readings.'
    }),
    // USCCB dated readings, June 17, 2027, U.S. Lectionary no. 368.
    '2027-06-17': Object.freeze({
      first: '2 Corinthians 11:1-11', psalm: 'Psalm 111:1b-2, 3-4, 7-8',
      acclamation: 'Romans 8:15bc', gospel: 'Matthew 6:7-15',
      sourceNote: 'U.S. Lectionary 368 · dated readings.'
    }),
    // USCCB dated readings, June 18, 2027, U.S. Lectionary no. 369.
    '2027-06-18': Object.freeze({
      first: '2 Corinthians 11:18, 21-30', psalm: 'Psalm 34:2-3, 4-5, 6-7',
      acclamation: 'Matthew 5:3', gospel: 'Matthew 6:19-23',
      sourceNote: 'U.S. Lectionary 369 · dated readings.'
    }),
    // USCCB dated readings, June 20, 2027, U.S. Lectionary no. 95.
    '2027-06-20': Object.freeze({
      first: 'Job 38:1, 8-11', psalm: 'Psalm 107:23-24, 25-26, 28-29, 30-31',
      second: '2 Corinthians 5:14-17', acclamation: 'Luke 7:16', gospel: 'Mark 4:35-41',
      sourceNote: 'U.S. Lectionary 95 · dated readings.'
    }),
    // USCCB dated readings, June 21, 2027, U.S. Lectionary no. 371.
    '2027-06-21': Object.freeze({
      first: 'Genesis 12:1-9', psalm: 'Psalm 33:12-13, 18-19, 20 and 22',
      acclamation: 'Hebrews 4:12', gospel: 'Matthew 7:1-5',
      sourceNote: 'U.S. Lectionary 371 · dated readings.'
    }),
    // USCCB dated readings, June 23, 2027, U.S. Lectionary no. 373.
    '2027-06-23': Object.freeze({
      first: 'Genesis 15:1-12, 17-18', psalm: 'Psalm 105:1-2, 3-4, 6-7, 8-9',
      acclamation: 'John 15:4a, 5b', gospel: 'Matthew 7:15-20',
      sourceNote: 'U.S. Lectionary 373 · dated readings.'
    }),
    // USCCB dated readings, June 25, 2027, U.S. Lectionary no. 375.
    '2027-06-25': Object.freeze({
      first: 'Genesis 17:1, 9-10, 15-22', psalm: 'Psalm 128:1-2, 3, 4-5',
      acclamation: 'Matthew 8:17', gospel: 'Matthew 8:1-4',
      sourceNote: 'U.S. Lectionary 375 · dated readings.'
    }),
    // USCCB dated readings, July 1, 2027, U.S. Lectionary no. 380.
    '2027-07-01': Object.freeze({
      first: 'Genesis 22:1b-19', psalm: 'Psalm 115:1-2, 3-4, 5-6, 8-9',
      acclamation: '2 Corinthians 5:19', gospel: 'Matthew 9:1-8',
      sourceNote: 'U.S. Lectionary 380 · dated readings.'
    }),
    // USCCB dated readings, July 2, 2027, U.S. Lectionary no. 381.
    '2027-07-02': Object.freeze({
      first: 'Genesis 23:1-4, 19; 24:1-8, 62-67', psalm: 'Psalm 106:1b-2, 3-4a, 4b-5',
      acclamation: 'Matthew 11:28', gospel: 'Matthew 9:9-13',
      sourceNote: 'U.S. Lectionary 381 · dated readings.'
    }),
    // USCCB dated readings, July 6, 2027, U.S. Lectionary no. 384.
    '2027-07-06': Object.freeze({
      first: 'Genesis 32:23-33', psalm: 'Psalm 17:1b, 2-3, 6-7ab, 8b and 15',
      acclamation: 'John 10:14', gospel: 'Matthew 9:32-38',
      sourceNote: 'U.S. Lectionary 384 · dated readings.'
    }),
    // USCCB dated readings, July 8, 2027, U.S. Lectionary no. 386.
    '2027-07-08': Object.freeze({
      first: 'Genesis 44:18-21, 23b-29; 45:1-5', psalm: 'Psalm 105:16-17, 18-19, 20-21',
      acclamation: 'Mark 1:15', gospel: 'Matthew 10:7-15',
      sourceNote: 'U.S. Lectionary 386 · dated readings.'
    }),
    // USCCB dated readings, July 9, 2027, U.S. Lectionary no. 387.
    '2027-07-09': Object.freeze({
      first: 'Genesis 46:1-7, 28-30', psalm: 'Psalm 37:3-4, 18-19, 27-28, 39-40',
      acclamation: 'John 16:13a, 14:26d', gospel: 'Matthew 10:16-23',
      sourceNote: 'U.S. Lectionary 387 · dated readings.'
    }),
    // USCCB dated readings and annual calendar, July 11, 2027, U.S. Lectionary no. 104.
    '2027-07-11': Object.freeze({
      first: 'Amos 7:12-15', psalm: 'Psalm 85:9-10, 11-12, 13-14',
      second: 'Ephesians 1:3-14 or Ephesians 1:3-10', acclamation: 'Cf. Ephesians 1:17-18',
      gospel: 'Mark 6:7-13', sourceNote: 'U.S. Lectionary 104 · dated readings.'
    }),
    // USCCB dated readings, July 12, 2027, U.S. Lectionary no. 389.
    '2027-07-12': Object.freeze({
      first: 'Exodus 1:8-14, 22', psalm: 'Psalm 124:1b-3, 4-6, 7-8',
      acclamation: 'Matthew 5:10', gospel: 'Matthew 10:34—11:1',
      sourceNote: 'U.S. Lectionary 389 · dated readings.'
    }),
    // USCCB dated readings, July 14, 2027, U.S. Lectionary no. 391.
    '2027-07-14': Object.freeze({
      first: 'Exodus 3:1-6, 9-12', psalm: 'Psalm 103:1b-2, 3-4, 6-7',
      acclamation: 'See Matthew 11:25', gospel: 'Matthew 11:25-27',
      sourceNote: 'U.S. Lectionary 391 · dated readings.'
    }),
    // USCCB dated readings, July 16, 2027, U.S. Lectionary no. 393.
    '2027-07-16': Object.freeze({
      first: 'Exodus 11:10—12:14', psalm: 'Psalm 116:12-13, 15 and 16bc, 17-18',
      acclamation: 'John 10:27', gospel: 'Matthew 12:1-8',
      sourceNote: 'U.S. Lectionary 393 · dated readings.'
    }),
    // USCCB dated readings, July 18, 2027, U.S. Lectionary no. 107.
    '2027-07-18': Object.freeze({
      first: 'Jeremiah 23:1-6', psalm: 'Psalm 23:1-3, 3-4, 5, 6',
      second: 'Ephesians 2:13-18', acclamation: 'John 10:27', gospel: 'Mark 6:30-34',
      sourceNote: 'U.S. Lectionary 107 · dated readings.'
    }),
    // USCCB dated readings, July 20, 2027, U.S. Lectionary no. 396.
    '2027-07-20': Object.freeze({
      first: 'Exodus 14:21—15:1', psalm: 'Exodus 15:8-9, 10 and 12, 17',
      acclamation: 'John 14:23', gospel: 'Matthew 12:46-50',
      sourceNote: 'U.S. Lectionary 396 · dated readings.'
    }),
    // USCCB dated readings, July 22, 2027, U.S. Lectionary no. 603.
    '2027-07-22': Object.freeze({
      first: 'Song of Songs 3:1-4b or 2 Corinthians 5:14-17', psalm: 'Psalm 63:2, 3-4, 5-6, 8-9',
      gospel: 'John 20:1-2, 11-18',
      sourceNote: 'Feast of Saint Mary Magdalene · U.S. Lectionary 603 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, July 23, 2027, U.S. Lectionary no. 399.
    '2027-07-23': Object.freeze({
      first: 'Exodus 20:1-17', psalm: 'Psalm 19:8, 9, 10, 11',
      acclamation: 'See Luke 8:15', gospel: 'Matthew 13:18-23',
      sourceNote: 'U.S. Lectionary 399 · dated readings.'
    }),
    // USCCB dated readings, July 25, 2027, U.S. Lectionary no. 110.
    '2027-07-25': Object.freeze({
      first: '2 Kings 4:42-44', psalm: 'Psalm 145:10-11, 15-16, 17-18',
      second: 'Ephesians 4:1-6', acclamation: 'Luke 7:16', gospel: 'John 6:1-15',
      sourceNote: 'U.S. Lectionary 110 · dated readings.'
    }),
    // USCCB dated readings, July 27, 2027, U.S. Lectionary no. 402.
    '2027-07-27': Object.freeze({
      first: 'Exodus 33:7-11; 34:5b-9, 28', psalm: 'Psalm 103:6-7, 8-9, 10-11, 12-13',
      gospel: 'Matthew 13:36-43',
      sourceNote: 'U.S. Lectionary 402 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, July 30, 2027, U.S. Lectionary no. 405.
    '2027-07-30': Object.freeze({
      first: 'Leviticus 23:1, 4-11, 15-16, 27, 34b-37', psalm: 'Psalm 81:3-4, 5-6, 10-11ab',
      acclamation: '1 Peter 1:25', gospel: 'Matthew 13:54-58',
      sourceNote: 'U.S. Lectionary 405 · dated readings.'
    }),
    // USCCB dated readings, August 1, 2027, U.S. Lectionary no. 113.
    '2027-08-01': Object.freeze({
      first: 'Exodus 16:2-4, 12-15', psalm: 'Psalm 78:3-4, 23-24, 25, 54',
      second: 'Ephesians 4:17, 20-24', acclamation: 'Matthew 4:4b', gospel: 'John 6:24-35',
      sourceNote: 'U.S. Lectionary 113 · dated readings.'
    }),
    // USCCB dated readings, August 3, 2027, U.S. Lectionary no. 408.
    '2027-08-03': Object.freeze({
      first: 'Numbers 12:1-13', psalm: 'Psalm 51:3-4, 5-6ab, 6cd-7, 12-13',
      acclamation: 'John 1:49b', gospel: 'Matthew 14:22-36',
      sourceNote: 'U.S. Lectionary 408 · dated readings.'
    }),
    // USCCB dated readings, August 5, 2027, U.S. Lectionary no. 410.
    '2027-08-05': Object.freeze({
      first: 'Numbers 20:1-13', psalm: 'Psalm 95:1-2, 6-7, 8-9',
      acclamation: 'Matthew 16:18', gospel: 'Matthew 16:13-23',
      sourceNote: 'U.S. Lectionary 410 · dated readings.'
    }),
    // USCCB dated readings, August 7, 2027, U.S. Lectionary no. 412.
    '2027-08-07': Object.freeze({
      first: 'Deuteronomy 6:4-13', psalm: 'Psalm 18:2-3a, 3bc-4, 47 and 51',
      acclamation: 'See 2 Timothy 1:10', gospel: 'Matthew 17:14-20',
      sourceNote: 'U.S. Lectionary 412 · dated readings.'
    }),
    // USCCB dated readings, August 9, 2027, U.S. Lectionary no. 413.
    '2027-08-09': Object.freeze({
      first: 'Deuteronomy 10:12-22', psalm: 'Psalm 147:12-13, 14-15, 19-20',
      acclamation: 'See 2 Thessalonians 2:14', gospel: 'Matthew 17:22-27',
      sourceNote: 'U.S. Lectionary 413 · dated readings.'
    }),
    // USCCB dated readings, August 11, 2027, U.S. Lectionary no. 415.
    '2027-08-11': Object.freeze({
      first: 'Deuteronomy 34:1-12', psalm: 'Psalm 66:1-3a, 5 and 8, 16-17',
      acclamation: '2 Corinthians 5:19', gospel: 'Matthew 18:15-20',
      sourceNote: 'U.S. Lectionary 415 · dated readings.'
    }),
    // USCCB dated readings, August 13, 2027, U.S. Lectionary no. 417.
    '2027-08-13': Object.freeze({
      first: 'Joshua 24:1-13', psalm: 'Psalm 136:1-3, 16-18, 21-22 and 24',
      acclamation: 'See 1 Thessalonians 2:13', gospel: 'Matthew 19:3-12',
      sourceNote: 'U.S. Lectionary 417 · dated readings.'
    }),
    // USCCB dated readings, August 16, 2027, U.S. Lectionary no. 419.
    '2027-08-16': Object.freeze({
      first: 'Judges 2:11-19', psalm: 'Psalm 106:34-35, 36-37, 39-40, 43ab and 44',
      acclamation: 'Matthew 5:3', gospel: 'Matthew 19:16-22',
      sourceNote: 'U.S. Lectionary 419 · dated readings.'
    }),
    // USCCB dated readings, August 18, 2027, U.S. Lectionary no. 421.
    '2027-08-18': Object.freeze({
      first: 'Judges 9:6-15', psalm: 'Psalm 21:2-3, 4-5, 6-7',
      acclamation: 'Hebrews 4:12', gospel: 'Matthew 20:1-16',
      sourceNote: 'U.S. Lectionary 421 · dated readings.'
    }),
    // USCCB dated readings, August 20, 2027, U.S. Lectionary no. 423.
    '2027-08-20': Object.freeze({
      first: 'Ruth 1:1, 3-6, 14b-16, 22', psalm: 'Psalm 146:5-6ab, 6c-7, 8-9a, 9bc-10',
      acclamation: 'Psalm 25:4b, 5a', gospel: 'Matthew 22:34-40',
      sourceNote: 'U.S. Lectionary 423 · dated readings.'
    }),
    // USCCB dated readings, August 24, 2027, U.S. Lectionary no. 629.
    '2027-08-24': Object.freeze({
      first: 'Revelation 21:9b-14', psalm: 'Psalm 145:10-11, 12-13, 17-18',
      acclamation: 'John 1:49b', gospel: 'John 1:45-51',
      sourceNote: 'U.S. Lectionary 629 · dated readings.'
    }),
    // USCCB dated readings, August 26, 2027, U.S. Lectionary no. 428.
    '2027-08-26': Object.freeze({
      first: '1 Thessalonians 3:7-13', psalm: 'Psalm 90:3-5a, 12-13, 14 and 17',
      acclamation: 'Matthew 24:42a, 44', gospel: 'Matthew 24:42-51',
      sourceNote: 'U.S. Lectionary 428 · dated readings.'
    }),
    // USCCB dated readings, August 28, 2027, U.S. Lectionary no. 430.
    '2027-08-28': Object.freeze({
      first: '1 Thessalonians 4:9-11', psalm: 'Psalm 98:1, 7-8, 9',
      acclamation: 'John 13:34', gospel: 'Matthew 25:14-30',
      sourceNote: 'U.S. Lectionary 430 · dated readings.'
    }),
    // USCCB dated readings, August 30, 2027, U.S. Lectionary no. 431.
    '2027-08-30': Object.freeze({
      first: '1 Thessalonians 4:13-18', psalm: 'Psalm 96:1 and 3, 4-5, 11-12, 13',
      acclamation: 'See Luke 4:18', gospel: 'Luke 4:16-30',
      sourceNote: 'U.S. Lectionary 431 · dated readings.'
    }),
    // USCCB dated readings, September 1, 2027, U.S. Lectionary no. 433.
    '2027-09-01': Object.freeze({
      first: 'Colossians 1:1-8', psalm: 'Psalm 52:10, 11',
      acclamation: 'Luke 4:18', gospel: 'Luke 4:38-44',
      sourceNote: 'U.S. Lectionary 433 · dated readings.'
    }),
    // USCCB dated readings, September 3, 2027, U.S. Lectionary no. 435.
    '2027-09-03': Object.freeze({
      first: 'Colossians 1:15-20', psalm: 'Psalm 100:1b-2, 3, 4, 5',
      acclamation: 'John 8:12', gospel: 'Luke 5:33-39',
      sourceNote: 'U.S. Lectionary 435 · dated readings.'
    }),
    // USCCB dated readings, September 5, 2027, U.S. Lectionary no. 128.
    '2027-09-05': Object.freeze({
      first: 'Isaiah 35:4-7a', psalm: 'Psalm 146:6-7, 8-9, 9-10',
      second: 'James 2:1-5', acclamation: 'Cf. Matthew 4:23', gospel: 'Mark 7:31-37',
      sourceNote: 'U.S. Lectionary 128 · dated readings.'
    }),
    // USCCB dated readings, September 7, 2027, U.S. Lectionary no. 438.
    '2027-09-07': Object.freeze({
      first: 'Colossians 2:6-15', psalm: 'Psalm 145:1b-2, 8-9, 10-11',
      acclamation: 'See John 15:16', gospel: 'Luke 6:12-19',
      sourceNote: 'U.S. Lectionary 438 · dated readings.'
    }),
    // USCCB dated readings, September 9, 2027, U.S. Lectionary no. 440.
    '2027-09-09': Object.freeze({
      first: 'Colossians 3:12-17', psalm: 'Psalm 150:1b-2, 3-4, 5-6',
      acclamation: '1 John 4:12', gospel: 'Luke 6:27-38',
      sourceNote: 'U.S. Lectionary 440 · dated readings.'
    }),
    // USCCB dated readings, September 11, 2027, U.S. Lectionary no. 442.
    '2027-09-11': Object.freeze({
      first: '1 Timothy 1:15-17', psalm: 'Psalm 113:1b-2, 3-4, 5 and 6-7',
      acclamation: 'John 14:23', gospel: 'Luke 6:43-49',
      sourceNote: 'U.S. Lectionary 442 · dated readings.'
    }),
    // USCCB dated readings, September 13, 2027, U.S. Lectionary no. 443.
    '2027-09-13': Object.freeze({
      first: '1 Timothy 2:1-8', psalm: 'Psalm 28:2, 7, 8-9',
      acclamation: 'John 3:16', gospel: 'Luke 7:1-10',
      sourceNote: 'U.S. Lectionary 443 · dated readings.'
    }),
    // USCCB dated readings, September 17, 2027, U.S. Lectionary no. 447.
    '2027-09-17': Object.freeze({
      first: '1 Timothy 6:2c-12', psalm: 'Psalm 49:6-7, 8-10, 17-18, 19-20',
      acclamation: 'See Matthew 11:25', gospel: 'Luke 8:1-3',
      sourceNote: 'U.S. Lectionary 447 · dated readings.'
    }),
    // USCCB dated readings, September 19, 2027, U.S. Lectionary no. 134.
    '2027-09-19': Object.freeze({
      first: 'Wisdom 2:12, 17-20', psalm: 'Psalm 54:3-4, 5, 6 and 8',
      second: 'James 3:16—4:3', acclamation: 'Cf. 2 Thessalonians 2:14', gospel: 'Mark 9:30-37',
      sourceNote: 'U.S. Lectionary 134 · dated readings.'
    }),
    // USCCB dated readings, September 21, 2027, U.S. Lectionary no. 643.
    '2027-09-21': Object.freeze({
      first: 'Ephesians 4:1-7, 11-13', psalm: 'Psalm 19:2-3, 4-5',
      gospel: 'Matthew 9:9-13',
      sourceNote: 'U.S. Lectionary 643 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, September 23, 2027, U.S. Lectionary no. 452.
    '2027-09-23': Object.freeze({
      first: 'Haggai 1:1-8', psalm: 'Psalm 149:1b-2, 3-4, 5-6a and 9b',
      acclamation: 'John 14:6', gospel: 'Luke 9:7-9',
      sourceNote: 'U.S. Lectionary 452 · dated readings.'
    }),
    // USCCB dated readings, September 25, 2027, U.S. Lectionary no. 454.
    '2027-09-25': Object.freeze({
      first: 'Zechariah 2:5-9, 14-15a', psalm: 'Jeremiah 31:10, 11-12ab, 13',
      acclamation: 'See 2 Timothy 1:10', gospel: 'Luke 9:43b-45',
      sourceNote: 'U.S. Lectionary 454 · dated readings.'
    }),
    // USCCB dated readings, September 27, 2027, U.S. Lectionary no. 455.
    '2027-09-27': Object.freeze({
      first: 'Zechariah 8:1-8', psalm: 'Psalm 102:16-18, 19-21, 29 and 22-23',
      acclamation: 'Mark 10:45', gospel: 'Luke 9:46-50',
      sourceNote: 'U.S. Lectionary 455 · dated readings.'
    }),
    // USCCB dated readings, October 1, 2027, U.S. Lectionary no. 459.
    '2027-10-01': Object.freeze({
      first: 'Baruch 1:15-22', psalm: 'Psalm 79:1b-2, 3-5, 8, 9',
      acclamation: 'Psalm 95:8', gospel: 'Luke 10:13-16',
      sourceNote: 'U.S. Lectionary 459 · dated readings.'
    }),
    // USCCB dated readings, October 3, 2027, U.S. Lectionary no. 140.
    '2027-10-03': Object.freeze({
      first: 'Genesis 2:18-24', psalm: 'Psalm 128:1-2, 3, 4-5, 6',
      second: 'Hebrews 2:9-11', acclamation: '1 John 4:12',
      gospel: 'Mark 10:2-16 or Mark 10:2-12',
      sourceNote: 'U.S. Lectionary 140 · dated readings.'
    }),
    // USCCB dated readings, October 5, 2027, U.S. Lectionary no. 462.
    '2027-10-05': Object.freeze({
      first: 'Jonah 3:1-10', psalm: 'Psalm 130:1b-2, 3-4ab, 7-8',
      acclamation: 'Luke 11:28', gospel: 'Luke 10:38-42',
      sourceNote: 'U.S. Lectionary 462 · dated readings.'
    }),
    // USCCB dated readings, October 7, 2027, U.S. Lectionary no. 464.
    '2027-10-07': Object.freeze({
      first: 'Malachi 3:13-20b', psalm: 'Psalm 1:1-2, 3, 4 and 6',
      acclamation: 'See Acts 16:14b', gospel: 'Luke 11:5-13',
      sourceNote: 'U.S. Lectionary 464 · dated readings.'
    }),
    // USCCB dated readings, October 9, 2027, U.S. Lectionary no. 466.
    '2027-10-09': Object.freeze({
      first: 'Joel 4:12-21', psalm: 'Psalm 97:1-2, 5-6, 11-12',
      acclamation: 'Luke 11:28', gospel: 'Luke 11:27-28',
      sourceNote: 'U.S. Lectionary 466 · dated readings.'
    }),
    // USCCB dated readings, October 11, 2027, U.S. Lectionary no. 467.
    '2027-10-11': Object.freeze({
      first: 'Romans 1:1-7', psalm: 'Psalm 98:1bcde, 2-3ab, 3cd-4',
      acclamation: 'Psalm 95:8', gospel: 'Luke 11:29-32',
      sourceNote: 'U.S. Lectionary 467 · dated readings.'
    }),
    // USCCB dated readings, October 13, 2027, U.S. Lectionary no. 469.
    '2027-10-13': Object.freeze({
      first: 'Romans 2:1-11', psalm: 'Psalm 62:2-3, 6-7, 9',
      acclamation: 'John 10:27', gospel: 'Luke 11:42-46',
      sourceNote: 'U.S. Lectionary 469 · dated readings.'
    }),
    // USCCB dated readings, October 15, 2027, U.S. Lectionary no. 471.
    '2027-10-15': Object.freeze({
      first: 'Romans 4:1-8', psalm: 'Psalm 32:1b-2, 5, 11',
      acclamation: 'Psalm 33:22', gospel: 'Luke 12:1-7',
      sourceNote: 'U.S. Lectionary 471 · dated readings.'
    }),
    // USCCB dated readings, October 17, 2027, U.S. Lectionary no. 146.
    '2027-10-17': Object.freeze({
      first: 'Isaiah 53:10-11', psalm: 'Psalm 33:4-5, 18-19, 20, 22',
      second: 'Hebrews 4:14-16', acclamation: 'Mark 10:45',
      gospel: 'Mark 10:35-45 or Mark 10:42-45',
      sourceNote: 'U.S. Lectionary 146 · dated readings.'
    }),
    // USCCB dated readings, October 20, 2027, U.S. Lectionary no. 475.
    '2027-10-20': Object.freeze({
      first: 'Romans 6:12-18', psalm: 'Psalm 124:1b-3, 4-6, 7-8',
      acclamation: 'Matthew 24:42a, 44', gospel: 'Luke 12:39-48',
      sourceNote: 'U.S. Lectionary 475 · dated readings.'
    }),
    // USCCB dated readings, October 23, 2027, U.S. Lectionary no. 478.
    '2027-10-23': Object.freeze({
      first: 'Romans 8:1-11', psalm: 'Psalm 24:1b-2, 3-4ab, 5-6',
      acclamation: 'Ezekiel 33:11', gospel: 'Luke 13:1-9',
      sourceNote: 'U.S. Lectionary 478 · dated readings.'
    }),
    // USCCB dated readings, October 25, 2027, U.S. Lectionary no. 479.
    '2027-10-25': Object.freeze({
      first: 'Romans 8:12-17', psalm: 'Psalm 68:2 and 4, 6-7ab, 20-21',
      acclamation: 'John 17:17b, 17a', gospel: 'Luke 13:10-17',
      sourceNote: 'U.S. Lectionary 479 · dated readings.'
    }),
    // USCCB dated readings, October 27, 2027, U.S. Lectionary no. 481.
    '2027-10-27': Object.freeze({
      first: 'Romans 8:26-30', psalm: 'Psalm 13:4-5, 6',
      acclamation: 'See 2 Thessalonians 2:14', gospel: 'Luke 13:22-30',
      sourceNote: 'U.S. Lectionary 481 · dated readings.'
    }),
    // USCCB dated readings, October 29, 2027, U.S. Lectionary no. 483.
    '2027-10-29': Object.freeze({
      first: 'Romans 9:1-5', psalm: 'Psalm 147:12-13, 14-15, 19-20',
      acclamation: 'John 10:27', gospel: 'Luke 14:1-6',
      sourceNote: 'U.S. Lectionary 483 · dated readings.'
    }),
    // USCCB dated readings, October 31, 2027, U.S. Lectionary no. 152.
    '2027-10-31': Object.freeze({
      first: 'Deuteronomy 6:2-6', psalm: 'Psalm 18:2-3, 3-4, 47, 51',
      second: 'Hebrews 7:23-28', acclamation: 'John 14:23', gospel: 'Mark 12:28b-34',
      sourceNote: 'U.S. Lectionary 152 · dated readings.'
    }),
    // USCCB dated readings, November 3, 2027, U.S. Lectionary no. 487.
    '2027-11-03': Object.freeze({
      first: 'Romans 13:8-10', psalm: 'Psalm 112:1b-2, 4-5, 9',
      acclamation: '1 Peter 4:14', gospel: 'Luke 14:25-33',
      sourceNote: 'U.S. Lectionary 487 · dated readings.'
    }),
    // USCCB dated readings, November 5, 2027, U.S. Lectionary no. 489.
    '2027-11-05': Object.freeze({
      first: 'Romans 15:14-21', psalm: 'Psalm 98:1, 2-3ab, 3cd-4',
      acclamation: '1 John 2:5', gospel: 'Luke 16:1-8',
      sourceNote: 'U.S. Lectionary 489 · dated readings.'
    }),
    // USCCB dated readings, November 7, 2027, U.S. Lectionary no. 155.
    '2027-11-07': Object.freeze({
      first: '1 Kings 17:10-16', psalm: 'Psalm 146:7, 8-9, 9-10',
      second: 'Hebrews 9:24-28', acclamation: 'Matthew 5:3',
      gospel: 'Mark 12:38-44 or Mark 12:41-44',
      sourceNote: 'U.S. Lectionary 155 · dated readings.'
    }),
    // USCCB dated readings, November 9, 2027, U.S. Lectionary no. 671.
    '2027-11-09': Object.freeze({
      first: 'Ezekiel 47:1-2, 8-9, 12', psalm: 'Psalm 46:2-3, 5-6, 8-9',
      second: '1 Corinthians 3:9c-11, 16-17', acclamation: '2 Chronicles 7:16', gospel: 'John 2:13-22',
      sourceNote: 'U.S. Lectionary 671 · dated readings.'
    }),
    // USCCB dated readings, November 11, 2027, U.S. Lectionary no. 494.
    '2027-11-11': Object.freeze({
      first: 'Wisdom 7:22b–8:1', psalm: 'Psalm 119:89, 90, 91, 130, 135, 175',
      acclamation: 'John 15:5', gospel: 'Luke 17:20-25',
      sourceNote: 'U.S. Lectionary 494 · dated readings.'
    }),
    // USCCB dated readings, November 13, 2027, U.S. Lectionary no. 496.
    '2027-11-13': Object.freeze({
      first: 'Wisdom 18:14-16; 19:6-9', psalm: 'Psalm 105:2-3, 36-37, 42-43',
      acclamation: 'See 2 Thessalonians 2:14', gospel: 'Luke 18:1-8',
      sourceNote: 'U.S. Lectionary 496 · dated readings.'
    }),
    // USCCB dated readings, November 15, 2027, U.S. Lectionary no. 497.
    '2027-11-15': Object.freeze({
      first: '1 Maccabees 1:10-15, 41-43, 54-57, 62-63', psalm: 'Psalm 119:53, 61, 134, 150, 155, 158',
      acclamation: 'John 8:12', gospel: 'Luke 18:35-43',
      sourceNote: 'U.S. Lectionary 497 · dated readings.'
    }),
    // USCCB dated readings, November 17, 2027, U.S. Lectionary no. 499.
    '2027-11-17': Object.freeze({
      first: '2 Maccabees 7:1, 20-31', psalm: 'Psalm 17:1bcd, 5-6, 8b and 15',
      acclamation: 'See John 15:16', gospel: 'Luke 19:11-28',
      sourceNote: 'U.S. Lectionary 499 · dated readings.'
    }),
    // USCCB dated readings, November 19, 2027, U.S. Lectionary no. 501.
    '2027-11-19': Object.freeze({
      first: '1 Maccabees 4:36-37, 52-59', psalm: '1 Chronicles 29:10bcd, 11abc, 11d-12a, 12bcd',
      acclamation: 'John 10:27', gospel: 'Luke 19:45-48',
      sourceNote: 'U.S. Lectionary 501 · dated readings.'
    }),
    // USCCB dated readings, November 21, 2027, U.S. Lectionary no. 161.
    '2027-11-21': Object.freeze({
      first: 'Daniel 7:13-14', psalm: 'Psalm 93:1, 1-2, 5',
      second: 'Revelation 1:5-8', acclamation: 'Mark 11:9, 10', gospel: 'John 18:33b-37',
      sourceNote: 'U.S. Lectionary 161 · dated readings.'
    }),
    // USCCB dated readings, November 23, 2027, U.S. Lectionary no. 504.
    '2027-11-23': Object.freeze({
      first: 'Daniel 2:31-45', psalm: 'Daniel 3:57, 58, 59, 60, 61',
      acclamation: 'Revelation 2:10c', gospel: 'Luke 21:5-11',
      sourceNote: 'U.S. Lectionary 504 · dated readings.'
    }),
    // USCCB dated readings, December 1, 2027, U.S. Lectionary no. 177.
    '2027-12-01': Object.freeze({
      first: 'Isaiah 25:6-10a', psalm: 'Psalm 23:1-3a, 3b-4, 5, 6',
      gospel: 'Matthew 15:29-37',
      sourceNote: 'U.S. Lectionary 177 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, December 3, 2027, U.S. Lectionary no. 179.
    '2027-12-03': Object.freeze({
      first: 'Isaiah 29:17-24', psalm: 'Psalm 27:1, 4, 13-14',
      gospel: 'Matthew 9:27-31',
      sourceNote: 'U.S. Lectionary 179 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, December 5, 2027, U.S. Lectionary no. 6.
    '2027-12-05': Object.freeze({
      first: 'Baruch 5:1-9', psalm: 'Psalm 126:1-2, 2-3, 4-5, 6.',
      second: 'Philippians 1:4-6, 8-11', acclamation: 'Luke 3:4, 6', gospel: 'Luke 3:1-6',
      sourceNote: 'Second Sunday of Advent, Year C · U.S. Lectionary 6.'
    }),
    // USCCB dated readings, December 7, 2027, U.S. Lectionary no. 182.
    '2027-12-07': Object.freeze({
      first: 'Isaiah 40:1-11', psalm: 'Psalm 96:1-2, 3 and 10ac, 11-12, 13',
      gospel: 'Matthew 18:12-14',
      sourceNote: 'U.S. Lectionary 182 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, December 9, 2027, U.S. Lectionary no. 184.
    '2027-12-09': Object.freeze({
      first: 'Isaiah 41:13-20', psalm: 'Psalm 145:1 and 9, 10-11, 12-13ab',
      acclamation: 'See Isaiah 45:8', gospel: 'Matthew 11:11-15',
      sourceNote: 'U.S. Lectionary 184 · dated readings.'
    }),
    // USCCB dated readings, December 11, 2027, U.S. Lectionary no. 186.
    '2027-12-11': Object.freeze({
      first: 'Sirach 48:1-4, 9-11', psalm: 'Psalm 80:2ac and 3b, 15-16, 18-19',
      acclamation: 'Luke 3:4, 6', gospel: 'Matthew 17:9a, 10-13',
      sourceNote: 'U.S. Lectionary 186 · dated readings.'
    }),
    // USCCB dated readings, December 13, 2027, U.S. Lectionary no. 187.
    '2027-12-13': Object.freeze({
      first: 'Numbers 24:2-7, 15-17a', psalm: 'Psalm 25:4-5ab, 6 and 7bc, 8-9',
      acclamation: 'Psalm 85:8', gospel: 'Matthew 21:23-27',
      sourceNote: 'Memorial of Saint Lucy, Virgin and Martyr · U.S. Lectionary 187.'
    }),
    // USCCB dated readings, December 17, 2027, U.S. Lectionary no. 193.
    '2027-12-17': Object.freeze({
      first: 'Genesis 49:2, 8-10', psalm: 'Psalm 72:1-2, 3-4ab, 7-8, 17',
      gospel: 'Matthew 1:1-17',
      sourceNote: 'U.S. Lectionary 193 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, December 19, 2027, U.S. Lectionary no. 12.
    '2027-12-19': Object.freeze({
      first: 'Micah 5:1-4a', psalm: 'Psalm 80:2-3, 15-16, 18-19',
      second: 'Hebrews 10:5-10', acclamation: 'Luke 1:38', gospel: 'Luke 1:39-45',
      sourceNote: 'Fourth Sunday of Advent, Year C · U.S. Lectionary 12.'
    }),
    // USCCB dated readings and annual calendar, December 21, 2027, U.S. Lectionary no. 197.
    // Separate first-reading alternatives independently verified by full import replay.
    '2027-12-21': Object.freeze({
      first: 'Song of Songs 2:8-14 or Zephaniah 3:14-18a', psalm: 'Psalm 33:2-3, 11-12, 20-21',
      gospel: 'Luke 1:39-45',
      sourceNote: 'U.S. Lectionary 197 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, December 23, 2027, U.S. Lectionary no. 199.
    '2027-12-23': Object.freeze({
      first: 'Malachi 3:1-4, 23-24', psalm: 'Psalm 25:4-5ab, 8-9, 10 and 14',
      gospel: 'Luke 1:57-66',
      sourceNote: 'U.S. Lectionary 199 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings and annual calendar, December 26, 2027, U.S. Lectionary no. 17.
    // Citation-only; full option-boundary replay is still required before dated-page recovery.
    '2027-12-26': Object.freeze({
      first: 'Sirach 3:2-6, 12-14 or 1 Samuel 1:20-22, 24-28',
      psalm: 'Psalm 128:1-2, 3, 4-5. or Psalm 84:2-3, 5-6, 9-10.',
      second: 'Colossians 3:12-21 or Colossians 3:12-17 or 1 John 3:1-2, 21-24',
      acclamation: 'Colossians 3:15a, 16a or Cf. Acts 16:14b', gospel: 'Luke 2:41-52',
      sourceNote: 'The Holy Family of Jesus, Mary and Joseph, Year C · U.S. Lectionary 17.'
    }),
    // USCCB dated readings, December 28, 2027, U.S. Lectionary no. 698.
    '2027-12-28': Object.freeze({
      first: '1 John 1:5—2:2', psalm: 'Psalm 124:2-3, 4-5, 7cd-8',
      gospel: 'Matthew 2:13-18',
      sourceNote: 'Feast of the Holy Innocents, Martyrs · U.S. Lectionary 698 · no separate Alleluia citation is printed.'
    }),
    // USCCB dated readings, December 30, 2027, U.S. Lectionary no. 203.
    '2027-12-30': Object.freeze({
      first: '1 John 2:12-17', psalm: 'Psalm 96:7-8a, 8b-9, 10',
      gospel: 'Luke 2:36-40',
      sourceNote: 'Sixth Day in the Octave of Christmas · U.S. Lectionary 203 · no separate Alleluia citation is printed.'
    }),
    // USCCB 2027 calendar, printed p. 15, and U.S. Lectionary no. 305.
    '2027-01-11': Object.freeze({
      first: 'Hebrews 1:1-6',
      psalm: 'Psalm 97:1, 2b, 6, 7c, 9',
      acclamation: 'Mark 1:15',
      gospel: 'Mark 1:14-20',
      sourceNote: 'U.S. Lectionary 305 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // USCCB dated page: https://bible.usccb.org/bible/readings/011227.cfm
    '2027-01-12': Object.freeze({
      first: 'Hebrews 2:5-12',
      psalm: 'Psalm 8:2ab and 5, 6-7, 8-9',
      acclamation: '1 Thessalonians 2:13',
      gospel: 'Mark 1:21-28',
      sourceNote: 'U.S. Lectionary 306 · verified references only; the approved reading text is on the USCCB site.'
    }),
    // The dated USCCB pages supply the references the citation API omits.
    // https://bible.usccb.org/bible/readings/021027.cfm
    '2027-02-10': Object.freeze({
      first: 'Joel 2:12-18', psalm: 'Psalm 51:3-4, 5-6ab, 12-13, 14 and 17',
      second: '2 Corinthians 5:20—6:2', acclamation: 'Psalm 95:8', gospel: 'Matthew 6:1-6, 16-18',
      sourceNote: 'Ash Wednesday · U.S. Lectionary 219.'
    }),
    // https://bible.usccb.org/bible/readings/021127.cfm
    '2027-02-11': Object.freeze({
      first: 'Deuteronomy 30:15-20', psalm: 'Psalm 1:1-2, 3, 4 and 6',
      acclamation: 'Matthew 4:17', gospel: 'Luke 9:22-25',
      sourceNote: 'Thursday after Ash Wednesday · U.S. Lectionary 220.'
    }),
    // https://bible.usccb.org/bible/readings/031927.cfm
    '2027-03-19': Object.freeze({
      first: '2 Samuel 7:4-5a, 12-14a, 16', psalm: 'Psalm 89:2-3, 4-5, 27 and 29',
      second: 'Romans 4:13, 16-18, 22', acclamation: 'Psalm 84:5',
      gospel: 'Matthew 1:16, 18-21, 24a or Luke 2:41-51a',
      sourceNote: 'Saint Joseph, Spouse of the Blessed Virgin Mary · U.S. Lectionary 543.'
    }),
    // https://bible.usccb.org/bible/readings/040527.cfm
    '2027-04-05': Object.freeze({
      first: 'Isaiah 7:10-14; 8:10', psalm: 'Psalm 40:7-8a, 8b-9, 10, 11',
      second: 'Hebrews 10:4-10', acclamation: 'John 1:14ab', gospel: 'Luke 1:26-38',
      sourceNote: 'Transferred Annunciation of the Lord · U.S. Lectionary 545.'
    }),
    // USCCB 2027 calendar (p. 45), with the USCCB Year I witness for Lectionary 508:
    // https://bible.usccb.org/bible/readings/112721.cfm
    '2027-11-27': Object.freeze({
      first: 'Daniel 7:15-27', psalm: 'Daniel 3:82, 83, 84, 85, 86, 87',
      acclamation: 'Luke 21:36', gospel: 'Luke 21:34-36',
      sourceNote: 'Saturday of the Thirty-fourth Week in Ordinary Time · U.S. Lectionary 508.'
    }),
    // https://bible.usccb.org/bible/readings/112827.cfm
    '2027-11-28': Object.freeze({
      first: 'Jeremiah 33:14-16', psalm: 'Psalm 25:4-5, 8-9, 10, 14',
      second: '1 Thessalonians 3:12—4:2', acclamation: 'Psalm 85:8', gospel: 'Luke 21:25-28, 34-36',
      sourceNote: 'First Sunday of Advent, Year C · U.S. Lectionary 3.'
    })
  });
  function loadReadings(iso) {
    if (st.readings[iso] !== undefined) return;
    st.readings[iso] = 'loading';
    return feedP.then(async f => {
      const full = f[iso];
      if (hasReadingSections(full, iso)) {
        st.readings[iso] = {full, copyright: f._copyright};
      } else if (iso === EASTER_VIGIL_2027) {
        st.readings[iso] = null; // The weekday citation provider flattens the Vigil’s order.
      } else {
        const recording = officialTrack(iso, full) ? full : null;
        const saved = christmasMass(iso) ? CHRISTMAS_DAY_CITATIONS : selectedMass(iso) || VERIFIED_MASS_CITATIONS[iso] || store.get('ora.readings.' + iso, null);
        if (hasReadingCitations(saved)) {
          st.readings[iso] = recording ? {...saved, recording} : saved;
        } else {
          st.readings[iso] = {citationsPending: true, recording};
          if (recording && st.date === iso) updateRomanReadingsView(iso);
          const citations = await fetchReadingCitations(iso);
          const current = st.readings[iso];
          // The official feed may have supplied the text during this lookup.
          if (current.full) return;
          st.readings[iso] = current.recording ? {...citations, recording: current.recording} : citations;
        }
      }
      if (st.date === iso) updateRomanReadingsView(iso);
    });
  }
  async function fetchReadingCitations(iso) {
    try {
      const response = await fetch(`${READINGS_API}/${iso.slice(0, 4)}/${iso.slice(5)}.json`);
      if (!response.ok) return null;
      const data = await response.json();
      const x = data?.readings && typeof data.readings === 'object' && !Array.isArray(data.readings) ? data.readings : {};
      const cite = value => typeof value === 'string' ? value.trim() : '';
      const out = { first: cite(x.firstReading), psalm: cite(x.psalm), second: cite(x.secondReading), gospel: cite(x.gospel) };
      if (!hasReadingCitations(out)) return null;
      store.set('ora.readings.' + iso, out);
      return out;
    } catch (_) { return null; }
  }
  // References and partial text are useful, but keep checking for the day's
  // imported passages unless this archive was deliberately published without them.
  const romanReadingsVisible = () => document.visibilityState === 'visible' &&
    ((st.tab === 'readings' && st.readRite !== 'byz' && st.readRite !== 'sarum') ||
      ((st.tab === 'more' || st.tab === 'liturgy') &&
        document.querySelector?.('#app [data-inline-mass-readings]')?.dataset.inlineMassReadings === st.date));
  function refreshReadingsFeed() {
    const iso = st.date;
    const previous = st.readings[iso];
    const textSettled = completeReadingText(previous?.full) ||
      (previous?.full && feed?._publication_mode === 'references-only');
    if (!romanReadingsVisible() || feed === null || readingsRefreshPending ||
        previous === undefined || previous === 'loading' ||
        (textSettled && officialTrack(iso, readingRecording(previous)))) return Promise.resolve(false);
    readingsRefreshPending = true;
    feedP = fetchReadingsFeed();
    return feedP.then(f => {
      const full = f[iso];
      const current = st.readings[iso];
      const recording = readingRecording(current);
      const currentTrack = officialTrack(iso, recording);
      const incomingTrack = officialTrack(iso, full);
      if (hasReadingSections(full, iso) && (!current?.full || improvesReadingText(current.full, full))) {
        st.readings[iso] = {full, copyright: f._copyright};
        if (currentTrack && !incomingTrack) st.readings[iso].recording = recording;
      } else if (!currentTrack && incomingTrack) {
        st.readings[iso] = {...current, recording: full};
      } else return false;
      if (st.date === iso && romanReadingsVisible()) updateRomanReadingsView(iso);
      return true;
    }).finally(() => { readingsRefreshPending = false; });
  }
  const readingsSpeech = r => r.full
    ? r.full.sections.map(s => `${s.label}. ${s.cite}.${s.text ? ' ' + s.text.replace(/\bR\.\s*/g, '') : ''}`).join('\n\n')
    : `The Mass readings. First reading, ${r.first || ''}. Psalm, ${r.psalm || ''}. ${r.second ? 'Second reading, ' + r.second + '. ' : ''}${r.acclamation ? 'Gospel acclamation, ' + r.acclamation + '. ' : ''}Gospel, ${r.gospel || ''}.`;
  // The official recording must remain accessible even when the daily import
  // has not supplied a SoundCloud track, or the third-party iframe is blocked.
  function romanReadingsAudioHTML(iso, recording, alternate) {
    const audio = romanReadingAudio(iso, recording, alternate);
    if (!audio) return '';
    const {track, url, label} = audio;
    const link = `<div class="row"><a class="btn" target="_blank" rel="noopener" href="${url}">${label}</a></div>`;
    const player = track ? `<iframe class="readings-audio-player" title="USCCB audio of the readings" width="100%" height="88" scrolling="no" frameborder="0" loading="lazy" allow="autoplay" src="https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Ftracks%2F${track}&visual=false&auto_play=false&hide_related=true&show_comments=false&show_user=false&show_reposts=false"></iframe>` : '';
    return player + link;
  }
  function romanReadingsHTML(iso, showAudio = true, simple = false) {
    const alternate = christmasAlternate(iso, st.christmasMassForm);
    const r = alternate || st.readings[iso];
    const title = `<div class="roman-readings-title">${romanReadingsTitleHTML(r, simple)}</div>`;
    const audio = showAudio ? romanReadingsAudioHTML(iso, readingRecording(r), alternate) : '';
    return `<div data-roman-readings-date="${esc(iso)}">${title}${audio}<div class="roman-readings-content">${romanReadingsContentHTML(iso, r, showAudio, simple, alternate)}</div></div>`;
  }
  function romanReadingsTitleHTML(r, simple = false) {
    return r?.full?.title && !simple ? `<h3 class="reading-main-title">${esc(displayTitle(r.full.title))}</h3>` : '';
  }
  function romanReadingsContentHTML(iso, r, showAudio = true, simple = false, alternate) {
    let h = '';
    const recording = readingRecording(r);
    const source = alternate ? {url: alternate.source, label: 'USCCB page'} : romanReadingSource(iso);
    if (iso === EASTER_VIGIL_2027) {
      h += '<h3>Holy Saturday · Easter Vigil after nightfall</h3><p class="muted">No Mass is celebrated during the day.</p>';
      if (!r?.full) return h +
        '<p><a class="btn" target="_blank" rel="noopener" href="' + source.url +
        '">Read the Easter Vigil in order on USCCB</a></p>';
    }
    if (r === 'loading' || r?.citationsPending) h += '<p class="muted">Loading readings…</p>';
    else if (r && r.full) {
      const incompleteText = !completeReadingText(r.full);
      for (const s of r.full.sections) {
        const passage = String(s.text || '');
        const options = (Array.isArray(s.alternatives) ? s.alternatives : [])
          .filter(a => typeof a?.cite === 'string' && a.cite.trim()).map(a => {
            const text = typeof a.text === 'string' ? a.text : '';
            return `<details class="reading-alternative"><summary>Alternative · ${esc(a.cite)}</summary>${text ? `<div class="tx">${esc(text)}</div>` : ''}${!simple && text ? speakBtn(`Alternative. ${a.cite}. ${text}`) : ''}</details>`;
          }).join('');
        h += `<div class="step reading-group" style="margin-top:10px"><div class="reading-heading"><div class="reading-label">${esc(s.label)}</div>${s.cite ? `<div class="reading-reference">${esc(s.cite)}</div>` : ''}</div>${passage ? `<div class="tx">${esc(passage)}</div>` : ''}${simple ? '' : speakBtn(`${s.label}. ${s.cite}.${passage ? ' ' + passage.replace(/\bR\.\s*/g, '') : ''}`)}${options}</div>`;
      }
      if (incompleteText) h += `<p class="muted"><a href="${source.url}" target="_blank" rel="noopener">Read the full readings online</a></p>`;
      if (!simple) h += `<div class="row">${speakBtn(readingsSpeech(r))}</div>`;
      const gs = r.full.sections.find(s => /gospel/i.test(s.label) && s.cite); if (gs && !simple) h += fathersBlock(gs.cite);
    } else if (r && hasReadingCitations(r)) {
      for (const [k, n] of [['first', 'First Reading'], ['psalm', 'Psalm'], ['second', 'Second Reading'], ['acclamation', 'Gospel Acclamation'], ['gospel', 'Gospel']]) if (typeof r[k] === 'string' && r[k].trim()) h += `<div class="cite"><span>${n}</span><span>${esc(r[k])}</span></div>`;
      if (r.sourceNote) h += `<p class="muted mass-citation-provenance" style="font-size:.8rem">${esc(r.sourceNote)}</p>`;
    } else h += '<p class="muted">Readings aren’t available offline or for this date yet — use the links below.</p>';
    if (!simple) {
      const inlineAudio = !showAudio && romanReadingAudio(iso, recording, alternate);
      const audioLink = inlineAudio ? `<a class="btn" target="_blank" rel="noopener" href="${inlineAudio.url}">USCCB audio</a>` : '';
      const universalis = alternate ? '' : '<a class="btn" target="_blank" rel="noopener" href="https://universalis.com/">Universalis</a>';
      h += `<div class="row"><a class="btn fill" target="_blank" rel="noopener" href="${source.url}">${source.label}</a>${audioLink}${universalis}</div>`;
      if (iso === ADVENT_MONDAY_2027 && !completeReadingText(r?.full))
        h += '<div class="row"><a class="btn" target="_blank" rel="noopener" href="https://bible.usccb.org/bible/readings/112921.cfm">Confirmed Year C readings (USCCB archive)</a></div>';
    }
    if (r && r.full && !simple) h += `<p class="muted" style="font-size:.75rem">${esc(r.copyright || '')} Lectionary for Mass for Use in the Dioceses of the United States, second typical edition, © 2001, 1998, 1997, 1986, 1970 Confraternity of Christian Doctrine, Inc., Washington, DC. All rights reserved.</p>`;
    return h;
  }
  /* OCA lists the same Pascha-based Epistle/Gospel cycle by Orthodox date. For the movable season, map this day to the
     OCA date with the same distance from Pascha, so the cycle lines up even when Pascha differs from the Orthodox one. */
  function ocaDate(iso) {
    const d = P(iso), y = d.getUTCFullYear(), pg = L.westernEaster(y), pj = L.julianEaster(y);
    const k = Math.round((d - pg) / 864e5);
    const e = (k >= -70 && k <= 56) ? L.add(pj, k) : d;
    return `${e.getUTCFullYear()}/${pad(e.getUTCMonth() + 1)}/${pad(e.getUTCDate())}`;
  }
  const bible = c => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(c.replace(/\s*\([^)]*\)/g, '').trim())}&version=RSVCE`;
  const citeLinks = txt => String(txt).split(' · ').map(c => `<a href="${bible(c)}" target="_blank" rel="noopener">${esc(c)}</a>`).join(' · ');
  function melkiteReferenceLink(iso) {
    if (!iso.startsWith('2027-') || Melkite.entry(iso)) return '';
    const month = Number(iso.slice(5, 7));
    const url = `https://www.melkitetypikon.org/calendar/2027/${month}`;
    return `<a class="btn sm" href="${url}" target="_blank" rel="noopener noreferrer">${L.MN[month - 1]} 2027 · Melkite Typikon (independent)</a>`;
  }
  const byzDay = (iso, church = S.byzChurch) => {
    if (church === 'melkite') return Melkite.read(iso) || {sets:[],notes:['Verified Melkite readings are unavailable for this year.']};
    const dated = Edmonton.read(iso); if (dated) return dated;
    const day = ByzLect.read(P(iso), 0, L.westernEaster, 'ukrainian', 9);
    day.notes = day.notes.filter(note => !note.startsWith('Saint Anna’s feast'));
    day.notes.unshift(Edmonton.source.withheld[iso] ? 'Calculated Ukrainian reading cycle: Edmonton’s dated entry has a source conflict and was withheld.' : 'Calculated Ukrainian reading cycle: a verified Edmonton entry is not bundled for this date.');
    return day;
  };
  const byzSpeech = iso => { try { return byzDay(iso).sets.map(s => s.t + '. ' + s.r.map(x => x[0] + ', ' + x[1]).join('. ')).join(' ') } catch (e) { return ''; } };
  function byzReadingsHTML(v, church = S.byzChurch, showDay = true, simple = false) {
    const t = church === S.byzChurch ? v.byz : L.byzantine(P(v.iso), {...S,byzChurch:church});
    // Reading titles show only the principal (first listed) commemoration.
    // The Today card retains the complete list of saints.
    const primaryCommemoration = displayTitle(t.title).split(/;\s*|\.\s+(?=(?:Our|The Holy|Blessed|Saint|Saints|St\.)\b)|\s+[-–—]\s+(?=(?:Father|Saint|St\.|Blessed|Our)\b)/i)[0].trim().replace(/[;.]+$/, '');
    let h = `${showDay ? `<h3 class="reading-main-title">${esc(primaryCommemoration)}</h3>` : ''}${t.tone ? `<p class="muted">Tone ${t.tone}</p>` : ''}`, day = null;
    try { day = byzDay(v.iso, church); } catch (e) { day = null; }
    const hasReadings = day?.sets.length > 0;
    if (day?.sourceWarning) h += `<p class="note byz-reading-note">${esc(day.sourceWarning)}</p>`;
    if (hasReadings) {
      for (const s of day.sets) {
        h += `<div class="step reading-group" style="margin-top:10px">${day.sets.length > 1 ? `<div class="reading-day-title">${esc(s.t)}</div>` : ''}`;
        for (const [lab, cs] of s.r) h += `<div class="reading-heading"><div class="reading-label">${esc(lab)}</div><div class="reading-reference">${esc(cs)}</div></div>` + String(cs).split(' · ').map(c => `<div class="asv" data-ref="${esc(c.replace(/\s*\([^)]*\)/g, '').trim())}"></div>`).join('');
        for (const [lab, cs] of (s.a || [])) h += `<div class="reading-heading"><div class="reading-label">${esc(lab)}</div><div class="reading-reference">${esc(cs)}</div></div>`;
        if (s.chk) h += `<p class="note">Check this one: ${esc(s.chk)}</p>`;
        h += '</div>';
      }
      for (const s of day.sets) { const gr = s.r.find(x => /gospel/i.test(x[0]) && !/matins/i.test(x[0])); if (gr) { if(!simple) h += fathersBlock(String(gr[1]).split(' · ')[0].replace(/\s*\([^)]*\)/g, '')); break; } }
    } else if (simple || !day?.notes?.length) h += '<p class="muted">No reading found in the table for this day.</p>';
    if(day && !simple)for(const n of day.notes || [])h += `<p class="muted">${esc(n)}</p>`;
    if (!simple && hasReadings) h += `<p class="muted" style="font-size:.8rem">Scripture passages are shown above in the public-domain American Standard Version when available. For a Catholic translation or when the text cannot load, use the reference links below.</p>
      <details><summary class="muted">Reading references and backup links</summary>${day.sets.map(s => `<div class="step">${day.sets.length > 1 ? `<b>${esc(s.t)}</b>` : ''}${s.r.map(([lab,cs]) => `<div class="cite"><span>${esc(lab)}</span><span>${citeLinks(cs)}</span></div>`).join('')}</div>`).join('')}</details>`;
    if (!simple && church === 'melkite') {
      if (Melkite.entry(v.iso)) h += '<p class="muted">Melkite Catholic Diocese of Newton · dated 2026 calendar.</p>';
      h += `<div class="row"><a class="btn sm" href="https://melkite.org/liturgical-resources" target="_blank" rel="noopener noreferrer">Newton calendar and propers</a>${melkiteReferenceLink(v.iso)}</div>`;
    } else if (!simple) {
      const e=Edmonton.entry(v.iso);
      h += `<p class="muted">${e ? 'Ukrainian Catholic Eparchy of Edmonton · dated reading references.' : 'New Westminster fixed commemorations and a calculated Ukrainian cycle; Edmonton verification is unavailable for this date.'}</p><div class="row">${e ? `<a class="btn" href="${e.source}" target="_blank" rel="noopener">Edmonton · ${L.MN[P(v.iso).getUTCMonth()]} ${P(v.iso).getUTCDate()} texts</a>` : '<a class="btn" href="https://eeparchy.com/calendar" target="_blank" rel="noopener">Edmonton calendar</a>'}<a class="btn" href="https://nweparchy.ca/menaion/" target="_blank" rel="noopener">Fixed saints · New Westminster</a></div>`;
    }
    return h;
  }


  /* ---------- Church Fathers on the Gospel (public-domain translations, from the open Commentaries Database) ---------- */
  const GBOOK = { mt: 'Matthew', matthew: 'Matthew', mk: 'Mark', mark: 'Mark', lk: 'Luke', luke: 'Luke', jn: 'John', john: 'John' };
  function gospelRef(cite) {
    const m = String(cite || '').match(/^\s*(Mt|Mk|Lk|Jn|Matthew|Mark|Luke|John)\.?\s*(\d+):(\d+)(?:\s*[-–]\s*(?:(\d+):)?(\d+))?(.*)$/i);
    if (!m) return null;
    const book = GBOOK[m[1].toLowerCase()], ch = +m[2], v1 = +m[3], ch2 = m[4] ? +m[4] : ch, v2 = m[5] ? +m[5] : v1, out = [];
    if (ch2 === ch) for (let v = v1; v <= v2; v++) out.push([ch, v]); else out.push([ch, v1]);
    const rest = m[6] || '', more = rest.match(/^\s*,\s*(\d+)(?:\s*[-–]\s*(\d+))?/);
    if (more) { const a = +more[1], b = more[2] ? +more[2] : a; for (let v = a; v <= b; v++) out.push([ch, v]); }
    return { book, verses: out, label: `${book} ${ch}:${v1}${v2 !== v1 && ch2 === ch ? '-' + v2 : ''}` };
  }
  let fathersP = null;
  const loadFathers = () => fathersP || (fathersP = fetch('fathers.json').then(r => { if (!r.ok) throw new Error('x'); return r.json(); }).catch(e => { fathersP = null; throw e; }));
  const AUTH = { 'John Chrysostom': 'St. John Chrysostom', 'Augustine of Hippo': 'St. Augustine', 'Ambrose of Milan': 'St. Ambrose', 'Jerome': 'St. Jerome', 'Gregory the Dialogist': 'St. Gregory the Great', 'Basil of Caesarea': 'St. Basil', 'Hilary of Poitiers': 'St. Hilary', 'Cyril of Alexandria': 'St. Cyril of Alexandria', 'Athanasius of Alexandria': 'St. Athanasius', 'Bede': 'St. Bede', 'Theophylact of Ohrid': 'Theophylact of Ohrid', 'Origen of Alexandria': 'Origen' };
  function fathersBlock(cite) {
    const g = gospelRef(cite); if (!g) return '';
    return `<details class="fathers" data-cite="${esc(cite)}" style="margin-top:12px"><summary><b>Church Fathers on this Gospel</b></summary><div class="fbody muted">Tap to load…</div></details>`;
  }
  document.addEventListener('toggle', async e => {
    const d = e.target; if (!d.classList || !d.classList.contains('fathers') || !d.open || d.dataset.done) return;
    d.dataset.done = '1'; const body = d.querySelector('.fbody'), g = gospelRef(d.dataset.cite);
    try {
      const data = await loadFathers(), bk = data[g.book] || {}, have = g.verses.filter(([c, v]) => bk[c] && bk[c][v]);
      const pick = have.length <= 4 ? have : [0, 1, 2, 3].map(i => have[Math.round(i * (have.length - 1) / 3)]);
      if (!pick.length) { body.textContent = 'No commentary found for this passage.'; return; }
      body.className = 'fbody';
      body.innerHTML = pick.map(([c, v]) => { const [a, t, q] = bk[c][v]; return `<div class="fq"><div class="muted" style="font-size:.78rem">${esc(g.book)} ${c}:${v}</div><p style="font-family:var(--serif);line-height:1.55;margin:2px 0">“${esc(q)}”</p><div class="muted" style="font-size:.78rem">${esc(AUTH[a] || a)} — ${esc(t)}</div></div>`; }).join('') + '<p class="muted" style="font-size:.74rem">Public-domain translations (Newman’s Catena Aurea; Schaff for Chrysostom and Augustine) from the open Commentaries Database. Excerpts are shortened.</p>';
    } catch (err) { d.dataset.done = ''; body.textContent = 'Could not load the commentary. Check your connection and try again.'; }
  }, true);

  /* ---------- art (live from Wikipedia, cached) ---------- */
  /* Multi-source sacred art lookup. Never display a different work under the selected metadata. */
  const artMatch = (a, name) => {
    const title = String(name || '').replace(/[_–—-]/g, ' ').toLowerCase();
    const pattern = a.fm ? new RegExp(a.fm, 'i') : null;
    return pattern ? pattern.test(title) : title.includes(a.t.toLowerCase());
  };
  async function wikipediaArt(a) {
    const u = 'https://en.wikipedia.org/w/api.php?action=query&redirects=1&titles=' + encodeURIComponent(a.wt || a.t) + '&prop=pageimages|info&piprop=thumbnail|name&pithumbsize=1100&inprop=url&format=json&origin=*';
    const r = await fetch(u); if (!r.ok) return null;
    const j = await r.json(), p = j.query && j.query.pages && Object.values(j.query.pages)[0];
    return p && !p.missing && p.thumbnail && artMatch(a, decodeURIComponent(p.pageimage || '')) ? {img:p.thumbnail.source,url:p.fullurl,source:'Wikipedia'} : null;
  }
  async function commonsArt(a) {
    const query = a.q || a.t;
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=15&gsrsearch=' + encodeURIComponent(query) + '&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1100&format=json&origin=*';
    const r = await fetch(u); if (!r.ok) return null;
    const j = await r.json(), pages = Object.values(j.query?.pages || {});
    for (const p of pages) {
      const info = p.imageinfo?.[0], meta = info?.extmetadata || {};
      if (!info || !artMatch(a, p.title)) continue;
      const license = (meta.LicenseShortName?.value || '').toLowerCase();
      if (!(/public domain|^pd|cc0|cc by/.test(license))) continue;
      return {img:info.thumburl || info.url,url:info.descriptionurl,source:'Wikimedia Commons',license:meta.LicenseShortName?.value || ''};
    }
    return null;
  }
  async function metArt(a) {
    const search = await fetch('https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q='+encodeURIComponent(a.t));
    if (!search.ok) return null;
    const ids = (await search.json()).objectIDs || [];
    for (const id of ids.slice(0,8)) {
      const r = await fetch('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+id);
      if (!r.ok) continue;
      const o = await r.json();
      if (!o.isPublicDomain || !o.primaryImageSmall || !artMatch(a,o.title)) continue;
      return {img:o.primaryImageSmall,url:o.objectURL,source:'The Metropolitan Museum of Art',license:'Public domain'};
    }
    return null;
  }
  async function chicagoArt(a) {
    const u='https://api.artic.edu/api/v1/artworks/search?q='+encodeURIComponent(a.t)+'&limit=10&fields=id,title,artist_title,is_public_domain,image_id';
    const r=await fetch(u);if(!r.ok)return null;
    const j=await r.json();
    for(const o of j.data || []){
      if(!o.is_public_domain || !o.image_id || !artMatch(a,o.title))continue;
      return {img:'https://www.artic.edu/iiif/2/'+encodeURIComponent(o.image_id)+'/full/843,/0/default.jpg',url:'https://www.artic.edu/artworks/'+o.id,source:'Art Institute of Chicago',license:'Public domain'};
    }
    return null;
  }
  async function loadArt(a) {
    if (!a || st.art[a.q] !== undefined) return;
    // Museum catalogue records pin the image to the caption's exact object.
    if(a.image){st.art[a.q]={img:a.image,url:a.source,source:a.credit,license:a.license};return;}
    const k='ora.art3.'+a.q, cached=store.get(k,null);
    if(cached && (cached.img || (cached.at && Date.now()-cached.at<864e5))){st.art[a.q]=cached;return;}
    st.art[a.q]='loading';
    let result=null;
    for(const lookup of [wikipediaArt,commonsArt,metArt,chicagoArt]){
      try{result=await lookup(a);if(result?.img)break;}catch(_){}
    }
    const out=result || {img:'',url:'https://commons.wikimedia.org/w/index.php?search='+encodeURIComponent(a.q),source:'No verified image'};
    out.at=Date.now();st.art[a.q]=out;store.set(k,out);render();
  }
  function artHTML(a,big){
    if(!a)return '<p class="muted">Artwork unavailable.</p>';
    loadArt(a);const m=st.art[a.q];
    let h=`<figure class="art" data-art-key="${esc(a.q)}">`;
    h+=m?.img ? `<img src="${esc(m.img)}" alt="${esc(a.t)}" loading="lazy" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.hidden=false"><div class="ph" hidden>Image unavailable. Choose Another to view a different work.</div>` : `<div class="ph">${m==='loading'?'Finding a verified artwork…':'No verified image available. Choose Another.'}</div>`;
    h+=`<figcaption class="artwork-caption"><h3 class="artwork-title">${esc(a.t)}</h3><p class="artwork-artist">${esc(a.a)}</p><dl class="artwork-facts"><div><dt>Created</dt><dd>${esc(a.created)}</dd></div><div><dt>Origin</dt><dd>${esc(a.origin)}</dd></div></dl><p class="artwork-description">${esc(a.p)}</p></figcaption>`;
    if(m?.source && m.img)h+=`<p class="artwork-credit">Image: ${esc(m.source)}${m.license?' · '+esc(m.license):''}</p>`;
    h+=`<div class="row"><button class="btn sm" data-act="artnext">Another</button><a class="btn sm" target="_blank" rel="noopener noreferrer" href="${esc(a.source)}">About this work</a>${speakBtn(`${a.t}. ${a.a}. Created ${a.created}. Origin: ${a.origin}. ${a.p}`)}</div></figure>`;
    return h;
  }

  /* ---------- UI pieces ---------- */
  const hasTTS = false; // computer-voice read-aloud switched off (set to typeof speechSynthesis !== 'undefined' to bring it back)
  const speakBtn = text => hasTTS ? `<button class="listen" data-act="say" data-say="${encodeURIComponent(text)}">🔊 Listen</button>` : '';
  const chip = (t, cls = '') => t ? `<span class="chip ${cls}">${esc(displayTitle(t))}</span>` : '';
  const chipsFor = r => chip(r.rank, MAJOR.test(r.rank || '') ? 'major' : '') + (r.season && r.season !== r.rank ? chip(r.season) : '');
  function alsoHTML(a) { return a && a.length ? `<ul class="also">${a.slice(0, 5).map(x => `<li>${esc(displayTitle(x.title))} <i>— ${esc(x.note)}</i></li>`).join('')}</ul>` : ''; }
  function spokenCard(r, extra) { return `${r.title}. ${r.rank || ''}. ${r.season || ''}. ${r.fast || ''} ${extra || ''}`; }

  // Compact fasting markers describe the calendar's stated observance; see More for discipline distinctions.
  function fastingIcons(r, rite) {
    const fast = String(r.fast || ''), note = String(r.fastingNote || ''), full = fast + ' ' + note;
    if (LiturgicalColors.sunday(r) || !fast || /no fast|fast[- ]free|dispens|fast is lifted/i.test(full)) return '';
    const kinds = [];
    if (/abstinen|no meat|without meat|strict fast|great fast|fast and abstinence/i.test(full)) kinds.push('meat');
    if (rite === 'byz' && /strict fast|no dairy|without dairy|dairy and eggs|meat, dairy/i.test(full)) kinds.push('dairy','eggs');
    if (/no oil|without oil|abstain from oil/i.test(full)) kinds.push('oil');
    if (!kinds.length) return '';
    const paths = {
      meat:'<path d="M6 14c-2-2-1-5 1-7s5-3 7-1 3 5 1 7-5 3-7 3l-2 3-2-2 2-3z"/>',
      dairy:'<path d="M9 3h6v4l2 3v11H7V10l2-3V3zM9 7h6M7 13h10"/>',
      eggs:'<path d="M12 3c-4 0-7 8-7 12a7 7 0 0 0 14 0c0-4-3-12-7-12z"/>',
      oil:'<path d="M12 3c-3 5-6 9-6 12a6 6 0 0 0 12 0c0-3-3-7-6-12z"/>'
    };
    const labels = {meat:'No meat',dairy:'No dairy',eggs:'No eggs',oil:'No oil'};
    return '<div class="fasting-icons" aria-label="Fasting guidance">'+kinds.map(k=>'<span class="fasting-symbol" title="'+labels[k]+'"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[k]+'<path d="M3 21L21 3" stroke-width="1.8"/></svg><span>'+labels[k]+'</span></span>').join('')+'</div>';
  }
  function romanSeasonBadges(r, iso) {
    const d = P(iso), E = L.westernEaster ? L.westernEaster(d.getUTCFullYear()) : null;
    const day = E ? Math.round((d-E)/864e5) : -1;
    const christmasOctave = (d.getUTCMonth() === 11 && d.getUTCDate() >= 25) || (d.getUTCMonth() === 0 && d.getUTCDate() === 1);
    let rank = r.rank || '';
    if (day >= 1 && day <= 6 && r.temporal) rank = 'Easter Octave · Solemnity';
    else if (day === 7 && r.temporal) rank = 'Easter Octave · Sunday';
    else if (christmasOctave && r.temporal && !/Solemnity|Feast/.test(rank)) rank = 'Christmas Octave';
    else if (rank === 'Weekday' && r.season === 'Ordinary Time' && r.color === 'g') rank = 'Ordinary';
    else if (rank === 'Weekday' && r.season === 'Advent') rank = 'Advent Weekday';
    else if (rank === 'Weekday' && r.season === 'Lent') rank = 'Lenten Weekday';
    else if (rank === 'Weekday' && r.season === 'Christmas Time') rank = 'Christmas Season';
    else if (rank === 'Weekday' && r.season === 'Easter Time') rank = 'Easter Season';
    return chip(rank, /Solemnity|Octave|Feast/.test(rank) ? 'major' : '') + (r.season && r.season !== rank ? chip(r.season) : '');
  }
  function cardRoman(v) {
    const r = v.roman;
    return `<section class="card"><div class="lab">${calendarSwatch(r,'roman','sw')}<span class="grow">Roman · modern</span>${speakBtn(spokenCard(r))}</div>
      <div class="calendar-western-title">${calendarCommemorationsHTML(r.title)}</div><div class="chips">${romanSeasonBadges(r,v.iso)}${r.fast && !LiturgicalColors.sunday(r) ? chip(r.fast, LiturgicalColors.fastFree(r.fast) ? '' : 'fast') : ''}</div>
      <p class="muted">Sunday cycle ${r.sundayCycle} · Weekday cycle ${r.weekdayCycle}</p>${r.prayerDay ? `<p class="muted"><a href="${esc(r.prayerDay.source)}" target="_blank" rel="noopener noreferrer">${esc(r.prayerDay.name)}</a> · U.S. day of prayer and penance</p>` : ''}${fastingIcons(r,'roman')}${alsoHTML(r.also)}</section>`;
  }
  function cardByz(v) {
    const r = v.byz;
    return `<section class="card"><div class="lab">${calendarSwatch(r,'byz','sw')}<span class="grow">Byzantine · ${S.byzChurch === "melkite" ? "Melkite" : "Ukrainian"}</span>${speakBtn(spokenCard(r))}</div>
      <div class="calendar-byz-saints">${byzantineCommemorationsHTML(displayTitle(r.title))}</div><div class="chips">${chipsFor(r)}${r.tone ? chip('Tone ' + r.tone) : ''}${chip(r.fastSeason, LiturgicalColors.sunday(r) ? '' : 'fast')}${r.fast && !LiturgicalColors.sunday(r) ? chip(r.fast, LiturgicalColors.fastFree(r.fast) ? '' : 'fast') : ''}</div><p class="muted">${esc(r.fastingNote)}</p>${fastingIcons(r,'byz')}
      ${alsoHTML(r.also)}${r.sourceNote ? `<p class="muted"><a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(r.sourceNote)}</a></p>` : ''}
      ${r.vestmentSource ? `<p class="muted"><a href="${esc(r.vestmentSource)}" target="_blank" rel="noopener noreferrer">Dark vestments · Melkite Typikon</a></p>` : ''}
      ${S.byzChurch === 'melkite' ? melkiteReferenceLink(v.iso) : ''}
      <p class="muted">Pascha ${fmtLong(r.pascha)}${LiturgySchedule.paschalBasis(P(v.iso).getUTCFullYear(),S.byzChurch)?'':' · calculated; not yet verified for this church'}</p></section>`;
  }
  const FMON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function felireHTML(iso, card) {
    const F = window.FELIRE; if (!F || !iso) return '';
    const [, m, d] = iso.split('-').map(Number), t = F[m + '-' + d];
    if (!t) return '';
    return `<div class="felire" style="${card ? '' : 'margin-top:12px;border-top:1px solid var(--line);padding-top:10px'}"><div class="lab"><span class="grow">Félire Óengusso · ${d} ${FMON[m - 1]}</span></div><p class="quote" style="font-style:italic;margin:6px 0 4px">${esc(t)}</p><p class="muted" style="font-size:.74rem;margin:0">Tr. Whitley Stokes (1905) · more under More → Félire Óengusso</p></div>`;
  }
  function cardSarum(v) {
    const r = v.sarum;
    const defaultColorSource = r.colorIsDefault ? '<p><a href="https://1928commonprayer.org/sarum-missal/ordinary-ministry" target="_blank" rel="noopener noreferrer">Sarum Missal · vestment rubrics</a></p>' : '';
    return `<section class="card"><div class="lab">${calendarSwatch(r,'sarum','sw')}<span class="grow">Traditional</span>${speakBtn(spokenCard(r, r.notes))}</div>
      <div class="calendar-western-title">${calendarCommemorationsHTML(r.title)}</div><div class="chips">${chipsFor(r)}${r.fast && !LiturgicalColors.sunday(r) ? chip(r.fast, LiturgicalColors.fastFree(r.fast) ? '' : 'fast') : ''}${chip(r.historicalObservance && r.historicalObservance.name)}</div>
      ${r.historicalObservance ? `<p>${esc(r.historicalObservance.day)}</p><p class="muted">${esc(r.historicalObservance.note)}</p>` : ''}
      ${fastingIcons(r,'sarum')}${r.notes ? `<p style="font-family:var(--serif);font-size:1rem;line-height:1.5">${esc(r.notes)}</p>` : ''}${r.srcText || r.srcNote || r.rankNote || r.colorNote ? `<details class="srcd"><summary>Sources</summary>${r.srcText ? `<p>${esc(r.srcText)}</p>` : ''}${[r.srcNote, r.rankNote, r.colorNote].filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('')}${defaultColorSource}</details>` : ''}${keptHTML(r.kept)}${alsoHTML(r.also)}</section>`;
  }
  function keptHTML(k) {
    if (!k || !k.length) return '';
    const TAG = { I: ['Ireland · documented', ''], E: ['Sarum / England · documented', ''], F: ['Later folklore', 'fast'], U: ['Uncertain', 'fast'], N: ['When it entered the calendar', ''], O: ['Older Gaelic custom · before Sarum', 'fast'] };
    return `<details class="kept-summary" style="margin-top:10px"><summary><b>How it was kept</b></summary>${k.map(e => { const full = String(e.text || '').trim(); const first = full.match(/^.*?[.!?](?=\\s|$)/)?.[0] || full; const brief = first.length > 190 ? first.slice(0,187).replace(/\\s+\\S*$/, '') + '…' : first; return `<div class="kept-entry">${chip(TAG[e.tag][0], TAG[e.tag][1])}<p>${esc(brief)}</p>${full !== brief || e.src.length ? `<details class="kept-source"><summary>Details &amp; sources</summary>${full !== brief ? `<p>${esc(full)}</p>` : ''}${e.src.length ? `<p class="muted">${esc(e.src.join(' · '))}</p>` : ''}</details>` : ''}</div>`; }).join('')}</details>`;
  }
  /* Sarum Mass propers (Warren's Sarum Missal in English). Scripture is hydrated live from the Douay text; prayers not yet transcribed are shown as summaries only. */
  /* ---------- Office of Readings (modern Liturgy of the Hours): the table of readings, with the Scripture in the Douay-Rheims ---------- */
  const NAMEW = n => String(n).replace(/^(Saint|Saints|Our|The|Blessed|Dedication of the|Conversion of|Chair of|Nativity of|Passion of)\s+/i, '').split(/[ ,]/).find(w => w.length > 3) || n;
  function oorSaint(iso, title) {
    const md = (+iso.slice(5, 7)) + '/' + (+iso.slice(8, 10)), A = (self.OOR_SAINTS || {})[md] || [];
    const hit = A.find(e => title.includes(NAMEW(e.n)));
    if (hit) return hit;
    for (const k in (self.OOR_SAINTS || {})) for (const e of self.OOR_SAINTS[k]) if (e.r && title.includes(NAMEW(e.n))) return e;
    return null;
  }
  function oorHTML(iso) {
    if (!self.OOR || !L.oorKey) return '';
    const d = P(iso), r = L.roman(d, S), k = L.oorKey(d, S), md = (+iso.slice(5, 7)) + '/' + (+iso.slice(8, 10));
    let sea = self.OOR[k] || null, sa = null, opt = null;
    if (k === 'saint') sa = ((self.OOR_SAINTS || {})[md] || [])[0] || null;
    else if (!r.temporal) sa = oorSaint(iso, r.title) || (((self.OOR_SAINTS || {})[md] || []).length === 1 ? self.OOR_SAINTS[md][0] : null);
    else opt = ((self.OOR_SAINTS || {})[md] || []).find(e => (r.also || []).some(a => /Optional/.test(a.note) && a.title.includes(NAMEW(e.n)))) || null;
    const big = sa && (k === 'saint' || /^(S|F|FL)$/.test(r.kind || ''));
    const first = big && sa.r ? sa : sea, second = sa || sea;
    const cite = (lab, val) => `<div style="margin:8px 0 2px"><div class="muted" style="font-size:.78rem;text-transform:uppercase;letter-spacing:.04em">${lab}</div><div>${val}</div></div>`;
    const textDetails = entry => entry && entry.a && entry.w ? `<details class="oortx" open style="margin:10px 0 16px"><summary class="muted" style="font-size:.88rem">Second reading text</summary>${entry.scope ? `<p class="muted office-reading-excerpt-note" style="font-size:.82rem">${esc(entry.scope)}</p>` : ''}<div class="oortx-slot" data-k="${esc(entry.a + '|' + entry.w)}"><p class="muted" style="font-size:.8rem">Loading…</p></div></details>` : '';
    let h = `<p class="muted" style="margin:.2em 0 .6em">${esc(displayTitle(r.title))}</p>`;
    // Display only the dated, source-checked Ordinary Time appointments.
    const psalmPlan = {
      '2027-01-11': ['o1-1', [
        ['Psalm 6', '6:2–11', '6(2-11)'],
        ['Psalm 9A, Part I', '9:2–11', '9(2-11)'],
        ['Psalm 9A, Part II', '9:12–21', '9(12-21)']
      ]],
      '2027-01-12': ['o1-2', [
        ['Psalm 10, Part I', '10:1–11', '9(22-32)', '9:22–32'],
        ['Psalm 10, Part II', '10:12–18', '9(33-39)', '9:33–39'],
        ['Psalm 12', '12:2–9', '11(2-9)', '11:2–9']
      ]],
      '2027-01-13': ['o1-3', [
        ['Psalm 18, Part I', '18:2–7', '17(2-7)', '17:2–7'],
        ['Psalm 18, Part II', '18:8–20', '17(8-20)', '17:8–20'],
        ['Psalm 18, Part III', '18:21–30', '17(21-30)', '17:21–30']
      ]],
      '2027-01-17': ['o2-0', [
        ['Psalm 104, Part I', '104:1–12', '103(1-12)', '103:1–12'],
        ['Psalm 104, Part II', '104:13–23', '103(13-23)', '103:13–23'],
        ['Psalm 104, Part III', '104:24–35', '103(24-35)', '103:24–35']
      ]]
    }[iso];
    const psalmRefs = psalmPlan?.[0] === k && r.temporal ? psalmPlan[1] : [];
    const psalmBlocks = psalmRefs.map(([title, range, ref, douayRange]) => ({
      title, range, douayRange, rows: Hours.modernPsalm(ref)[0]?.rows
    }));
    const hasPreview = psalmBlocks.length > 0 && psalmBlocks.every(p => p.rows?.length);
    // Neither the readings index nor the dated historical preview is the full Hour.
    h += `<p class="muted office-readings-limits" style="font-size:.82rem;margin:0 0 12px"><b>${hasPreview ? 'Readings index and psalm preview' : 'Readings index only'} — not the complete Office of Readings.</b> For the full Hour, use the online links below.</p>`;
    if (hasPreview) h += `<details class="sec office-psalmody-preview">
      <summary>Psalmody preview · Douay–Rheims</summary>
      <p class="muted" style="font-size:.82rem">Psalms only. Office references appear in the headings; Douay–Rheims (Vulgate numbering) is noted where it differs. This is not the approved First Edition translation. Antiphons, doxologies and psalm prayers are not included.</p>
      ${psalmBlocks.map(p => `<section class="office-preview-psalm"><h4>${esc(p.title)} · ${esc(p.range)}</h4>${p.douayRange ? `<p class="muted">Douay–Rheims: ${esc(p.douayRange)}</p>` : ''}<p class="tx">${p.rows.map(row => `<span data-verse="${esc(row[0])}">${esc(row[2]).replace(/\s*\*\s*/g, ' ')}</span>`).join('<br>')}</p></section>`).join('')}
    </details>`;
    if (first && first.r) {
      h += cite('First reading', `<a href="${bible(first.r)}" target="_blank" rel="noopener">${esc(first.r)}</a>`);
      let parts = first.firstReadingPreview;
      if (iso === '2027-01-17' && k === 'o2-0' && r.temporal && first.q === 'deuteronomy 1:1|deuteronomy 1:6-18') {
        // Public-domain Douay–Rheims 1899 American Edition, checked against the pinned source in the roadmap.
        parts = [
          ['Deuteronomy 1:1', 1, [
            'These are the words, which Moses spoke to all Israel beyond the Jordan, in the plain wilderness, over against the Red Sea, between Pharan and Thophel and Laban and Haseroth, where there is very much gold:'
          ]],
          ['Deuteronomy 1:6–18', 6, [
            'The Lord our God spoke to us in Horeb, saying: You have stayed long enough in this mountain:',
            'Turn you, and come to the mountain of the Amorrhites, and to the other places that are next to it, the plains and the hills and the vales towards the south, and by the sea shore, the land of the Chanaanites, and of Libanus, as far as the great river Euphrates.',
            'Behold, said he, I have delivered it to you: go in and possess it, concerning which the Lord swore to your fathers Abraham, Isaac, and Jacob, that he would give it to them, and to their seed after them.',
            'And I said to you at that time:',
            'I alone am not able to bear you: for the Lord your God hath multiplied you, and you are this day as the stars of heaven, for multitude.',
            '(The Lord God of your fathers add to this number many thousands, and bless you as he hath spoken.)',
            'I alone am not able to bear your business, and the charge of you and your differences.',
            'Let me have from among you wise and understanding men, and such whose conversation is approved among your tribes, that I may appoint them your rulers.',
            'Then you answered me: The thing is good which thou meanest to do.',
            'And I took out of your tribes men wise and honourable, and appointed them rulers, tribunes, and centurions, and officers over fifties, and over tens, who might teach you all things.',
            'And I commanded them, saying: Hear them, and judge that which is just: whether he be one of your country, or a stranger.',
            'There shall be no difference of persons, you shall hear the little as well as the great: neither shall you respect any man’s person, because it is the judgment of God. And if any thing seem hard to you, refer it to me, and I will hear it.',
            'And I commanded you all things that you were to do.'
          ]]
        ];
      }
      if (parts) {
        h += `<details class="office-first-reading-preview" open style="margin:10px 0 16px">
          <summary class="muted" style="font-size:.88rem">First reading text · Douay–Rheims</summary>
          <p class="muted" style="font-size:.82rem">1899 American Edition · Historical translation. The approved First Edition uses different wording.</p>
          ${first.firstReadingPreview ? '<p class="muted" style="font-size:.82rem">The final verse ends at the Office’s closing clause.</p>' : ''}
          ${parts.map(([ref, start, verses]) => `<section><h4>${esc(ref)}</h4><p class="tx">${verses.map((verse, i) => `<sup>${start + i}</sup>${esc(verse)}`).join(' ')}</p></section>`).join('')}
        </details>`;
      } else if (first.q) h += `<details open style="margin:10px 0 16px"><summary class="muted" style="font-size:.88rem">First reading text · Douay–Rheims translation</summary>${first.draRef ? `<p class="muted" style="font-size:.82rem">In the Douay–Rheims this passage is numbered ${esc(first.draRef)}.</p>` : ''}<div class="asv" data-tr="dra" data-ref="${esc(first.q)}" style="font-family:var(--serif);font-size:1.02rem;line-height:1.55"></div></details>`;
      // A citation without a verified Douay search range must not hydrate an unrelated passage.
      else h += '<p class="muted office-reading-text-unavailable" style="font-size:.82rem">The Douay–Rheims verse numbers do not match this reading. Use Full office below for the appointed passage online.</p>';
    }
    if (second && second.a) {
      h += cite('Second reading', `<span style="font-family:var(--serif);font-size:1.02rem">${esc(second.a)}</span> <span class="muted">· <i>${esc(second.w)}</i></span>`);
      h += textDetails(second);
    }
    if (opt) h += `<p class="muted" style="font-size:.78rem;margin:2px 0">If ${esc(opt.n)} is kept today, the second reading is from ${esc(opt.a)}, <i>${esc(opt.w)}</i>.</p>` + textDetails(opt);
    if (!(first && first.r) && !(second && second.a)) h += `<p class="muted">This day is not in the table of readings Ora uses${k === 'asc-thu' ? ' (Thursday of the 6th week of Easter, where the Ascension is kept on Sunday)' : ''}. Universalis has the full office.</p>`;
    else if (!(second && second.a)) h += `<p class="muted" style="font-size:.78rem">The second reading for this day is not in the table Ora uses; Universalis has it.</p>`;
    const externalCalendar = S.ascension === 'thursday' ? 'usa.boston' : 'usa';
    const externalBase = `https://universalis.com/${externalCalendar}/${iso.replace(/-/g, '')}/`;
    h += `<div class="row"><a class="btn sm fill" target="_blank" rel="noopener noreferrer" href="${externalBase}readings.htm">Full office (Universalis)</a><a class="btn sm" target="_blank" rel="noopener noreferrer" href="${externalBase}i-readings.htm">First Hour · with Invitatory</a></div>`;
    h += `<p class="muted" style="font-size:.74rem">Use the Invitatory version if this is your first Hour of the day. External prayers require internet; local observances, translations and available dates may differ. From the <i>Liturgy of the Hours</i> (index by Felix Just, S.J.). In-app Scripture previews use the Douay–Rheims, not the First Edition wording. Second readings include historical translations and selected First Edition texts, with their sources shown in the reading.</p>`;
    return h;
  }
  function sarumMassHTML(v) {
    const m = v.sarum.mass;
    if (!m) return `<h3 class="reading-main-title traditional-reading-title">${esc(displayTitle(v.sarum.title))}</h3><p class="muted">No traditional Mass is given for this day. Warren’s Sarum Missal has no Mass that matches this day’s feast, and no Irish proper has been found.</p>`;
    let h = `<h3 class="reading-main-title traditional-reading-title">${esc(displayTitle(m.title))}</h3>${m.note ? `<details class="srcd"><summary>About this text</summary><p>${esc(m.note)}</p></details>` : ''}`;
    for (const p of m.parts) {
      if (p.douay) h += `<div class="reading-heading"><div class="reading-label">${esc(p.k)}</div><div class="reading-reference">${esc(p.pr)}</div></div>${p.inc ? `<p class="muted"><i>${esc(p.inc)}</i></p>` : ''}${p.douay.label ? `<p class="muted" style="font-size:.78rem">${esc(p.douay.label)}</p>` : ''}<div class="asv sarum-bundled-scripture" data-bundled-ref="${esc(p.ref)}">${p.douay.verses.map(([n, t]) => `<sup>${esc(n)}</sup>${esc(t)}`).join(' ')}</div><div class="muted" style="font-size:.74rem;margin-top:4px">${esc(p.douay.translation)} (${esc(p.douay.edition)}), public domain. Bundled with Ora; no connection needed.</div>`;
      else if (p.ref) h += `<div class="reading-heading"><div class="reading-label">${esc(p.k)}</div><div class="reading-reference">${esc(p.pr)}</div></div>${p.inc ? `<p class="muted"><i>${esc(p.inc)}</i></p>` : ''}<div class="asv" data-tr="dra" data-ref="${esc(p.ref)}"></div>`;
      else h += `<div class="reading-heading"><div class="reading-label">${esc(p.k)}</div></div><p style="white-space:pre-line;font-family:var(--serif);font-size:1.02rem;line-height:1.55">${esc(p.tx)}</p>`;
    }
    const scriptureSource = m.parts.some(p => p.douay)
      ? "Scripture translation: Douay-Rheims (public domain)."
      : "Epistle and Gospel in full: Douay-Rheims (public domain).";
    return h + `<p class="muted" style="font-size:.74rem">Source: ${esc(m.source)}. ${scriptureSource}</p>`;
  }

  /* ---------- at-a-glance: today ---------- */
  const FEASTRANK = /Solemnity|Feast|Holy Day|Great Feast|Triduum|Principal|Double/;
  function status(r, rite) {
    const rk = r.rank || '';
    const alsoFeast = (r.also || []).find(x => FEASTRANK.test(x.note || ''));
    const major = /Solemnity|Principal|Great Feast|Feast of the Lord|Holy Day/.test(rk);
    const feast = r.isFeast || (FEASTRANK.test(rk) && !/Holy Week/.test(rk)) || !!alsoFeast;
    const sunday = LiturgicalColors.sunday(r);
    let fast = sunday ? '' : (r.fast || (r.ember ? 'Ember Day — fast and abstinence' : ''));
    // A source label such as 'No fast' cannot become a Fast Day badge or violet day.
    if (LiturgicalColors.fastFree(fast)) fast = '';
    if (fast && major && /day of abstinence|traditional day|Friday of Lent|abstinence from meat$/.test(fast) && !/strict|Great Fast/.test(fast)) fast = '';
    const minor = /Memorial|Saint|Commemoration|Octave|lessons|Memory/.test(rk);
    const martin = rite === 'sarum' && r.historicalObservance && r.historicalObservance.name === "St. Martin's Lent";
    const seasonalFast = rite === 'byz' && !!r.fastSeason && !sunday;
    const easter = LiturgicalColors.easterSeason(r);
    const paschal = rite === 'byz' && r.season === 'Pentecostarion';
    const kind = feast && fast ? 'both' : feast ? 'feast' : fast ? 'fast' : seasonalFast ? 'season' : 'plain';
    const title = String(r.title || '');
    // A red color does not, by itself, establish martyrdom: e.g. Pentecost.
    const holySpirit = LiturgicalColors.pentecost(r);
    const martyr = /\b(?:martyr|martyrs|hieromartyr|protomartyr|great.martyr)\b/i.test(title);
    const roseSunday = /\b(?:Gaudete|Laetare) Sunday\b/i.test(title);
    const rankLabel = /Solemnity/i.test(rk) ? 'Solemnity' : /Great Feast|Principal/i.test(rk) ? 'Major Feast' : feast ? 'Feast' : '';
    const melkiteCommemoration = rite === 'byz' && S.byzChurch === 'melkite' && rk === 'Diocesan calendar' && title !== 'Weekday' && !feast;
    // Prefer the fasting badge to the generic feast badge for Roman Ash Wednesday.
    const ashWednesday = rite === 'roman' && title === 'Ash Wednesday' && !!fast;
    const adventWeekday = rite === 'roman' && rk === 'Weekday' && r.season === 'Advent';
    const badge = ashWednesday ? 'Fast Day' : holySpirit ? 'Holy Spirit' : martyr ? 'Martyr' : roseSunday ? (/Gaudete/i.test(title) ? 'Gaudete' : /Laetare/i.test(title) ? 'Laetare' : 'Sunday') :
      feast ? rankLabel : melkiteCommemoration ? 'Commemoration' : kind === 'fast' ? (/strict/i.test(fast) ? 'Strict Fast' : 'Fast Day') :
      sunday ? 'Sunday' : martin ? "St. Martin's Lent" : rk === 'Sunday' ? 'Sunday' :
      minor ? (/Octave/.test(rk) ? 'Octave' : /lessons/.test(rk) ? 'Feast' : 'Memorial') :
      easter ? 'Easter Season' : paschal ? 'Paschal Season' :
      kind === 'season' ? 'Fasting Season' :
      adventWeekday ? 'Advent weekday' : rk === 'Sunday' ? 'Sunday' : rite === 'byz' ? 'Weekday' : 'Ordinary Day';
    const name = alsoFeast && !FEASTRANK.test(rk) ? alsoFeast.title : (feast || minor ? r.title : '');
    const observance = r.historicalObservance;
    const historical = rite === 'sarum' && observance && observance.name === "St. Martin's Lent";
    const shortName = historical ? name.replace(/\s*\/\s*Saint Martin's Lent/i, '') : name;
    const summary = historical ? [shortName, fast, observance.name].filter(Boolean) : [name, fast, r.fastSeason, observance && observance.name, observance && observance.day].filter(Boolean);
    return {kind, badge, detail:[...new Set(summary)].join(' · '), martyr, holySpirit, roseSunday, feast, minor, fast, melkiteCommemoration};
  }
  function observanceColor(r, rite) {
    return LiturgicalColors.observance(r,rite,status(r,rite));
  }
  function calendarDisplayColor(r,rite){
    return observanceColor(r,rite);
  }
  // Category colours exactly match the printed calendar legend.
  const CALENDAR_CATEGORY_COLORS = {
    g:'#59805d',v:'#8a6ba4',r:'#b23e3e',w:'#eee8d9',
    gold:'#c9a227',rose:'#c9899e',blue:'#3b729f',
    y:'#c9a227',k:'#1c1c1c'
  };
  const COLOR_NAMES = {g:'green',v:'violet',r:'red',w:'white',gold:'gold',rose:'rose',blue:'blue',y:'yellow',k:'black',dark:'dark'};
  function vestmentLabel(day, color) {
    const name = COLOR_NAMES[color] || color;
    return day.colorIsDefault ? `Ora’s default vestment color ${name}` : `Vestment color ${name}`;
  }
  function calendarPair(r,rite){
    return LiturgicalColors.devotionalPair(r,rite,status(r,rite));
  }
  function calendarSwatch(r,rite,cls='dot'){
    const p=calendarPair(r,rite);
    const season=LiturgicalColors.season(r,rite);
    const label=`${vestmentLabel(r,r.color||'w')}; daily observance color ${COLOR_NAMES[p.observance]}; liturgical season ${season.label} (${COLOR_NAMES[p.category]||p.category})`;
    return `<span class="${cls}${p.dual?' dual':''}" style="--c:${col(p.observance)}${p.dual?';--ring:'+(CALENDAR_CATEGORY_COLORS[p.category]||col(p.category)):''}" data-vestment="${esc(r.color||'w')}" data-observance="${esc(p.observance)}" data-category="${esc(p.category)}" data-season="${esc(season.label)}" title="${esc(label)}"></span>`;
  }
  // Today shows the liturgical prayer season at left, not a fasting status.
  function todaySeasonDot(info){
    const shade=CALENDAR_CATEGORY_COLORS[info.color]||col(info.color);
    return '<span class="today-indicator-slot" aria-hidden="true"><span class="today-season-dot" data-season-color="'+esc(info.color)+'" style="--season-dot:'+shade+'" title="'+esc(info.label)+'"></span></span>';
  }
  function glanceSeason(r, rite, iso) {
    if (rite === 'byz') {
      const fasting = String(r.fast || '').replace(/\s*[—–-]\s*Edmonton guidance\b/gi, '').replace(/\bEdmonton guidance\b/gi, '').trim();
      const parts = [r.season, r.tone ? 'Tone ' + r.tone : '', /Vigil|Polyeleos|Doxology|Stichera|Great Feast|Holy Week/.test(r.rank || '') ? r.rank : '', r.fastSeason, fasting].filter(Boolean);
      return [...new Set(parts)].join(' · ') + ' · ' + (S.byzChurch === 'melkite' ? 'Melkite' : 'Ukrainian');
    }
    if (rite === 'sarum') {
      const historical = r.historicalObservance;
      if (historical?.name === "St. Martin's Lent") return [...new Set([historical.name, historical.day, r.fast].filter(Boolean))].join(' · ');
      return [...new Set([historical?.name, historical?.day, r.fast].filter(Boolean))].join(' · ');
    }
    // Memorials and feasts can hide the underlying Ordinary Time week.
    // Find the nearest ordinary weekday in the same calendar week.
    if (r.season === 'Ordinary Time' && !/Ordinary Time/i.test(r.title)) {
      const d = P(iso), wd = d.getUTCDay();
      for (let offset = -((wd + 6) % 7); offset <= 6 - ((wd + 6) % 7); offset++) {
        const candidate = L.roman(L.add(d, offset), S);
        const match = candidate.title.match(/(?:of the |the )(\d+(?:st|nd|rd|th)) Week in Ordinary Time/i);
        if (match) return match[1] + ' Week in Ordinary Time';
      }
    }
    return r.title;
  }
  function byzantineCommemorations(title) {
    return String(title || '')
      .split(/;\s*|\.\s+(?=(?:Our|The Holy|Blessed|Saint|Saints|St\.)\b)|\s+[-–—]\s+(?=(?:Father|Our|The Holy|Saint|Saints|St\.|Blessed)\b)/i)
      .map(item => item.trim().replace(/[;.]+$/, '').trim()).filter(Boolean);
  }
  function byzantineCommemorationsHTML(title) {
    const entries = byzantineCommemorations(title).map(displayTitle);
    if (entries.length < 2) return esc(entries[0] || displayTitle(title || ''));
    return '<div class="byz-commemorations">' + entries.map((item, index) =>
      '<div class="byz-commemoration' + (index ? ' subsequent' : '') + '">' + esc(item) + '</div>'
    ).join('') + '</div>';
  }
  // Only split explicit multi-observance punctuation; keep joint feasts,
  // descriptive commas, and titles such as "Saints Peter and Paul" intact.
  function westernCommemorations(title) {
    return String(title || '').split(/\s*[;•·]\s*|\s+\/\s+(?=(?:St\.|Saint|Saints|Blessed|Feast|Commemoration)\b)/i)
      .map(part => part.trim().replace(/[;.]+$/, '').trim()).filter(Boolean);
  }
  function calendarCommemorationsHTML(title) {
    const entries = westernCommemorations(title).map(displayTitle);
    if (entries.length < 2) return esc(entries[0] || displayTitle(title || ''));
    return '<div class="calendar-observances">' + entries.map((item,index) =>
      '<div class="calendar-observance' + (index ? ' subsequent' : '') + '">' + esc(item) + '</div>'
    ).join('') + '</div>';
  }
  // An installed client can briefly load an older calendar script during an update.
  const bostonHolyDay = iso => L.bostonHolyDay?.(iso) || null;
  function bostonObligationNotice(iso) {
    const feast = bostonHolyDay(iso);
    if (!feast) return '';
    const timing = feast === 'Ascension of the Lord' && S.ascension === 'sunday'
      ? ' · Boston observes Ascension on Thursday, independently of your selected calendar setting.' : '';
    return `<div class="boston-obligation" style="margin-top:12px"><b>Roman Catholic · Boston: Holy day of obligation</b><br>${esc(feast + timing)} · <a href="https://www.evangelizeboston.com/resources/divine-worship/" target="_blank" rel="noopener noreferrer">Archdiocesan calendar</a></div>`;
  }
  function glanceHTML(v) {
    const rows = [['Roman', v.roman, 'roman'], ['Byzantine', v.byz, 'byz'], ['Traditional', v.sarum, 'sarum']];
    return `<section class="card glance"><div class="lab liturgical-day-heading">${todayAccent("calendar")}<span class="grow">The Liturgical Day</span></div>` + rows.map(([n, r, k]) => {
      const x = status(r, k);
      // Today should state the observance plainly. Fasting qualifications,
      // feast allowances and calendar-cycle detail belong in Calendar, not
      // beneath every rite choice on this compact card.
      const detail = k === 'byz' ? displayTitle(r.title) : k === 'sarum' ? String(r.title || '').split(/\s*[·•]\s*St\. Martin's Lent\b/i)[0].trim() : r.title;
      const shown = k === 'byz' ? (byzantineCommemorations(detail)[0] || detail) :
        k === 'sarum' ? (westernCommemorations(detail)[0] || detail) :
        westernCommemorations(detail)[0] || detail;
      const detailHTML = esc(displayTitle(shown));
      const season = LiturgicalColors.season(r,k);
      const vestment = r.color || 'w';
      const observance = observanceColor(r,k);
      const badgeFill = col(observance);
      const ink = ['w','gold','rose'].includes(observance) ? '#000' : '#fff';
      const colors = `${vestmentLabel(r,vestment)}; daily observance color ${COLOR_NAMES[observance]}; liturgical season ${season.label} (${COLOR_NAMES[season.color]||season.color})`;
      const discipline = LiturgicalColors.discipline(r,k);
      const prayerDay = k === 'roman' ? r.prayerDay : null;
      return `<div class="gl ${x.kind}${S.rite === k ? ' selected' : ''}" style="--today-category:${CALENDAR_CATEGORY_COLORS[season.color]||col(season.color)}" data-category="${esc(season.color)}" data-vestment="${esc(vestment)}" data-observance="${esc(observance)}" data-season="${esc(season.label)}" data-discipline="${esc(discipline?.kind||'')}" role="button" tabindex="0" data-act="rite" data-v="${k}" aria-pressed="${S.rite === k}" aria-label="Use ${n} for prayers and readings. ${esc(colors)}${discipline ? '; '+esc(discipline.label) : ''}${prayerDay ? '; '+esc(prayerDay.name)+' (U.S.)' : ''}"><span class="today-rite">${todaySeasonDot(season)}<span class="gn">${n}</span></span><span class="today-badges"><span class="gb" style="--badge-fill:${badgeFill};background:${badgeFill};color:${ink}">${esc(x.badge)}</span></span>${detail ? `<div class="gd">${detailHTML}${prayerDay ? `<br><span class="muted">${esc(prayerDay.name)} · U.S.</span>` : ''}</div>` : ''}</div>`;
    }).join('') + bostonObligationNotice(v.iso) + '</section>';
  }

  /* ---------- tabs ---------- */
  const POPE = { '2026-01': ['For prayer with the word of God', 'Scripture as nourishment and hope, helping to build a more fraternal, missionary Church.'], '2026-02': ['For children with incurable diseases', 'Medical care and support for sick children and their families.'], '2026-03': ['For disarmament and peace', 'Progress on disarmament, especially nuclear, and dialogue in place of violence.'], '2026-04': ['For priests in crisis', 'That priests facing a crisis of vocation are accompanied and understood by their communities.'], '2026-05': ['That everyone might have food', 'Less food waste and fair access to good food for all.'], '2026-06': ['For the values of sports', 'Sport as a way to peace, encounter and dialogue, building respect and solidarity.'], '2026-07': ['For respect for human life', 'Protecting human life at every stage as a gift from God.'], '2026-08': ['For evangelization in the city', 'New ways to proclaim the Gospel and build community in large, lonely cities.'], '2026-09': ['For the care of water', 'Just, sustainable management of water so that everyone has equal access.'], '2026-10': ['For mental health ministry', 'Mental health ministry across the Church, countering stigma and discrimination.'], '2026-11': ['For the proper use of wealth', 'That wealth be used for the common good and for those with less, and never selfishly.'], '2026-12': ['For single-parent families', 'Support in the Church, and strength in faith, for families missing a mother or father.'] };
  /* weekly Angelus prayer requests: angelus.json, written by fetch_angelus.py in the daily GitHub Action */
  let angelus = store.get('ora.angelus', null);
  fetch('angelus.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (j && j.date) { const ch = !angelus || angelus.date !== j.date; angelus = j; store.set('ora.angelus', j); if (ch && st.tab === 'today') render(); } }).catch(() => {});
  function popeCard(iso) {
    const p = POPE[iso.slice(0, 7)], mo = L.MN[+iso.slice(5, 7) - 1], Q = C.POPEQ || [];
    const n = Math.round(P(iso).getTime() / 864e5), q = Q.length ? Q[(((n + st.popeShift) % Q.length) + Q.length) % Q.length] : null;
    let h = `<section class="card pope-card"><div class="lab"><svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" style="flex:none;display:block;margin:0"><g fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><g stroke="#a9aeb6" transform='matrix(-1 0 0 1 32 0)'><path d="M9.6 22.4 25.5 6.5"/><circle cx="7.2" cy="24.8" r="3.3"/><circle cx="7.2" cy="24.8" r=".9" fill="#a9aeb6" stroke="none"/><path d="M22.3 9.7l3 3 1.6-1.6-1.4-1.4 1.2-1.2-1.6-1.6" /><path d="M10.6 21.4l1.4 1.4M12 20l1 1"/></g><g stroke="#c9a227"><path d="M9.6 22.4 25.5 6.5"/><circle cx="7.2" cy="24.8" r="3.3"/><circle cx="7.2" cy="24.8" r=".9" fill="#c9a227" stroke="none"/><path d="M22.3 9.7l3 3 1.6-1.6-1.4-1.4 1.2-1.2-1.6-1.6" /><path d="M10.6 21.4l1.4 1.4M12 20l1 1"/></g></g></svg><span class="grow">From the Holy Father</span></div>`;
    if (q) h += `<div class="pope-reflection"><div class="quote">“${esc(q.t)}”<small>${esc(q.s)} · <a target="_blank" rel="noopener" href="${esc(q.u)}">${esc(q.w)}</a></small></div><div class="row">${speakBtn(`${q.t} — ${q.s}, ${q.w}`)}<button class="btn sm" data-act="pnext">Another</button></div></div>`;
    h += `<div class="pope-subsection"><div class="pope-subheading">Prayer intention <span class="muted">· ${esc(mo)}</span></div>${p ? `<p class="pope-intention-title">${esc(p[0])}</p><p class="muted pope-intention-text">${esc(p[1])}</p>` : '<p class="muted">This month’s intention is available from the official source.</p>'}<a class="pope-source-link" target="_blank" rel="noopener" href="https://www.popesprayer.va/praywiththepope/">Pray with the Pope</a></div>`;
    const ag = angelus, agAge = ag && ag.date ? (P(iso) - P(ag.date)) / 864e5 : 99;
    if (ag && Array.isArray(ag.pray) && ag.pray.length && agAge >= 0 && agAge < 14) {
      h += `<div class="pope-subsection"><div class="pope-subheading">Angelus <span class="muted">· ${esc(fmtShort(ag.date))}</span></div><p class="pope-angelus-preview">${esc(ag.pray[0])}</p><details class="pope-angelus-details"><summary>Read all ${ag.pray.length} prayer requests</summary><ul>${ag.pray.map(t => `<li>${esc(t)}</li>`).join('')}</ul></details>${ag.url ? `<a class="pope-source-link" target="_blank" rel="noopener" href="${esc(ag.url)}">Read the full Angelus on vatican.va</a>` : ''}</div>`;
    }
    h += '</section>';
    return h;
  }
  const HIST = [
[1, 1, 1968, "Pope Paul VI keeps the first World Day of Peace. St Basil the Great also dies on this date in 379."],
[1, 2, 1873, "St Thérèse of Lisieux is born at Alençon."],
[1, 3, 512, "St Genevieve, patroness of Paris, dies (traditional date)."],
[1, 4, 1821, "St Elizabeth Ann Seton, foundress of the Sisters of Charity in the United States, dies."],
[1, 5, 1860, "St John Neumann, bishop of Philadelphia, dies."],
[1, 6, 1937, "St André Bessette, the porter of Montreal's Oratory of St Joseph, dies."],
[1, 7, 1536, "Catherine of Aragon, who refused to accept the annulment of her marriage, dies at Kimbolton."],
[1, 8, 1198, "Lotario de' Segni is elected pope and takes the name Innocent III."],
[1, 9, 1431, "The trial of Joan of Arc opens at Rouen."],
[1, 10, 236, "Fabian is elected Bishop of Rome."],
[1, 11, 529, "St Theodosius the Cenobiarch, father of the monks of Palestine, dies (traditional date)."],
[1, 12, 690, "St Benedict Biscop, founder of Wearmouth and Jarrow, dies (about this year)."],
[1, 13, 367, "St Hilary of Poitiers, defender of the Nicene faith, dies (traditional date)."],
[1, 14, 1752, "St Devasahayam Pillai, a convert from Hinduism, is martyred in Travancore."],
[1, 15, 570, "St Ita of Killeedy, 'foster-mother of the saints of Ireland', dies (traditional date)."],
[1, 16, 1220, "St Berard and his companions, the first Franciscan martyrs, are killed in Morocco."],
[1, 17, 356, "St Antony the Great, father of monks, dies in the Egyptian desert (traditional date)."],
[1, 18, 1562, "The Council of Trent reassembles for its third and final period."],
[1, 19, 1095, "St Wulfstan, bishop of Worcester, dies (on the 19th or 20th; his feast is kept today)."],
[1, 20, 250, "Pope St Fabian is martyred in the Decian persecution."],
[1, 21, 304, "St Agnes is martyred in Rome (traditional date)."],
[1, 22, 1922, "Pope Benedict XV dies."],
[1, 23, 667, "St Ildephonsus, archbishop of Toledo, dies (traditional date)."],
[1, 24, 2002, "John Paul II gathers religious leaders at Assisi for a Day of Prayer for Peace in the World."],
[1, 25, 1959, "John XXIII announces the Second Vatican Council at St Paul Outside the Walls."],
[1, 26, 1564, "Pius IV confirms the decrees of the Council of Trent in the bull Benedictus Deus."],
[1, 27, 1540, "St Angela Merici, foundress of the Ursulines, dies at Brescia."],
[1, 28, 814, "Charlemagne, crowned emperor by Leo III in 800, dies."],
[1, 30, 1923, "Blessed Columba Marmion, the Dublin-born abbot of Maredsous, dies."],
[1, 31, 1888, "St John Bosco, apostle of young people, dies in Turin."],
[2, 1, 525, "St Brigid of Kildare dies, traditionally about this year."],
[2, 2, 1594, "Giovanni Pierluigi da Palestrina, master of Catholic church music, dies in Rome."],
[2, 3, 316, "St Blaise, bishop of Sebaste, is martyred (traditional date)."],
[2, 4, 1693, "St John de Britto, Jesuit missionary, is martyred in southern India."],
[2, 5, 1597, "Twenty-six Christians, including St Paul Miki, are crucified at Nagasaki."],
[2, 6, 1922, "Achille Ratti is elected pope as Pius XI."],
[2, 7, 1878, "Pope Pius IX dies after the longest reign of any pope since St Peter."],
[2, 8, 1587, "Mary, Queen of Scots, is executed at Fotheringhay."],
[2, 9, 249, "St Apollonia is martyred at Alexandria (traditional date)."],
[2, 10, 543, "St Scholastica, sister of St Benedict, dies (traditional date)."],
[2, 11, 1858, "Our Lady first appears to St Bernadette at Lourdes. In 1929 the Lateran Treaty is also signed on this date."],
[2, 14, 869, "St Cyril, apostle of the Slavs, dies in Rome."],
[2, 15, 1145, "Eugene III, a Cistercian and disciple of St Bernard, is elected pope."],
[2, 17, 1600, "Giordano Bruno, a Dominican friar condemned for heresy, is burned in the Campo de' Fiori in Rome."],
[2, 18, 1455, "Fra Angelico, Dominican friar and painter, dies in Rome."],
[2, 19, 1933, "Blessed John Sullivan, Jesuit of Clongowes, dies in Dublin."],
[2, 20, 1878, "Gioacchino Pecci is elected pope as Leo XIII."],
[2, 21, 1595, "St Robert Southwell, Jesuit priest and poet, is executed at Tyburn."],
[2, 22, 1072, "St Peter Damian, reformer and Doctor of the Church, dies at Faenza."],
[2, 23, 155, "St Polycarp, bishop of Smyrna and disciple of St John, is martyred (traditional date; some scholars say 156)."],
[2, 24, 1582, "Gregory XIII reforms the calendar in the bull Inter gravissimas."],
[2, 25, 1570, "Pius V issues Regnans in Excelsis, excommunicating Elizabeth I."],
[2, 27, 1862, "St Gabriel of Our Lady of Sorrows, Passionist, dies."],
[2, 28, 2013, "The resignation of Pope Benedict XVI takes effect."],
[3, 1, 589, "St David of Wales dies (traditional date)."],
[3, 2, 1939, "Eugenio Pacelli is elected pope as Pius XII. St Nicholas Owen, builder of priest-holes, also dies under torture in the Tower of London on this date in 1606."],
[3, 3, 1955, "St Katharine Drexel, foundress of the Sisters of the Blessed Sacrament, dies."],
[3, 4, 1484, "St Casimir, prince of Poland, dies."],
[3, 5, 1616, "The Congregation of the Index suspends Copernicus's De revolutionibus 'until corrected'."],
[3, 6, 1447, "Nicholas V, founder of the Vatican Library, is elected pope."],
[3, 7, 1274, "St Thomas Aquinas dies at Fossanova on his way to the Council of Lyons."],
[3, 8, 1550, "St John of God, founder of the Brothers Hospitallers, dies in Granada."],
[3, 9, 1440, "St Frances of Rome, foundress of the Oblates of Tor de' Specchi, dies."],
[3, 10, 1615, "St John Ogilvie, Jesuit, is hanged at Glasgow."],
[3, 11, 1653, "Blessed John Kearney, Franciscan, is hanged at Clonmel."],
[3, 12, 604, "Pope St Gregory the Great dies."],
[3, 13, 2013, "Jorge Bergoglio is elected pope and takes the name Francis."],
[3, 14, 1800, "Pius VII is elected pope at Venice. Pius XI's encyclical against Nazism, Mit brennender Sorge, also bears this date in 1937."],
[3, 15, 1660, "St Louise de Marillac, co-foundress of the Daughters of Charity, dies in Paris."],
[3, 16, 1649, "St Jean de Brébeuf is martyred in Huronia."],
[3, 17, 461, "St Patrick dies, according to one traditional dating (others say 493)."],
[3, 18, 386, "St Cyril of Jerusalem, bishop and Doctor of the Church, dies."],
[3, 19, 1937, "Pius XI issues Divini Redemptoris against atheistic communism. Pope Francis's exhortation Amoris laetitia also bears this date in 2016."],
[3, 20, 687, "St Cuthbert dies on Inner Farne."],
[3, 21, 547, "St Benedict dies at Monte Cassino (traditional date)."],
[3, 22, 1312, "Clement V suppresses the Knights Templar at the Council of Vienne."],
[3, 23, 1606, "St Turibius of Mogrovejo, archbishop of Lima, dies."],
[3, 24, 1980, "Archbishop Óscar Romero is shot while celebrating Mass in San Salvador."],
[3, 25, 1586, "St Margaret Clitherow is pressed to death at York for harbouring priests."],
[3, 26, 1967, "Paul VI issues the encyclical Populorum progressio."],
[3, 28, 1515, "St Teresa of Ávila is born."],
[3, 29, 1882, "The Knights of Columbus, founded by Blessed Michael McGivney, are incorporated in Connecticut."],
[3, 31, 1146, "St Bernard of Clairvaux preaches the Second Crusade at Vézelay."],
[4, 1, 1132, "St Hugh, bishop of Grenoble and friend of St Bruno, dies."],
[4, 2, 2005, "Pope St John Paul II dies."],
[4, 3, 1253, "St Richard, bishop of Chichester, dies."],
[4, 4, 397, "St Ambrose, bishop of Milan, dies."],
[4, 5, 1419, "St Vincent Ferrer, Dominican preacher, dies at Vannes."],
[4, 6, 885, "St Methodius, apostle of the Slavs with his brother Cyril, dies."],
[4, 7, 1719, "St John Baptist de la Salle, founder of the Christian Brothers, dies."],
[4, 8, 1546, "The Council of Trent issues its decree on Scripture and Tradition."],
[4, 9, 1555, "Marcellus II is elected pope; Palestrina's Missa Papae Marcelli bears his name."],
[4, 10, 1838, "Fr Theobald Mathew founds his Total Abstinence Society in Cork."],
[4, 11, 1963, "John XXIII issues the encyclical Pacem in Terris."],
[4, 12, 1204, "Crusaders of the Fourth Crusade sack Constantinople, deepening the breach between the Churches of East and West."],
[4, 13, 1829, "The Catholic Emancipation Act receives royal assent."],
[4, 15, 1889, "St Damien of Molokai dies among the lepers of Hawaii."],
[4, 16, 1879, "St Bernadette Soubirous dies at Nevers."],
[4, 17, 1680, "St Kateri Tekakwitha dies at Kahnawake."],
[4, 18, 1506, "Julius II lays the foundation stone of the new St Peter's."],
[4, 19, 2005, "Cardinal Joseph Ratzinger is elected pope as Benedict XVI."],
[4, 20, 1314, "Pope Clement V dies."],
[4, 21, 1109, "St Anselm, archbishop of Canterbury, dies. Pope Francis dies on this date in 2025."],
[4, 22, 1418, "The Council of Constance, which ended the Great Western Schism, closes."],
[4, 23, 997, "St Adalbert, bishop of Prague, is martyred in Prussia."],
[4, 24, 1622, "St Fidelis of Sigmaringen is killed while preaching in Switzerland. On this date in 1646 the Union of Uzhhorod brings Ruthenian clergy into communion with Rome."],
[4, 25, 387, "St Augustine is baptized by St Ambrose at Milan, at the Easter Vigil of 24–25 April."],
[4, 26, 1784, "Venerable Nano Nagle, foundress of the Presentation Sisters, dies in Cork."],
[4, 27, 2014, "Popes John XXIII and John Paul II are canonized together in St Peter's Square."],
[4, 28, 1841, "St Peter Chanel is martyred on the island of Futuna."],
[4, 29, 1380, "St Catherine of Siena dies in Rome."],
[4, 30, 2000, "John Paul II canonizes St Faustina Kowalska. St Marie of the Incarnation, Ursuline of Quebec, also dies on this date in 1672."],
[5, 1, 1572, "Pope St Pius V dies."],
[5, 2, 373, "St Athanasius, bishop of Alexandria, dies."],
[5, 3, 1512, "The Fifth Lateran Council opens."],
[5, 4, 1535, "The Carthusian martyrs of the London Charterhouse are executed at Tyburn."],
[5, 5, 553, "The Second Council of Constantinople opens."],
[5, 6, 1527, "Imperial troops sack Rome; the Swiss Guard dies defending Clement VII."],
[5, 7, 1274, "The Second Council of Lyons opens."],
[5, 8, 1429, "Joan of Arc lifts the siege of Orléans. In 2025 Robert Prevost is elected pope on this date and takes the name Leo XIV."],
[5, 9, 348, "St Pachomius, father of communal monasticism, dies (traditional date)."],
[5, 10, 1569, "St John of Ávila, 'apostle of Andalusia', dies."],
[5, 11, 1610, "Matteo Ricci, Jesuit missionary to China, dies in Beijing."],
[5, 12, 1944, "Venerable Edel Quinn, Legion of Mary envoy to Africa, dies in Nairobi."],
[5, 13, 1917, "Our Lady first appears to the children at Fátima. In 1981 John Paul II is shot in St Peter's Square on the same date."],
[5, 14, 1856, "St Théodore Guérin, foundress of the Sisters of Providence of Saint Mary-of-the-Woods, dies."],
[5, 15, 1891, "Leo XIII issues Rerum Novarum, the first great modern social encyclical."],
[5, 16, 577, "St Brendan the Navigator dies, traditionally in this year."],
[5, 18, 1920, "Karol Wojtyła, the future Pope John Paul II, is born at Wadowice."],
[5, 19, 1296, "Pope St Celestine V dies, two years after resigning the papacy."],
[5, 20, 325, "The Council of Nicaea opens (traditional date). St Bernardine of Siena also dies on this date in 1444."],
[5, 21, 2000, "John Paul II canonizes St Cristóbal Magallanes and his companions, martyrs of the Mexican persecution."],
[5, 22, 337, "Constantine the Great dies after being baptized."],
[5, 23, 1498, "Girolamo Savonarola, Dominican preacher, is executed in Florence."],
[5, 24, 1814, "Pius VII returns to Rome after his captivity under Napoleon; the feast of Mary Help of Christians is later fixed on this day. Pope Francis's encyclical Laudato si' also bears this date in 2015."],
[5, 25, 735, "The Venerable Bede dies at Jarrow (usually dated 25 or 26 May)."],
[5, 26, 1595, "St Philip Neri dies in Rome."],
[5, 27, 604, "St Augustine of Canterbury dies (about this date)."],
[5, 29, 1453, "Constantinople falls to the Ottoman Turks."],
[5, 30, 1431, "Joan of Arc is burned at the stake in Rouen."],
[5, 31, 1653, "Innocent X condemns five propositions of Jansenism in Cum occasione. Pius XI is also born on this date in 1857."],
[6, 1, 165, "St Justin Martyr is put to death in Rome (about this year)."],
[6, 2, 1537, "Paul III's bull Sublimis Deus declares that the peoples of the Americas may not be deprived of liberty or property. John Paul II also begins his first pilgrimage to Poland on this date in 1979."],
[6, 3, 1886, "The Uganda Martyrs are burned at Namugongo. Pope St John XXIII also dies on this date in 1963."],
[6, 5, 754, "St Boniface, apostle of Germany, is martyred in Frisia."],
[6, 6, 1134, "St Norbert, founder of the Premonstratensians, dies at Magdeburg."],
[6, 7, 1925, "Venerable Matt Talbot dies on a Dublin street on his way to Mass."],
[6, 8, 1889, "Gerard Manley Hopkins, Jesuit poet, dies in Dublin. Pius IX also canonizes the martyrs of Japan on this date in 1862."],
[6, 9, 597, "St Columba dies at Iona. St Ephrem the Syrian also dies on this date, traditionally in 373."],
[6, 11, 1915, "Blessed Ignatius Maloyan, Armenian Catholic archbishop of Mardin, is martyred."],
[6, 13, 1231, "St Anthony of Padua dies near Padua."],
[6, 14, 1936, "G. K. Chesterton dies at Beaconsfield."],
[6, 15, 1520, "Leo X issues the bull Exsurge Domine against Luther's teachings."],
[6, 16, 1846, "Giovanni Mastai-Ferretti is elected pope as Pius IX. John Paul II also canonizes St Pio of Pietrelcina on this date in 2002."],
[6, 19, 1027, "St Romuald, founder of the Camaldolese, dies."],
[6, 20, 1584, "Dermot O'Hurley, archbishop of Cashel, is hanged at Hoggen Green in Dublin."],
[6, 21, 1591, "St Aloysius Gonzaga dies in Rome. Giovanni Battista Montini is elected pope as Paul VI on this date in 1963."],
[6, 22, 1535, "St John Fisher, bishop of Rochester, is beheaded."],
[6, 23, 1608, "St Thomas Garnet, Jesuit, is executed at Tyburn."],
[6, 26, 1932, "The Statio Mass of the Eucharistic Congress is celebrated in Phoenix Park, Dublin. St Josemaría Escrivá also dies in Rome on this date in 1975."],
[6, 27, 444, "St Cyril of Alexandria, defender of the title Theotokos, dies."],
[6, 28, 1654, "St John Southworth is executed at Tyburn."],
[6, 29, 67, "Tradition says SS Peter and Paul are martyred in Rome in the reign of Nero."],
[6, 30, 1853, "Venerable Pierre Toussaint, born into slavery in Haiti, dies in New York."],
[7, 1, 1681, "St Oliver Plunkett, archbishop of Armagh, is hanged, drawn and quartered at Tyburn."],
[7, 2, 1988, "John Paul II issues the motu proprio Ecclesia Dei."],
[7, 3, 1907, "The Holy Office issues the decree Lamentabili against Modernism."],
[7, 4, 1925, "St Pier Giorgio Frassati dies in Turin. William Byrd, Catholic composer, also dies on this date in 1623."],
[7, 5, 1539, "St Anthony Zaccaria, founder of the Barnabites, dies."],
[7, 6, 1535, "St Thomas More is beheaded on Tower Hill."],
[7, 7, 2007, "Benedict XVI issues the motu proprio Summorum Pontificum."],
[7, 8, 689, "St Kilian, the Irish apostle of Franconia, is martyred at Würzburg (traditional date)."],
[7, 9, 1572, "The Martyrs of Gorkum are hanged at Brielle."],
[7, 12, 1598, "St John Jones, Franciscan, is executed at Southwark. Henry II also does penance at Becket's tomb on this date in 1174."],
[7, 13, 1024, "Emperor St Henry II dies."],
[7, 14, 1614, "St Camillus de Lellis, founder of the Ministers of the Sick, dies. Pius V's bull Quo primum, promulgating the Roman Missal, also bears this date in 1570."],
[7, 15, 1274, "St Bonaventure dies during the Council of Lyons."],
[7, 16, 1054, "Cardinal Humbert lays the bull of excommunication on the altar of Hagia Sophia, the traditional date of the East–West Schism."],
[7, 17, 1794, "The sixteen Carmelite martyrs of Compiègne are guillotined in Paris."],
[7, 18, 1870, "The First Vatican Council defines papal infallibility in Pastor aeternus."],
[7, 19, 1679, "St John Plessington is executed at Chester."],
[7, 20, 1903, "Pope Leo XIII dies."],
[7, 21, 1773, "Clement XIV suppresses the Society of Jesus in the brief Dominus ac Redemptor."],
[7, 22, 1858, "Venerable Mary Aikenhead, foundress of the Irish Sisters of Charity, dies in Dublin. Sts John Lloyd and Philip Evans are also executed at Cardiff on this date in 1679."],
[7, 23, 1373, "St Bridget of Sweden dies in Rome."],
[7, 24, 1594, "St John Boste is executed at Durham."],
[7, 25, 1968, "Paul VI issues the encyclical Humanae Vitae."],
[7, 26, 1942, "St Titus Brandsma, Carmelite, dies at Dachau."],
[7, 28, 1946, "St Alphonsa, the first canonized saint of the Syro-Malabar Church, dies."],
[7, 29, 1030, "St Olaf, king of Norway, falls at the Battle of Stiklestad."],
[7, 30, 450, "St Peter Chrysologus, bishop of Ravenna, dies (about this year)."],
[7, 31, 1556, "St Ignatius of Loyola dies in Rome."],
[8, 1, 1787, "St Alphonsus Liguori, founder of the Redemptorists, dies."],
[8, 3, 1941, "Blessed Clemens von Galen preaches against the Nazi killing of the sick and disabled."],
[8, 4, 1859, "St John Vianney, the Curé of Ars, dies."],
[8, 5, 358, "The legendary August snowfall on the Esquiline, remembered as the origin of St Mary Major (traditional date)."],
[8, 6, 1978, "Pope Paul VI dies at Castel Gandolfo."],
[8, 7, 1814, "Pius VII restores the Society of Jesus."],
[8, 8, 1570, "Blessed John Felton is executed for posting Regnans in excelsis. St Mary MacKillop also dies in Sydney on this date in 1909."],
[8, 9, 1942, "St Teresa Benedicta of the Cross (Edith Stein) is killed at Auschwitz."],
[8, 10, 258, "St Laurence, deacon of Rome, is martyred."],
[8, 11, 1253, "St Clare of Assisi dies."],
[8, 12, 1950, "Pius XII issues the encyclical Humani generis."],
[8, 13, 662, "St Maximus the Confessor dies in exile in Georgia."],
[8, 14, 1941, "St Maximilian Kolbe gives his life at Auschwitz."],
[8, 15, 1534, "Ignatius of Loyola and his companions take vows at Montmartre."],
[8, 17, 1740, "Prospero Lambertini is elected pope as Benedict XIV."],
[8, 19, 1680, "St John Eudes dies at Caen."],
[8, 20, 1153, "St Bernard of Clairvaux dies. Pius X also dies on this date in 1914."],
[8, 21, 1879, "Our Lady, St Joseph and St John are seen at the gable of the church at Knock, Co. Mayo."],
[8, 22, 1679, "St John Wall is executed at Worcester and St John Kemble at Hereford."],
[8, 23, 1617, "St Rose of Lima dies."],
[8, 24, 410, "Alaric's Goths sack Rome."],
[8, 25, 1270, "St Louis IX, king of France, dies near Tunis."],
[8, 26, 1978, "Albino Luciani is elected pope as John Paul I."],
[8, 27, 387, "St Monica dies at Ostia (about this year)."],
[8, 28, 430, "St Augustine, bishop of Hippo, dies during the Vandal siege."],
[8, 29, 1799, "Pius VI dies a prisoner of the French at Valence. Blessed Edmund Rice, founder of the Christian Brothers, also dies in Waterford on this date in 1844."],
[8, 30, 1588, "St Margaret Ward is executed at Tyburn for helping a priest escape."],
[8, 31, 651, "St Aidan, apostle of Northumbria, dies."],
[9, 1, 1159, "Adrian IV, the only English pope, dies at Anagni."],
[9, 2, 1792, "The September Massacres begin in Paris; many priests later beatified as martyrs are killed at the Carmes."],
[9, 3, 590, "Gregory the Great is consecrated Bishop of Rome."],
[9, 4, 2016, "Pope Francis canonizes St Teresa of Calcutta."],
[9, 5, 1997, "St Teresa of Calcutta dies."],
[9, 7, 1921, "Frank Duff founds the Legion of Mary in Dublin. Sts Carlo Acutis and Pier Giorgio Frassati are also canonized on this date in 2025."],
[9, 8, 1654, "St Peter Claver dies at Cartagena. The first parish Mass at St Augustine, Florida, is also celebrated on this date in 1565."],
[9, 9, 549, "St Ciarán of Clonmacnoise dies, traditionally in this year."],
[9, 10, 1641, "St Ambrose Barlow is executed at Lancaster."],
[9, 11, 910, "William of Aquitaine founds the abbey of Cluny (traditional date)."],
[9, 12, 1683, "The Battle of Vienna ends the Ottoman siege."],
[9, 13, 1896, "Leo XIII issues Apostolicae curae on Anglican orders."],
[9, 14, 407, "St John Chrysostom dies in exile. The Church of the Holy Sepulchre was also dedicated about 335."],
[9, 15, 1510, "St Catherine of Genoa dies."],
[9, 16, 655, "Pope St Martin I dies in exile in the Crimea."],
[9, 17, 1179, "St Hildegard of Bingen dies."],
[9, 18, 1663, "St Joseph of Cupertino dies at Osimo."],
[9, 19, 1846, "Our Lady appears to two children at La Salette."],
[9, 20, 1870, "Italian troops enter Rome at the Porta Pia, ending the Papal States."],
[9, 22, 1839, "St Paul Chong Hasang is martyred in Seoul."],
[9, 23, 1968, "St Pio of Pietrelcina dies at San Giovanni Rotondo."],
[9, 24, 787, "The Second Council of Nicaea opens."],
[9, 26, 1897, "Giovanni Battista Montini, the future Paul VI, is born."],
[9, 27, 1660, "St Vincent de Paul dies in Paris."],
[9, 28, 1978, "Pope John Paul I dies after thirty-three days as pope."],
[9, 29, 1850, "Pius IX restores the Catholic hierarchy of England and Wales. John Paul II also arrives in Ireland on this date in 1979."],
[9, 30, 420, "St Jerome dies at Bethlehem. St Thérèse of Lisieux also dies on this date in 1897."],
[10, 1, 2000, "John Paul II canonizes 120 martyrs of China."],
[10, 2, 1928, "St Josemaría Escrivá founds Opus Dei."],
[10, 3, 1226, "St Francis of Assisi dies at the Portiuncula."],
[10, 4, 1582, "St Teresa of Ávila dies at Alba de Tormes, on the night the Gregorian calendar begins."],
[10, 5, 1938, "St Faustina Kowalska dies in Kraków."],
[10, 6, 1101, "St Bruno, founder of the Carthusians, dies in Calabria."],
[10, 7, 1571, "The Christian fleet wins the Battle of Lepanto."],
[10, 8, 451, "The Council of Chalcedon opens."],
[10, 9, 1958, "Pope Pius XII dies at Castel Gandolfo."],
[10, 10, 1982, "John Paul II canonizes St Maximilian Kolbe."],
[10, 11, 1962, "The Second Vatican Council opens."],
[10, 12, 1975, "Paul VI canonizes St Oliver Plunkett."],
[10, 13, 1307, "Philip IV of France has the Knights Templar arrested."],
[10, 14, 2018, "Pope Francis canonizes Paul VI and Óscar Romero."],
[10, 15, 1582, "St Teresa of Ávila dies; in many countries this date follows 4 October when the Gregorian calendar begins."],
[10, 16, 1978, "Karol Wojtyła is elected pope as John Paul II."],
[10, 17, 107, "St Ignatius of Antioch is martyred in Rome (traditional date, about this year)."],
[10, 18, 1646, "St Isaac Jogues is killed at Ossernenon."],
[10, 19, 1595, "St Philip Howard dies in the Tower of London. Blessed Jerzy Popiełuszko is also murdered on this date in 1984, and Thérèse of Lisieux is declared a Doctor of the Church on this date in 1997."],
[10, 21, 2012, "Benedict XVI canonizes St Kateri Tekakwitha."],
[10, 22, 1978, "John Paul II's pontificate is inaugurated: 'Be not afraid!'"],
[10, 23, 1456, "St John of Capistrano dies, weeks after the relief of Belgrade."],
[10, 24, 2024, "Pope Francis issues Dilexit nos on the Sacred Heart."],
[10, 25, 1970, "Paul VI canonizes the Forty Martyrs of England and Wales."],
[10, 27, 1986, "John Paul II hosts the World Day of Prayer for Peace at Assisi."],
[10, 28, 312, "Constantine wins the Battle of the Milvian Bridge."],
[10, 30, 1651, "Blessed Terence Albert O'Brien, bishop of Emly, is hanged at Limerick."],
[10, 31, 1999, "The Catholic Church and the Lutheran World Federation sign the Joint Declaration on Justification. John Paul II also addresses the Galileo case on this date in 1992."],
[11, 1, 1950, "Pius XII defines the dogma of the Assumption in Munificentissimus Deus."],
[11, 2, 1148, "St Malachy of Armagh dies at Clairvaux in the arms of St Bernard."],
[11, 3, 1639, "St Martin de Porres dies in Lima."],
[11, 4, 1584, "St Charles Borromeo, archbishop of Milan, dies."],
[11, 5, 1943, "Blessed Bernhard Lichtenberg, provost of Berlin, dies on his way to Dachau."],
[11, 6, 1789, "Pius VI names John Carroll the first bishop of Baltimore."],
[11, 7, 739, "St Willibrord, apostle of the Frisians, dies at Echternach."],
[11, 8, 1308, "Blessed John Duns Scotus dies at Cologne."],
[11, 9, 324, "The Lateran Basilica, mother church of Rome, is dedicated (traditional date)."],
[11, 10, 461, "Pope St Leo the Great dies."],
[11, 11, 397, "St Martin of Tours is buried at Tours; November 11 becomes his feast day (he died November 8)."],
[11, 12, 1623, "St Josaphat Kuntsevych is martyred in Vitebsk."],
[11, 13, 354, "St Augustine is born at Thagaste."],
[11, 14, 1180, "St Laurence O'Toole, archbishop of Dublin, dies at Eu in Normandy."],
[11, 15, 1280, "St Albert the Great dies at Cologne."],
[11, 16, 1093, "St Margaret, queen of Scotland, dies in Edinburgh."],
[11, 17, 1231, "St Elizabeth of Hungary dies."],
[11, 18, 1626, "The new St Peter's Basilica is consecrated by Urban VIII."],
[11, 20, 1947, "Pius XII issues the encyclical Mediator Dei on the liturgy."],
[11, 21, 1964, "Vatican II promulgates Lumen gentium, and the decrees on ecumenism and on the Eastern Catholic Churches."],
[11, 22, 1439, "The Council of Florence proclaims union with the Armenians in Exultate Deo."],
[11, 23, 615, "St Columbanus dies at Bobbio."],
[11, 24, 2013, "Pope Francis issues Evangelii gaudium."],
[11, 25, 1881, "Angelo Roncalli, the future John XXIII, is born."],
[11, 26, 1751, "St Leonard of Port Maurice, preacher of the Stations of the Cross, dies."],
[11, 27, 1095, "Pope Urban II preaches at the Council of Clermont."],
[11, 28, 1981, "The Marian apparitions at Kibeho, Rwanda, begin."],
[11, 29, 1577, "St Cuthbert Mayne, the first seminary priest martyred in England, is executed at Launceston."],
[11, 30, 1215, "The Fourth Lateran Council holds its final session. Benedict XVI's encyclical Spe salvi also bears this date in 2007."],
[12, 1, 1581, "St Edmund Campion is executed at Tyburn."],
[12, 2, 1381, "Blessed John of Ruusbroec, Flemish mystic and prior of Groenendaal, dies."],
[12, 3, 1552, "St Francis Xavier dies on Shangchuan Island, off China."],
[12, 4, 1563, "The Council of Trent closes. St John Damascene also dies on this date, traditionally in 749."],
[12, 5, 1612, "St John Almond is executed at Tyburn."],
[12, 6, 343, "St Nicholas of Myra dies (traditional date)."],
[12, 7, 374, "Ambrose is chosen and consecrated bishop of Milan."],
[12, 8, 1854, "Pius IX defines the Immaculate Conception in Ineffabilis Deus. The Second Vatican Council closes on this date in 1965."],
[12, 9, 1531, "Our Lady appears to St Juan Diego on the hill of Tepeyac."],
[12, 10, 1591, "Sts Edmund Gennings and Swithun Wells are executed in London. Thomas Merton also dies on this date in 1968."],
[12, 11, 1925, "Pius XI establishes the feast of Christ the King in Quas primas."],
[12, 12, 549, "St Finnian of Clonard dies, traditionally in this year."],
[12, 13, 1545, "The Council of Trent opens."],
[12, 14, 1591, "St John of the Cross dies at Úbeda."],
[12, 17, 1936, "Jorge Mario Bergoglio, the future Pope Francis, is born in Buenos Aires."],
[12, 20, 1905, "Pius X encourages frequent Communion in Sacra Tridentina Synodus."],
[12, 21, 1597, "St Peter Canisius dies at Fribourg."],
[12, 22, 1917, "St Frances Xavier Cabrini dies in Chicago. Honorius III also approves the Order of Preachers on this date in 1216."],
[12, 23, 1595, "In Rome, Clement VIII receives the bishops of Kyiv into union: the Union of Brest."],
[12, 24, 1898, "St Charbel Makhlouf, Maronite monk and hermit, dies at Annaya."],
[12, 25, 800, "Pope Leo III crowns Charlemagne emperor in St Peter's."],
[12, 26, 1948, "Cardinal Mindszenty is arrested in Budapest."],
[12, 28, 1622, "St Francis de Sales dies at Lyons."],
[12, 29, 1170, "St Thomas Becket is murdered in Canterbury Cathedral."],
[12, 31, 335, "Pope St Sylvester I dies. Pope Benedict XVI dies on this date in 2022."],
    [1, 29, 1119, 'Pope Gelasius II dies in exile at the abbey of Cluny, driven from Rome during the struggle with Emperor Henry V.'],
    [2, 12, 2016, 'Pope Francis and Patriarch Kirill of Moscow meet in Havana: the first meeting of a pope and a Russian Orthodox patriarch.'],
    [2, 13, 1130, 'Pope Honorius II dies; the double election that follows begins the schism of the antipope Anacletus II against Innocent II.'],
    [2, 16, 1699, 'The First Leopoldine Diploma gives the Greek Catholic clergy of Transylvania the same privileges as the Latin clergy.'],
    [2, 26, 420, 'St Porphyry, Bishop of Gaza, dies.'],
    [2, 29, 468, 'Pope St Hilarius dies.'],
    [3, 27, 1378, 'Pope Gregory XI dies in Rome, the papacy having just returned from Avignon; the disputed election that follows begins the Great Western Schism.'],
    [3, 30, 1984, 'The Jesuit theologian Karl Rahner dies at Innsbruck.'],
    [4, 14, 1433, 'St Lydwina of Schiedam dies.'],
    [5, 17, 1925, 'Pope Pius XI canonises St Thérèse of Lisieux.'],
    [5, 28, 576, 'St Germanus (Germain), Bishop of Paris, dies.'],
    [6, 4, 1608, 'St Francis Caracciolo, founder of the Minor Clerks Regular, dies.'],
    [6, 10, 2001, 'Pope John Paul II canonises St Rafqa (Rebecca), a Maronite nun and the first woman saint of Lebanon.'],
    [6, 12, 816, 'Pope St Leo III, who crowned Charlemagne emperor, dies.'],
    [6, 17, 653, 'Pope St Martin I is arrested in Rome by imperial troops for opposing Monothelitism and taken to Constantinople.'],
    [6, 18, 1155, 'Pope Adrian IV, the only English pope, crowns Frederick Barbarossa Holy Roman Emperor.'],
    [6, 24, 1386, 'St John of Capistrano is born at Capestrano in the Abruzzi.'],
    [6, 25, 1394, 'Bl. Dorothea of Montau, anchoress at Marienwerder, dies.'],
    [7, 10, 983, 'Pope Benedict VII dies.'],
    [7, 11, 1276, 'Pope Adrian V is elected; he dies five weeks later, before being ordained priest.'],
    [7, 27, 1061, 'Pope Nicholas II dies; his decree of 1059 had placed the election of popes in the hands of the cardinals.'],
    [8, 2, 257, 'Pope St Stephen I dies.'],
    [8, 16, 1815, "St John Bosco is born near Castelnuovo d'Asti in Piedmont."],
    [8, 18, 1503, 'Pope Alexander VI (Rodrigo Borgia) dies.'],
    [9, 6, 972, 'Pope John XIII dies.'],
    [9, 21, 687, 'Pope Conon dies.'],
    [9, 25, 1534, "Pope Clement VII dies, in the year after Henry VIII's break with Rome."],
    [10, 20, 1187, 'Pope Urban III dies at Ferrara, reportedly on hearing of the fall of Jerusalem.'],
    [10, 26, 664, 'St Cedd, Bishop of the East Saxons, dies of the plague at Lastingham, soon after the Synod of Whitby.'],
    [10, 29, 1832, 'St Narcisa de Jesús Martillo Morán, the Ecuadorian laywoman and mystic, is born at Nobol.'],
    [11, 19, 496, 'Pope St Gelasius I dies.'],
    [12, 15, 687, 'Sergius I is elected pope as a compromise between two rival claimants.'],
    [12, 16, 882, 'Pope John VIII dies, said to be the first pope murdered.'],
    [12, 18, 1442, 'Pierre Cauchon, the bishop who presided at the trial of St Joan of Arc, dies.'],
    [12, 19, 1370, 'Bl. Urban V, the Avignon pope who briefly brought the papacy back to Rome, dies.'],
    [12, 27, 537, "Justinian's new church of Hagia Sophia in Constantinople is consecrated."],
    [12, 30, 1591, 'Pope Innocent IX dies after two months as pope.']
  ];
  // Curated Eastern Christian events; dates refer to the historical event, not necessarily a liturgical feast.
  const EAST_HIST = [
    [1,1,379,"St Basil the Great, archbishop of Caesarea and father of Eastern monasticism, dies (traditional date)."],
    [1,11,529,"St Theodosius the Cenobiarch, a founder of Palestinian communal monasticism, dies (traditional date)."],
    [1,17,356,"St Antony the Great, pioneer of Egyptian monasticism, dies (traditional date)."],
    [1,25,379,"St Gregory the Theologian begins his ministry in Constantinople around this period (approximate date)."],
    [2,14,869,"St Cyril, missionary to the Slavs and co-creator of their literary tradition, dies in Rome."],
    [2,23,155,"St Polycarp, bishop of Smyrna, is martyred (traditional date)."],
    [3,18,386,"St Cyril of Jerusalem, known for his catechetical lectures, dies (traditional date)."],
    [4,6,885,"St Methodius, archbishop and missionary to the Slavs, dies."],
    [4,12,1204,"The Fourth Crusade sacks Constantinople, a devastating event in Eastern Christian history."],
    [4,24,1646,"The Union of Uzhhorod brings a group of Ruthenian clergy into communion with Rome."],
    [5,2,373,"St Athanasius, patriarch of Alexandria and defender of Nicaea, dies."],
    [5,5,553,"The Second Council of Constantinople opens."],
    [5,9,348,"St Pachomius, a pioneer of communal monasticism in Egypt, dies (traditional date)."],
    [5,20,325,"The First Council of Nicaea opens (traditional date)."],
    [6,9,373,"St Ephrem the Syrian, hymnographer and theologian, dies (traditional date)."],
    [6,27,2001,"Pope John Paul II beatifies Ukrainian Greek Catholic martyrs during his visit to Lviv."],
    [7,15,1015,"St Vladimir of Kyiv, associated with the Christianization of Rus', dies."],
    [8,6,843,"The Transfiguration becomes a major feast in the Byzantine tradition (historical development; date is the feast)."],
    [9,14,407,"St John Chrysostom dies in exile at Comana (traditional date)."],
    [10,11,787,"The Second Council of Nicaea concludes, affirming the veneration of icons."],
    [10,31,1947,"Blessed Theodore Romzha, Ruthenian Greek Catholic bishop, dies after persecution."],
    [11,12,1623,"St Josaphat Kuntsevych, Eastern Catholic archbishop of Polotsk, is killed at Vitebsk."],
    [11,14,565,"Emperor Justinian I, patron of Hagia Sophia and Byzantine church building, dies."],
    [11,25,311,"St Peter of Alexandria is martyred (traditional date)."],
    [12,6,343,"St Nicholas, bishop of Myra, dies according to traditional accounts."],
    [12,27,537,"Justinian's church of Hagia Sophia is consecrated in Constantinople."]
  ];
  function histCard(iso, rite) {
    const m = +iso.slice(5, 7), d = +iso.slice(8, 10), y = +iso.slice(0, 4), key = (a, b) => a * 100 + b, today = key(m, d);
    let best = null, bestGap = 99;
    const source = rite === 'byz' ? EAST_HIST : rite === 'sarum' ? HIST.filter(e => e[2] < 1500) : HIST;
    for (const e of source) {
      // Keep Eastern history distinct from the Roman event on the same date.
      if (rite === 'byz' && HIST.some(w => w[0] === e[0] && w[1] === e[1] && w[2] === e[2])) continue;
      // distance in days, wrapping the year
      const t = Date.UTC(2001, e[0] - 1, e[1]), n = Date.UTC(2001, m - 1, d), gap = Math.round(Math.abs(t - n) / 864e5), g = Math.min(gap, 365 - gap);
      if (g < bestGap || (g === bestGap && key(e[0], e[1]) <= today)) { best = e; bestGap = g; }
    }
    if (!best || bestGap > (rite === 'byz' ? 12 : 3)) return '';
    const when = `${L.MN[best[0] - 1]} ${best[1]}`;
    const yr = best[2] < 300 ? `AD ${best[2]}` : String(best[2]);
    const heading = 'This day in Church history';
    return `<section class="card"><div class="lab">${todayAccent("history")}<span class="grow">${heading}</span></div><p class="muted" style="font-size:.82rem;font-weight:600;margin:12px 0 3px">${esc(when)} · ${esc(yr)}</p><p style="margin:0;font-family:var(--serif);font-size:1.08rem;line-height:1.5">${esc(best[3])}</p><p class="muted" style="font-size:.75rem;margin:8px 0 0">Some historical dates are traditional or approximate.</p></section>`;
  }
  // Small original Catholic-inspired line icons; decorative, with labels retained.
  function todayAccent(kind) {
    const shapes = {
      calendar: '<rect x="3" y="5" width="18" height="16" rx="2" stroke="#c9a227"/><path d="M7 3v4M17 3v4M3 10h18" stroke="#c9a227"/><path d="M12 12v6M9 15h6" stroke="#9d6b72"/>',
      bio: '<circle cx="12" cy="8" r="4" stroke="#c9a227"/><path d="M6 21v-3c0-3 2.5-5 6-5s6 2 6 5v3M9 4l3-2 3 2" stroke="#c9a227"/><path d="M8 21h8" stroke="#9d6b72"/>',
      saint: '<circle cx="12" cy="6.5" r="4.5" stroke="#c9a227"/><circle cx="12" cy="11" r="2.7"/><path d="M6 20c.5-3.5 2.5-5 6-5s5.5 1.5 6 5"/>',
      art: '<rect x="3" y="4" width="18" height="16" rx="1.5" stroke="#c9a227"/><rect x="5.5" y="6.5" width="13" height="11" stroke="#7393a5"/><circle cx="9" cy="10" r="1.5" fill="#c9a227" stroke="none"/><path d="m6 16 4-4 3 2 2-3 3 5" stroke="#7393a5"/>',
      history: '<path d="M3 21h18M5 21V11l7-5 7 5v10M9 21v-6h6v6M12 6V2M9.5 4h5" stroke="#c9a227"/><path d="M7 12h2m6 0h2" stroke="#c9a227"/>'
    };
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="display:block;flex:none;margin:0">'+shapes[kind]+'</svg>';
  }
  // Curated, sourced examples. A missing or mismatched feast never receives an invented bio.
  // A verified shared source is used for both Byzantine Catholic calendars,
  // but the calendar match is still checked for each date and church.
  const SHARED_BYZANTINE_SAINT_BIOS = {
    '11-16': {
      match: /Matthew/i,
      name: 'Holy Apostle and Evangelist Matthew',
      meta: 'First century · Apostle and Evangelist',
      bio: 'Called by Jesus from his work as a tax collector, Matthew became one of the Twelve Apostles. Christian tradition associates him with the Gospel that bears his name.',
      source: 'https://www.oca.org/saints/all-lives/2026/11/16'
    },
    '11-17': {
      match: /Gregory the Wonderworker|Gregory of Neo.?caesarea/i,
      name: 'Saint Gregory the Wonderworker',
      meta: 'c. 213–c. 270 · Bishop of Neocaesarea',
      bio: 'Gregory studied under Origen and became bishop of Neocaesarea in Asia Minor. Remembered as the Wonderworker, he defended the Christian faith and is honored in Eastern tradition for miracles attributed to his prayers.',
      source: 'https://www.oca.org/saints/lives/2026/11/17/103315-saint-gregory-wonderworker-of-neocaesarea'
    },
    '11-18': {
      match: /Plato|Platon/i,
      name: 'Holy Martyr Plato of Ancyra',
      meta: 'Early Christian martyr · Ancyra in Galatia',
      bio: 'Plato of Ancyra was a Christian martyr remembered for preaching Christ openly. According to tradition, he endured imprisonment and torture rather than offer sacrifice to pagan gods.',
      source: 'https://www.oca.org/saints/lives/2026/11/18/103321-martyr-platon-of-ancyra'
    },
    '11-19': {
      match: /Obadiah|Abadiah|Abdia/i,
      name: 'Holy Prophet Obadiah',
      meta: 'Old Testament · One of the Twelve Minor Prophets',
      bio: 'Obadiah is one of the Twelve Minor Prophets. The book bearing his name condemns pride and violence and proclaims God’s coming kingdom; later tradition connects him with a servant of King Ahab, though that identification is uncertain.',
      source: 'https://www.oca.org/saints/lives/1950/11/19/103326-prophet-obadiah-abdia'
    },
    '11-22': {
      match: /Philemon/i,
      name: 'Holy Apostle Philemon',
      meta: 'First century · Disciple of Saint Paul',
      bio: 'Philemon was a Christian of Colossae addressed personally in a letter by Saint Paul. Tradition remembers him and his wife Apphia for hosting a house church and caring for fellow Christians.',
      source: 'https://www.oca.org/saints/lives/2026/11/22/103359-apostles-of-the-seventy-philemon-and-archippus-martyr-apphia-wif'
    },
    '11-26': {
      match: /Alypius|Alipius/i,
      name: 'Saint Alypius the Stylite',
      meta: 'Seventh century · Monk and Stylite',
      bio: 'Alypius was a monk from Paphlagonia remembered for living and praying atop a pillar near Adrianopolis. According to his traditional Life, he founded a church honoring Saint Euphemia and guided communities gathered around him.',
      source: 'https://www.oca.org/saints/lives/2026/11/26/103397-venerable-alypius-the-stylite-of-adrianopolis'
    },
    '11-27': {
      match: /James (?:the |of )?(?:Persian|Persia)/i,
      name: 'Holy Great-Martyr James the Persian',
      meta: 'Early fifth century · Martyr',
      bio: 'James served at the Persian royal court. According to his traditional Life, he renounced his faith under pressure, repented, and later confessed Christ despite torture, becoming known as James the Persian.',
      source: 'https://www.oca.org/saints/lives/2026/11/27/103402-greatmartyr-james-the-persian'
    },
    '11-28': {
      match: /Stephen (?:the )?(?:New|Latter)/i,
      name: 'Saint Stephen the New',
      meta: 'Eighth century · Monk and Martyr',
      bio: 'Stephen the New was a monk near Constantinople who resisted the eighth-century persecution of sacred icons. He was imprisoned and killed after defending their veneration and is honored as a monastic martyr.',
      source: 'https://www.oca.org/saints/lives/2026/11/28/103412-monastic-martyr-and-confessor-stephen-the-new'
    },
    '11-29': {
      match: /Paramon/i,
      name: 'Holy Martyr Paramon',
      meta: 'Third century · Martyr of Bithynia',
      bio: 'According to Christian tradition, Paramon openly protested the imprisonment of hundreds of Christians in Bithynia during the persecution of Decius. He was martyred alongside those he defended.',
      source: 'https://www.oca.org/saints/lives/2026/11/29/103442-martyr-paramon-and-370-martyrs-in-bithynia'
    },
    '11-30': {
      match: /Andrew/i,
      name: 'Holy Apostle Andrew the First-Called',
      meta: 'First century · Apostle',
      bio: 'Andrew, a fisherman and brother of Saint Peter, was among the first to follow Jesus and brought Peter to meet him (John 1:35–42). Christian tradition remembers his missionary preaching and martyrdom.',
      source: 'https://www.oca.org/saints/lives/2026/11/30/103450-apostle-andrew-the-holy-and-all-praised-first-called'
    },
    '12-01': {
      match: /Nahum/i,
      name: 'Holy Prophet Nahum',
      meta: 'Seventh century BC · Old Testament prophet',
      bio: 'Nahum is one of the Twelve Minor Prophets. The biblical book bearing his name announces the downfall of Nineveh and condemns oppression and cruelty. Few reliable details about his personal life are known.',
      source: 'https://www.oca.org/saints/lives/2026/12/01/103452-prophet-nahum'
    },
    '12-02': {
      match: /Habakkuk|Abbacum|Avakkum/i,
      name: 'Holy Prophet Habakkuk',
      meta: 'Old Testament · One of the Twelve Minor Prophets',
      bio: 'Habakkuk wrestles with the problem of injustice and hears God’s call to live by faith. His book ends with a prayer of trust despite suffering and uncertainty.',
      source: 'https://www.oca.org/saints/lives/2026/12/02/103455-prophet-habakkuk'
    },
    '12-03': {
      match: /Zephaniah|Sophonias/i,
      name: 'Holy Prophet Zephaniah',
      meta: 'Seventh century BC · Old Testament prophet',
      bio: 'Zephaniah prophesied during the reign of King Josiah of Judah. His book warns against injustice and idolatry, calls the people to repentance, and promises that God will restore the faithful.',
      source: 'https://www.oca.org/saints/lives/2026/12/03/103465-prophet-zephaniah'
    },
    '12-04': {
      match: /Barbara/i,
      name: 'Holy Great-Martyr Barbara',
      meta: 'Early Christian martyr · Heliopolis, according to tradition',
      bio: 'Barbara is remembered as a young Christian who refused to renounce her faith and suffered martyrdom. Details of her life come mainly from later tradition, but her veneration is widespread in Eastern and Western Christianity.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/04'
    },
    '12-05': {
      match: /Sabbas|Sabas|Savva/i,
      name: 'Saint Sabbas the Sanctified',
      meta: '439–532 · Monk and Founder',
      bio: 'Born in Cappadocia, Sabbas became a monk and later founded the Great Lavra in the Judean desert. His community helped shape Palestinian monastic life and the liturgical traditions of the Eastern Churches.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/05'
    },
    '12-06': {
      match: /Nicholas/i,
      name: 'Saint Nicholas the Wonderworker',
      meta: 'Fourth century · Bishop of Myra',
      bio: 'Nicholas was bishop of Myra in Lycia. Remembered for generosity to people in poverty and for defending those treated unjustly, he became one of Christianity’s most beloved saints and a patron of travelers.',
      source: 'https://www.oca.org/saints/lives/2026/12/06/103484-saint-nicholas-the-wonderworker-archbishop-of-myra-in-lycia'
    },
    '12-07': {
      match: /Ambrose/i,
      name: 'Saint Ambrose of Milan',
      meta: 'c. 340–397 · Bishop and Church Father',
      bio: 'Ambrose was governor of Milan before becoming its bishop in 374. Renowned for preaching, defending Nicene Christianity, and caring for the poor, he also helped guide Saint Augustine toward baptism.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/07'
    },
    '12-08': {
      match: /Patapius|Patapios/i,
      name: 'Saint Patapius of Thebes',
      meta: 'Early Byzantine period · Monk and Ascetic',
      bio: 'Patapius was an Egyptian monk remembered for prayer, hospitality, and counsel to those seeking spiritual help. According to tradition, he later lived near Constantinople, where people sought his prayers for healing.',
      source: 'https://www.oca.org/saints/lives/2026/12/08/103494-venerable-patapius-of-thebes'
    },
    '12-09': {
      match: /\bAnn(?:a)?\b/i,
      name: 'Saint Anna, Mother of the Theotokos',
      meta: 'Mother of the Virgin Mary · Honored in Church tradition',
      bio: 'According to ancient Christian tradition, Anna and her husband Joachim prayed for a child for many years. She became the mother of the Virgin Mary; the Byzantine Churches honor the conception of Mary by Saint Anna on December 9.',
      source: 'https://www.oca.org/saints/lives/1952/12/09/103506-conception-of-the-most-holy-theotokos-by-saint-anna'
    },
    '12-10': {
      match: /Menas|Mena\b/i,
      name: 'Holy Martyr Menas of Alexandria',
      meta: 'Early fourth century · Martyr',
      bio: 'According to tradition, Menas was a Roman official who came to profess Christianity in Alexandria. He was martyred with Hermogenes and Eugraphus during persecution under Emperor Maximian.',
      source: 'https://www.oca.org/saints/lives/2026/12/10/103511-martyrs-menas-hermogenes-and-eugraphus-of-alexandria'
    },
    '12-11': {
      match: /Daniel the Stylite/i,
      name: 'Saint Daniel the Stylite',
      meta: 'c. 409–493 · Monk and Stylite',
      bio: 'Daniel became a monk in Mesopotamia and later lived atop a pillar near Constantinople. His ascetic life and spiritual counsel attracted visitors, including rulers seeking guidance.',
      source: 'https://www.oca.org/saints/lives/2026/12/11/103520-venerable-daniel-the-stylite-of-constantinople'
    },
    '12-12': {
      match: /Spiridon|Spyridon/i,
      name: 'Saint Spyridon the Wonderworker',
      meta: 'Fourth century · Bishop of Tremithus',
      bio: 'A former shepherd in Cyprus, Spyridon became Bishop of Tremithus. He was celebrated for humble pastoral service, charity to those in need, and miracles attributed to his prayers.',
      source: 'https://www.oca.org/saints/lives/2026/12/12/103526-saint-spyridon-the-wonderworker-bishop-of-tremithus'
    },
    '12-13': {
      match: /Eustrat/i,
      name: 'Holy Martyr Eustratius',
      meta: 'Early fourth century · Martyr at Sebaste',
      bio: 'Eustratius was a Christian official who openly professed his faith during Diocletian’s persecution. Tradition remembers his martyrdom alongside Auxentius, Eugene, Mardarius, and Orestes at Sebaste.',
      source: 'https://www.oca.org/saints/lives/2026/12/13/103531-martyrs-eustratius-auxentius-eugene-mardarius-and-orestes-at-seb'
    },
    '12-14': {
      match: /Thyrs|Thyrces/i,
      name: 'Holy Martyr Thyrsus',
      meta: 'Third century · Martyr in Bithynia',
      bio: 'According to Christian tradition, Thyrsus refused to offer pagan sacrifice during the persecution under Emperor Decius. He is honored with other martyrs, including Leucius and Callinicus.',
      source: 'https://www.oca.org/saints/lives/2026/12/14/103541-martyrs-thyrsos-leukios-and-kallinikos'
    },
    '12-16': {
      match: /Haggai|Aggaeus/i,
      name: 'Holy Prophet Haggai',
      meta: 'Sixth century BC · Old Testament prophet',
      bio: 'Haggai encouraged the people returning from exile to rebuild the Temple in Jerusalem. His prophecies call the community to renew its devotion to God and promise hope for the future.',
      source: 'https://www.oca.org/saints/lives/2026/12/16/103556-prophet-haggai'
    },
    '12-17': {
      match: /Prophet Daniel/i,
      name: 'Holy Prophet Daniel',
      meta: 'Old Testament · Prophet in Babylon',
      bio: 'Daniel remained faithful to God while living in exile at the Babylonian court. The biblical book bearing his name recounts his courage, wisdom, and visions of God’s reign.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/17'
    },
    '12-18': {
      match: /Sebastian/i,
      name: 'Holy Martyr Sebastian',
      meta: 'Late third century · Martyr at Rome',
      bio: 'Sebastian was a Christian soldier remembered for aiding fellow believers during Roman persecution. According to tradition, he survived an attempted execution by arrows but was later martyred for his faith.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/18'
    },
    '12-20': {
      match: /Ignatius/i,
      name: 'Holy Hieromartyr Ignatius of Antioch',
      meta: 'c. 35–c. 107 · Bishop and Apostolic Father',
      bio: 'Ignatius was Bishop of Antioch and an early Christian teacher. Traveling to Rome under arrest, he wrote letters urging unity and fidelity to Christ. He was martyred there and is honored as an Apostolic Father.',
      source: 'https://www.oca.org/saints/lives/2026/12/20/103594-hieromartyr-ignatius-the-god-bearer-bishop-of-antioch'
    },
    '12-21': {
      match: /Juliana/i,
      name: 'Holy Martyr Juliana of Nicomedia',
      meta: 'Early fourth century · Martyr',
      bio: 'Juliana is remembered as a Christian woman of Nicomedia who refused to abandon her faith under persecution. According to tradition, she suffered martyrdom after rejecting pressure to renounce Christ.',
      source: 'https://www.oca.org/saints/lives/2026/12/21/103601-virgin-martyr-juliana-of-nicomedia-and-500-men-and-130-women-wit'
    },
    '12-22': {
      match: /Anastasia/i,
      name: 'Holy Great-Martyr Anastasia',
      meta: 'Early fourth century · Martyr',
      bio: 'Anastasia was remembered for caring for imprisoned Christians and tending their wounds. Later tradition recounts her martyrdom during Diocletian’s persecution and honors her as the Deliverer from Poisons.',
      source: 'https://www.oca.org/saints/lives/2026/12/22/103609-great-martyr-anastasia-the-deliverer-from-poisons-her-teacher-ma'
    },
    '12-23': {
      match: /Ten Holy Martyrs of Crete/i,
      name: 'The Ten Holy Martyrs of Crete',
      meta: 'Third century · Martyrs',
      bio: 'Ten Christians from Crete are remembered for refusing pagan sacrifice during persecution under Emperor Decius. Their witness is commemorated together rather than assigning the feast to one individual martyr.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/23'
    },
    '12-24': {
      match: /Eugenia/i,
      name: 'Holy Venerable-Martyr Eugenia',
      meta: 'Early Christian era · Monastic Martyr',
      bio: 'Eugenia is remembered in Christian tradition as a woman from Rome who embraced the monastic life in Alexandria. Later accounts describe her courageous confession of Christ and martyrdom.',
      source: 'https://www.oca.org/saints/lives/2026/12/24/103631-nun-martyr-eugenia-of-rome'
    },
    '12-27': {
      match: /Joseph the Betrothed|Holy Joseph|Righteous Joseph/i,
      name: 'Saint Joseph the Betrothed',
      meta: 'First century · Guardian of Jesus and Husband of Mary',
      bio: 'Joseph, of the house of David, cared for Mary and the infant Jesus. The Gospel of Matthew recounts his obedience to the angel’s warnings and the family’s flight into Egypt. Byzantine Christians commemorate him with David and James after Christmas.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/27'
    },
    '12-28': {
      match: /Martyrs.*Nicomedia|Martyrs.*burned.*Nicomedia/i,
      name: 'Holy Martyrs of Nicomedia',
      meta: 'Early fourth century · Martyrs',
      bio: 'Christian tradition remembers believers who perished when a church was set on fire during persecution at Nicomedia. Historical and calendar sources differ on the number of martyrs, but honor their witness to Christ.',
      source: 'https://www.oca.org/saints/lives/2026/12/28/103664-20000-martyrs-of-nicomedia'
    },
    '12-29': {
      match: /Holy Children|Holy Innocents|Innocents/i,
      name: 'Holy Innocents of Bethlehem',
      meta: 'First century · Children martyred under Herod',
      bio: 'The Gospel of Matthew recounts King Herod ordering the killing of young boys in Bethlehem in his attempt to destroy the newborn Jesus. The Church remembers these children as the Holy Innocents.',
      source: 'https://www.oca.org/saints/all-lives/2026/12/29'
    },
  };

  // Both Catholic calendars honor these saints, but on different dates.
  // Catholic appointment data determines the date; links below supply biography only.
  const BYZANTINE_BIO_CATHERINE = {
    match: /Catherine|Katherine/i,
    name: 'Holy Great-Martyr Catherine of Alexandria',
    meta: 'Early fourth century · Martyr',
    bio: 'According to Christian tradition, Catherine was a learned young woman of Alexandria who refused to renounce Christ and suffered martyrdom. She is honored as a Great-Martyr, although many details of her traditional life cannot be independently verified.',
    source: 'https://www.newadvent.org/cathen/03445a.htm'
  };
  const BYZANTINE_BIO_CLEMENT = {
    match: /Clement/i,
    name: 'Saint Clement of Rome',
    meta: 'First century · Bishop of Rome and Apostolic Father',
    bio: 'Clement was an early bishop of Rome, remembered among the Apostolic Fathers. His letter to the Corinthians urged peace and unity in the Church; later tradition honors him as a martyr.',
    source: 'https://www.vatican.va/content/benedict-xvi/en/audiences/2007/documents/hf_ben-xvi_aud_20070307.html'
  };

  // The Catholic calendars differ by one day: Melkite December 30 and
  // Ukrainian December 31. Do not infer missing Edmonton December 30 data.
  const BYZANTINE_BIO_MELANIA = {
    match: /Melania|Melany/i,
    name: 'Saint Melania the Younger',
    meta: 'c. 383–439 · Roman Ascetic',
    bio: 'Melania and her husband Apinianus gave away much of their wealth to support people in poverty and religious communities. She later embraced monastic life in the Holy Land and is remembered for charity and prayer.',
    source: 'https://www.oca.org/saints/all-lives/2026/12/31'
  };
  // Sourced western biographies used only when the selected rite actually
  // observes the named saint, never solely because the civil date matches.
  const WESTERN_SHARED_SAINT_BIOS = {
      '11-11': { match: /Martin of Tours/i, name: "Saint Martin of Tours", meta: "c. 316–397 · Bishop", bio: "Martin left military service to embrace monastic life and became Bishop of Tours. He is remembered for sharing his cloak with a man in need and for his compassion toward the poor.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-martin-of-tours/" },
    '11-22': { match: /Cecilia/i, name: "Saint Cecilia", meta: "Early Christian era · Virgin and Martyr", bio: "Cecilia was a Christian martyr venerated in Rome from antiquity. She is the patron saint of musicians; the familiar details of her life come mainly from later traditions.", source: "https://www.newadvent.org/cathen/03471b.htm" },
    '11-30': { match: /Andrew/i, name: "Saint Andrew the Apostle", meta: "First century · Apostle", bio: "Andrew, a fisherman and brother of Simon Peter, was among the first disciples to follow Jesus. According to John’s Gospel, he introduced his brother to Christ.", source: "https://www.newadvent.org/cathen/01471a.htm" },
    '12-06': { match: /Nicholas/i, name: "Saint Nicholas of Myra", meta: "Fourth century · Bishop of Myra", bio: "Nicholas was bishop of Myra in Asia Minor. Stories of his generosity, especially toward people in poverty, helped establish his enduring place in Christian devotion.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-nicholas/" },
    '12-13': { match: /Luc(?:y|ia)/i, name: "Saint Lucy of Syracuse", meta: "d. c. 304 · Virgin and Martyr", bio: "Lucy was a Christian martyr from Syracuse in Sicily. Later traditions describe her determination to remain faithful under persecution; the Church also honors her as patroness of eyesight.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-lucy/" },
    '12-26': { match: /Stephen/i, name: "Saint Stephen, First Martyr", meta: "First century · Deacon and Martyr", bio: "Stephen, among the seven chosen to serve the early Church, boldly proclaimed Christ before the council in Jerusalem. Acts records his death by stoning and his prayer for his persecutors.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-stephen/" },
    '12-27': { match: /John.*(?:Apostle|Evangelist)|(?:Apostle|Evangelist).*John/i, name: "Saint John the Apostle", meta: "First century · Apostle and Evangelist", bio: "John, son of Zebedee and brother of James, followed Jesus and witnessed many central events of his ministry. Christian tradition associates him with the Fourth Gospel and the beloved disciple.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-john-the-evangelist/" },
    '12-28': { match: /Holy Innocents|Innocents/i, name: "The Holy Innocents", meta: "First century · Children of Bethlehem", bio: "Matthew’s Gospel recounts that Herod ordered the killing of young children in Bethlehem after the birth of Jesus. The Church honors these innocent children together as martyrs.", source: "https://www.franciscanmedia.org/saint-of-the-day/holy-innocents/" },
  };
  // Sarum calls the same saint Martinmas or the Octave of St. Martin.
  // Keep the sourced Roman biography but match the historical Sarum titles.
  const SARUM_BIO_MARTIN = {
    ...WESTERN_SHARED_SAINT_BIOS['11-11'],
    match: /Martinmas|(?:St\.?|Saint)\s+Martin\b|Martin of Tours/i
  };
  const TODAY_SAINT_BIOS = {
    roman: {
      ...WESTERN_SHARED_SAINT_BIOS,
      // U.S. Roman appointments: November 23 optional choices, November 24
      // obligatory memorial, November 25 optional. Do not select optional
      // memorials instead of the weekday's prayer without a user choice.
      '11-23': BYZANTINE_BIO_CLEMENT,
      '11-24': {
        match: /Andrew D[uũ]ng[-– ]Lac/i,
        name: 'Saint Andrew Dung-Lac and Companions',
        meta: 'd. 1839 · Vietnamese Priest and Martyr',
        bio: 'Andrew Dung-Lac was a Vietnamese priest among 117 martyrs canonized together in 1988. The group included priests, bishops, religious, and laypeople who were killed for their Christian faith during persecutions in Vietnam.',
        source: 'https://www.franciscanmedia.org/saint-of-the-day/saint-andrew-dung-lac-and-companions/'
      },
      '11-25': { ...BYZANTINE_BIO_CATHERINE, name: 'Saint Catherine of Alexandria' },
      '10-01': { match: /Therese of the Child Jesus|Thérèse of the Child Jesus/i, name: "Saint Thérèse of Lisieux", meta: "1873–1897 · Carmelite Nun and Doctor", bio: "Thérèse entered Carmel at fifteen and taught a path of holiness through ordinary acts of love and trust in God. Her writings, collected as Story of a Soul, influenced Catholics worldwide.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-therese-of-lisieux/" },
      '10-04': { match: /Francis of Assisi/i, name: "Saint Francis of Assisi", meta: "c. 1181–1226 · Founder of the Franciscans", bio: "Francis renounced wealth and embraced a life of poverty, prayer, and service. He founded the Franciscan movement and sought peace and reconciliation, including through his encounter with Sultan al-Kamil.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-francis-of-assisi/" },
      '10-09': { match: /Saint Denis/i, name: "Saint Denis of Paris", meta: "Third century · Bishop and Martyr", bio: "Denis is honored as an early bishop and martyr of Paris. His historical biography is uncertain, and familiar stories about carrying his severed head belong to later legend. The Roman calendar lists other optional memorials on this date.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-denis-and-companions/" },
      '10-15': { match: /Teresa of Jesus/i, name: "Saint Teresa of Ávila", meta: "1515–1582 · Carmelite and Doctor", bio: "Teresa of Ávila reformed Carmelite life and founded new convents dedicated to prayer and simplicity. Her writings, including The Interior Castle, explore spiritual growth and contemplative prayer.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-teresa-of-avila/" },
      '10-17': { match: /Ignatius of Antioch/i, name: "Saint Ignatius of Antioch", meta: "d. c. 107 · Bishop and Martyr", bio: "Ignatius, Bishop of Antioch, wrote seven letters while being taken to Rome for execution. He urged Christian communities toward unity, faithfulness, and care for one another. His letters are among the earliest post-apostolic Christian writings.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-ignatius-of-antioch/" },
      '10-18': { match: /Saint Luke/i, name: "Saint Luke the Evangelist", meta: "First century · Evangelist", bio: "Luke is traditionally credited with the Gospel bearing his name and the Acts of the Apostles. Both works emphasize God's mercy, concern for the poor, and the spread of the Gospel beyond Israel.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-luke/" },
      '10-28': { match: /Simon and Jude/i, name: "Saint Simon the Apostle", meta: "First century · Apostle", bio: "Simon, called the Zealot in the apostolic lists, was one of the Twelve chosen by Jesus. Little else is known about his life with certainty. The Roman Church commemorates him together with Saint Jude.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-simon-and-jude/" },

      '09-03': { match: /Gregory the Great/i, name: "Pope Saint Gregory the Great", meta: "c. 540–604 · Pope and Doctor", bio: "Gregory was a monk who became Bishop of Rome in 590. He organized aid for the poor, sent missionaries to England, and wrote the influential Pastoral Rule on the responsibilities of bishops.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-gregory-the-great/" },
      '09-05': { match: /Teresa of Calcutta/i, name: "Saint Teresa of Calcutta", meta: "1910–1997 · Foundress and Servant of the Poor", bio: "Teresa founded the Missionaries of Charity in Kolkata, India, to care for people facing poverty, illness, and abandonment. She received the Nobel Peace Prize in 1979 and was canonized in 2016.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-teresa-of-calcutta/" },
      '09-09': { match: /Peter Claver/i, name: "Saint Peter Claver", meta: "1580–1654 · Jesuit Priest and Missionary", bio: "Peter Claver ministered in Cartagena, where enslaved Africans arrived after the Atlantic crossing. He brought food, medicine, and pastoral care to those forced into slavery, affirming their dignity amid a brutal colonial system.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-peter-claver/" },
      '09-16': { match: /Saints Cornelius/i, name: "Pope Saint Cornelius", meta: "d. 253 · Pope and Martyr", bio: "Cornelius was Bishop of Rome during disputes over how Christians who had denied the faith under persecution might be reconciled. With Cyprian of Carthage, he defended the possibility of repentance and restoration to the Church.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-cornelius/" },
      '09-21': { match: /Saint Matthew/i, name: "Saint Matthew the Apostle", meta: "First century · Apostle and Evangelist", bio: "Matthew was a tax collector whom Jesus called to follow him. The Gospels recount his response and a meal at which Jesus welcomed tax collectors and sinners. Christian tradition associates Matthew with the first Gospel.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-matthew/" },
      '09-27': { match: /Vincent de Paul/i, name: "Saint Vincent de Paul", meta: "1581–1660 · Priest and Founder", bio: "Vincent organized missions for rural communities and founded charitable works serving people facing poverty, illness, and imprisonment. With Louise de Marillac, he helped establish the Daughters of Charity.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-vincent-de-paul/" },
      '09-29': { match: /Saints Michael, Gabriel and Raphael/i, name: "Saint Michael the Archangel", meta: "Archangel · Heavenly Messenger and Protector", bio: "Michael appears in the books of Daniel and Revelation as a defender of God's people. The Roman feast also honors Gabriel, messenger of the Annunciation, and Raphael, guide and healer in Tobit.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-michael-gabriel-and-raphael/" },
      '09-30': { match: /Saint Jerome/i, name: "Saint Jerome", meta: "c. 347–420 · Priest and Doctor", bio: "Jerome studied biblical languages and translated much of Scripture into Latin, contributing to the Vulgate. His commentaries and correspondence greatly influenced Western Christian scholarship and monastic life.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-jerome/" },

      '08-01': { match: /Alphonsus Liguori/i, name: "Saint Alphonsus Liguori", meta: "1696–1787 · Bishop and Doctor", bio: "Alphonsus was a lawyer who became a priest and founded the Redemptorists. His preaching and writings sought to make moral theology accessible and pastoral care more compassionate, especially for people in rural communities.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-alphonsus-liguori/" },
      '08-08': { match: /Saint Dominic/i, name: "Saint Dominic", meta: "c. 1170–1221 · Founder of the Dominicans", bio: "Dominic was a Spanish priest who founded the Order of Preachers. He joined prayer and study with itinerant preaching, encouraging his friars to teach the Christian faith and live simply.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-dominic/" },
      '08-10': { match: /Saint Lawrence, Deacon/i, name: "Saint Lawrence of Rome", meta: "d. 258 · Deacon and Martyr", bio: "Lawrence served as a deacon in Rome and was martyred during Valerian's persecution. An ancient tradition remembers his care for those in poverty and his insistence that they were the Church's true treasure.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-lawrence/" },
      '08-11': { match: /Saint Clare/i, name: "Saint Clare of Assisi", meta: "1194–1253 · Foundress of the Poor Clares", bio: "Inspired by Francis of Assisi, Clare founded a community of women dedicated to prayer and evangelical poverty. She guided the sisters at San Damiano and defended their commitment to living without possessions.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-clare-of-assisi/" },
      '08-14': { match: /Maximilian Kolbe/i, name: "Saint Maximilian Kolbe", meta: "1894–1941 · Franciscan Priest and Martyr", bio: "Maximilian Kolbe was a Polish Franciscan priest who used publishing to spread his faith. Imprisoned at Auschwitz, he volunteered to die in place of another prisoner. He was canonized in 1982.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-maximilian-mary-kolbe/" },
      '08-24': { match: /Bartholomew/i, name: "Saint Bartholomew the Apostle", meta: "First century · Apostle", bio: "Bartholomew is named among the Twelve Apostles in the New Testament. Christian tradition sometimes identifies him with Nathanael in John's Gospel, but this identification is not established with certainty.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-bartholomew/" },
      '08-27': { match: /Saint Monica/i, name: "Saint Monica", meta: "c. 330–387 · Mother of Saint Augustine", bio: "Monica was a North African Christian whose persistence in prayer is remembered through Augustine's Confessions. She supported her son's conversion and died at Ostia after his baptism.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-monica/" },
      '08-28': { match: /Saint Augustine/i, name: "Saint Augustine of Hippo", meta: "354–430 · Bishop and Doctor", bio: "Augustine served as Bishop of Hippo in North Africa. His Confessions and City of God shaped Western Christian theology, especially its treatment of grace, human desire, and the life of the Church.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-augustine-of-hippo/" },
      '08-29': { match: /Passion of Saint John the Baptist/i, name: "Saint John the Baptist", meta: "First century · Prophet and Martyr", bio: "John publicly challenged Herod Antipas's marriage to Herodias and was imprisoned and executed. The Gospels remember his courage and his mission to prepare the way for Jesus.", source: "https://www.franciscanmedia.org/saint-of-the-day/martyrdom-of-saint-john-the-baptist/" },

      '07-11': { match: /Saint Benedict, Abbot/i, name: "Saint Benedict of Nursia", meta: "c. 480–c. 547 · Abbot", bio: "Benedict founded monastic communities in Italy, including Monte Cassino. His Rule guided monks in common prayer, work, study, and mutual care. Later Western monasticism was deeply shaped by his example.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-benedict/" },
      '07-14': { match: /Kateri Tekakwitha/i, name: "Saint Kateri Tekakwitha", meta: "1656–1680 · Mohawk Laywoman", bio: "Kateri Tekakwitha was a Mohawk woman who embraced Christianity and devoted her life to prayer and charity. She faced opposition because of her faith and later lived in a Christian community near Montreal. She was canonized in 2012.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-kateri-tekakwitha/" },
      '07-15': { match: /Bonaventure/i, name: "Saint Bonaventure", meta: "c. 1221–1274 · Franciscan and Doctor", bio: "Bonaventure was a Franciscan friar, theologian, and minister general of his order. His writings joined theological reflection with a spirituality centered on Christ. He was later appointed a cardinal and died during the Second Council of Lyon.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-bonaventure/" },
      '07-22': { match: /Mary Magdalene/i, name: "Saint Mary Magdalene", meta: "First century · Disciple and Witness to the Resurrection", bio: "Mary Magdalene followed Jesus and supported his ministry. The Gospels place her at the crucifixion and among the first witnesses to his Resurrection. Scripture does not identify her with the unnamed sinful woman of Luke 7.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-mary-magdalene/" },
      '07-25': { match: /Saint James, Apostle/i, name: "Saint James the Greater", meta: "First century · Apostle and Martyr", bio: "James, son of Zebedee and brother of John, was among the first disciples called by Jesus. He witnessed the Transfiguration and the agony in Gethsemane. Acts recounts his execution by Herod Agrippa.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-james/" },
      '07-26': { match: /Joachim and Anne/i, name: "Saint Joachim", meta: "Parents of the Virgin Mary · According to Tradition", bio: "Christian tradition names Joachim and Anne as the parents of the Virgin Mary. Their names are not given in the canonical Gospels but appear in early Christian writings. The Church honors them together as grandparents of Jesus.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-joachim-and-anne/" },
      '07-29': { match: /Martha, Mary and Lazarus/i, name: "Saint Martha of Bethany", meta: "First century · Disciple and Friend of Jesus", bio: "Martha welcomed Jesus into her home at Bethany with her sister Mary and brother Lazarus. In John's Gospel she professed faith in Jesus as the Messiah. The Roman calendar commemorates all three siblings together.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-martha-mary-and-lazarus/" },
      '07-31': { match: /Ignatius of Loyola/i, name: "Saint Ignatius of Loyola", meta: "1491–1556 · Founder of the Society of Jesus", bio: "Ignatius was a Spanish soldier who turned toward religious life after a serious injury. His Spiritual Exercises became influential in Catholic prayer and discernment. He and his companions founded the Society of Jesus, the Jesuits.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-ignatius-of-loyola/" },

      '06-01': { match: /Justin,? Martyr/i, name: "Saint Justin Martyr", meta: "c. 100–c. 165 · Philosopher and Martyr", bio: "Justin studied Greek philosophy before becoming a Christian. He defended the faith in writings addressed to Roman authorities and explained Christian worship and belief to outsiders. He was executed in Rome for refusing to renounce Christ.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-justin-martyr/" },
      '06-03': { match: /Charles Lwanga/i, name: "Saint Charles Lwanga", meta: "d. 1886 · Ugandan Martyr", bio: "Charles Lwanga served at the court of King Mwanga in Uganda. He supported younger Christian pages and helped them resist abuse and persecution. He was martyred at Namugongo and is commemorated with his companions.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-charles-lwanga-and-companions/" },
      '06-11': { match: /Barnabas/i, name: "Saint Barnabas the Apostle", meta: "First century · Companion of Saint Paul", bio: "Barnabas, a Christian from Cyprus, supported Paul’s acceptance among the apostles and helped build the Church at Antioch. The Acts of the Apostles recounts their missionary journeys and efforts to preach to Gentiles.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-barnabas/" },
      '06-13': { match: /Anthony of Padua/i, name: "Saint Anthony of Padua", meta: "1195–1231 · Franciscan Priest and Doctor", bio: "Born in Lisbon, Anthony entered the Franciscans and became renowned for preaching and teaching Scripture. He spent much of his ministry in Italy and France, and died near Padua. The Church later named him a Doctor of the Church.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-anthony-of-padua/" },
      '06-24': { match: /Nativity of Saint John the Baptist/i, name: "Saint John the Baptist", meta: "First century · Prophet and Forerunner of Christ", bio: "John, son of Zechariah and Elizabeth, prepared the way for Jesus through preaching and a baptism of repentance. The Gospels recount his birth and mission; the Roman Church celebrates his nativity on June 24.", source: "https://www.franciscanmedia.org/saint-of-the-day/nativity-of-saint-john-the-baptist/" },
      '06-29': { match: /Peter and Paul/i, name: "Saint Peter the Apostle", meta: "First century · Apostle and Witness to Christ", bio: "Peter was a fisherman called by Jesus to become an apostle. After denying Jesus, he received the risen Lord’s commission to care for his followers. The Roman Church celebrates Peter and Paul together on June 29.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-peter-and-paul/" },

      '03-19': { match: /Saint Joseph, Spouse/i, name: "Saint Joseph, Husband of Mary", meta: "First century · Husband of Mary and Guardian of Jesus", bio: "Joseph, a descendant of David, was entrusted with the care of Mary and Jesus. Matthew’s Gospel portrays him as a just man who followed God’s guidance, protected his family, and took them to Egypt when Herod threatened the child.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-joseph-husband-of-mary/" },
      '04-25': { match: /Saint Mark, Evangelist/i, name: "Saint Mark the Evangelist", meta: "First century · Evangelist", bio: "Mark is associated with the Gospel that bears his name and appears among the companions of Paul and Barnabas in Acts. Ancient Christian tradition also connects him with the Apostle Peter and the Church of Alexandria.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-mark/" },
      '04-29': { match: /Catherine of Siena/i, name: "Saint Catherine of Siena", meta: "1347–1380 · Dominican and Doctor of the Church", bio: "Catherine was a Dominican tertiary, spiritual writer, and advocate for peace and reform in the Church. She corresponded with popes and political leaders and urged the papacy’s return to Rome. Her Dialogue remains a major work of Catholic spirituality.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-catherine-of-siena/" },
      '05-02': { match: /Athanasius/i, name: "Saint Athanasius of Alexandria", meta: "c. 296–373 · Bishop and Doctor of the Church", bio: "Athanasius served as Bishop of Alexandria and defended Christ’s full divinity against Arian teaching. Repeatedly exiled during theological and political conflicts, he also wrote an influential Life of Saint Anthony.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-athanasius/" },
      '05-03': { match: /Philip and James/i, name: "Saint Philip the Apostle", meta: "First century · Apostle", bio: "Philip was called by Jesus and invited Nathanael to meet him. The Gospel of John records his questions and conversations with Christ. The Roman calendar commemorates him together with Saint James the Lesser.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-philip-and-james/" },
      '05-14': { match: /Matthias/i, name: "Saint Matthias the Apostle", meta: "First century · Apostle", bio: "Matthias was chosen by lot to join the Eleven Apostles after the death of Judas. According to Acts, he had accompanied Jesus’ followers from the beginning and could witness to the Resurrection.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-matthias/" },

      '02-05': { match: /Agatha/i, name: "Saint Agatha of Sicily", meta: "d. c. 251 · Virgin and Martyr", bio: "Agatha was a Christian martyr from Sicily, traditionally associated with Catania. She suffered persecution in the third century. Details of her imprisonment and trials survive largely in later accounts, but her veneration is ancient.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-agatha/" },
      '02-06': { match: /Paul Miki/i, name: "Saint Paul Miki", meta: "d. 1597 · Jesuit and Martyr of Japan", bio: "Paul Miki was a Japanese Jesuit who preached Christianity in his homeland. He and twenty-five companions, including laypeople and religious, were crucified at Nagasaki in 1597. The Roman Church commemorates them together.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-paul-miki-and-companions/" },
      '02-10': { match: /Scholastica/i, name: "Saint Scholastica", meta: "c. 480–c. 547 · Nun", bio: "Scholastica, sister of Saint Benedict, is remembered for her dedication to prayer and religious life. Gregory the Great recounts a final meeting between them and presents their devotion as an example of Christian love.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-scholastica/" },
      '02-14': { match: /Cyril and Methodius/i, name: "Saint Cyril", meta: "c. 827–869 · Missionary to the Slavs", bio: "Cyril and his brother Methodius preached Christianity among Slavic peoples and translated liturgical texts into their language. Cyril helped develop a Slavic alphabet; the brothers' work shaped Christian worship and learning across Eastern Europe.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-cyril-and-methodius/" },
      '02-22': { match: /Chair of Saint Peter/i, name: "Saint Peter the Apostle", meta: "First century · Apostle and Bishop", bio: "Simon Peter was called by Jesus to be an apostle and to strengthen his fellow disciples. The Feast of the Chair of Saint Peter celebrates his pastoral office and the Church's continuing ministry of unity.", source: "https://www.franciscanmedia.org/saint-of-the-day/chair-of-saint-peter/" },
      '02-23': { match: /Polycarp/i, name: "Saint Polycarp of Smyrna", meta: "c. 69–c. 155 · Bishop and Martyr", bio: "Polycarp led the Christian community in Smyrna and knew early apostolic teachers. His Letter to the Philippians survives, and an early account of his martyrdom records his steadfast confession of Christ under persecution.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-polycarp/" },

      '01-24': { match: /Francis de Sales/i, name: "Saint Francis de Sales", meta: "1567–1622 · Bishop and Doctor", bio: "Francis de Sales served as Bishop of Geneva and wrote about the call to holiness in everyday life. His gentle pastoral approach and spiritual writings, including Introduction to the Devout Life, influenced generations of Catholics.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-francis-de-sales/" },
      '01-25': { match: /Conversion of Saint Paul/i, name: "Saint Paul the Apostle", meta: "First century · Apostle to the Gentiles", bio: "Paul's encounter with the risen Christ on the road to Damascus transformed him from a persecutor of Christians into a preacher of the Gospel. The Acts of the Apostles recounts his conversion.", source: "https://www.franciscanmedia.org/saint-of-the-day/conversion-of-saint-paul/" },
      '01-26': { match: /Timothy and Titus/i, name: "Saint Timothy", meta: "First century · Bishop and Companion of Paul", bio: "Timothy traveled with Saint Paul and helped guide the early Christian communities. Letters addressed to him encourage perseverance, sound teaching, and faithful pastoral leadership. The Roman calendar commemorates him with Saint Titus.", source: "https://www.franciscanmedia.org/saint-of-the-day/saints-timothy-and-titus/" },
      '01-28': { match: /Thomas Aquinas/i, name: "Saint Thomas Aquinas", meta: "1225–1274 · Dominican and Doctor", bio: "Thomas Aquinas was a Dominican friar, theologian, and philosopher. His writings, especially the Summa Theologiae, explore the relationship between faith and reason and remain influential in Catholic theology.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-thomas-aquinas/" },
      '01-31': { match: /John Bosco/i, name: "Saint John Bosco", meta: "1815–1888 · Priest and Educator", bio: "John Bosco devoted his ministry in Turin to educating and supporting young people, particularly those living in poverty. He founded the Salesians and advocated a compassionate approach to teaching and formation.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-john-bosco/" },

      '01-02': { match: /Basil the Great/i, name: "Saint Basil the Great", meta: "c. 330–379 · Bishop and Doctor", bio: "Basil became Bishop of Caesarea and defended Christian teaching about the Trinity. He organized charitable care for the poor and sick, and his monastic writings profoundly influenced Eastern Christian life.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-basil-the-great/" },
      '01-04': { match: /Elizabeth Ann Seton/i, name: "Saint Elizabeth Ann Seton", meta: "1774–1821 · Foundress and Educator", bio: "Elizabeth Ann Seton, a widowed mother of five, entered the Catholic Church in 1805. She founded the Sisters of Charity of Saint Joseph and helped establish Catholic education in the United States.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-elizabeth-ann-seton/" },
      '01-05': { match: /John Neumann/i, name: "Saint John Neumann", meta: "1811–1860 · Bishop of Philadelphia", bio: "Born in Bohemia, John Neumann served immigrants as a missionary priest and Redemptorist. As Bishop of Philadelphia he expanded Catholic parish schools and founded new educational and charitable institutions.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-john-neumann/" },
      '01-17': { match: /Anthony,? Abbot/i, name: "Saint Anthony of Egypt", meta: "c. 251–356 · Monk and Desert Father", bio: "After giving away his inheritance, Anthony pursued a life of prayer in the Egyptian desert. His ascetic example inspired generations of monks; Saint Athanasius later wrote an influential account of his life.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-anthony-of-egypt/" },
      '01-21': { match: /Agnes/i, name: "Saint Agnes of Rome", meta: "Early fourth century · Virgin and Martyr", bio: "Agnes was a young Christian martyr venerated in Rome from antiquity. Most details of her life survive in later accounts, but her witness became an enduring example of courage and fidelity to Christ.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-agnes/" },

      '11-04': { match: /Charles Borromeo/i, name: "Saint Charles Borromeo", meta: "1538–1584 · Archbishop of Milan", bio: "Charles Borromeo helped implement the reforms of the Council of Trent as Archbishop of Milan. He promoted education for clergy and cared for the sick and poor during a plague.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-charles-borromeo/" },
      '11-10': { match: /Leo the Great/i, name: "Saint Leo the Great", meta: "d. 461 · Pope and Doctor of the Church", bio: "Leo served as Bishop of Rome from 440 to 461. He defended Christian teaching about Christ and guided the Church during a period of political and religious upheaval.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-leo-the-great/" },
      '11-13': { match: /Frances Xavier Cabrini/i, name: "Saint Frances Xavier Cabrini", meta: "1850–1917 · Foundress and Missionary", bio: "Mother Cabrini founded the Missionary Sisters of the Sacred Heart and served Italian immigrants in the United States. She established schools, hospitals, and orphanages and became the first naturalized U.S. citizen canonized.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-frances-xavier-cabrini/" },
      '12-03': { match: /Francis Xavier/i, name: "Saint Francis Xavier", meta: "1506–1552 · Jesuit Missionary", bio: "A companion of Saint Ignatius of Loyola and an early Jesuit, Francis Xavier traveled widely in Asia to preach Christianity. His ministry took him to India and Japan; he died before reaching mainland China.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-francis-xavier/" },
      '12-14': { match: /John of the Cross/i, name: "Saint John of the Cross", meta: "1542–1591 · Carmelite and Doctor", bio: "John of the Cross worked with Teresa of Ávila to reform the Carmelite Order. His poetry and spiritual writings explore purification, contemplation, and union with God.", source: "https://www.franciscanmedia.org/saint-of-the-day/saint-john-of-the-cross/" },
      '12-07': SHARED_BYZANTINE_SAINT_BIOS['12-07'],
      '11-12': { match:/Josaphat/i, name:'Saint Josaphat', meta:'c. 1580–1623 · Bishop and Martyr', bio:'Archbishop of Polotsk in the Ruthenian Church, Josaphat worked to strengthen communion between Eastern Christians and Rome. He was killed at Vitebsk in 1623 and is remembered as a martyr for Christian unity.', image:'https://commons.wikimedia.org/wiki/Special:FilePath/St_Josaphat_Saint_of_Ruthenia.jpg', imageCredit:'https://commons.wikimedia.org/wiki/File:St_Josaphat_Saint_of_Ruthenia.jpg', source:'https://www.britannica.com/biography/Saint-Josaphat-Kuntsevych' }
    },
    ukrainian: {
      ...SHARED_BYZANTINE_SAINT_BIOS,
      '12-30': {
        match: /Anysia/i,
        name: 'Holy Martyr Anysia of Thessalonica',
        meta: 'Late third century · Virgin and Martyr',
        bio: 'Anysia is remembered as a Christian woman of Thessalonica who gave her inheritance to those in need. According to tradition, she was killed during persecution after refusing to offer pagan sacrifice.',
        source: 'https://www.oca.org/saints/lives/2026/12/30/103691-virgin-martyr-anysia-at-thessalonica'
      },
      '12-31': BYZANTINE_BIO_MELANIA,
      '12-26': {
        match: /Euthymius/i,
        name: 'Holy Hieromartyr Euthymius of Sardis',
        meta: 'Eighth–ninth century · Bishop and Confessor',
        bio: 'Euthymius was Bishop of Sardis and defended the veneration of holy icons. He attended the Seventh Ecumenical Council and endured repeated exile and persecution during the iconoclastic controversy.',
        source: 'https://www.oca.org/saints/lives/2026/12/26/103649-hieromartyr-euthymius-bishop-of-sardis'
      },
      '12-19': {
        match: /Boniface/i,
        name: 'Holy Martyr Boniface',
        meta: 'Early fourth century · Martyr',
        bio: 'According to tradition, Boniface went to Cilicia seeking the relics of Christian martyrs. Witnessing their courage, he professed his own faith and was martyred, becoming an example of repentance.',
        source: 'https://www.oca.org/saints/all-lives/2026/12/19'
      },
      '12-15': {
        match: /Stephen the Confessor|Stephen.*Surozh|Stephen.*Sourozh/i,
        name: 'Saint Stephen of Surozh',
        meta: 'Eighth century · Archbishop and Confessor',
        bio: 'Stephen was Archbishop of Surozh in Crimea. Eastern tradition remembers him for defending sacred icons during the iconoclastic controversy and suffering imprisonment rather than abandoning their veneration.',
        source: 'https://www.oca.org/saints/lives/2027/12/15/103551-saint-stephen-the-confessor-archbishop-of-sourozh-crimea'
      },
      '11-23': {
        match: /Amphilochius|Amphilokhios/i,
        name: 'Saint Amphilochius of Iconium',
        meta: 'c. 340–394 · Bishop and Church Father',
        bio: 'A fourth-century bishop of Iconium and friend of Saint Basil the Great, Amphilochius defended the divinity of the Holy Spirit. Basil dedicated his treatise On the Holy Spirit to him.',
        source: 'https://www.newadvent.org/cathen/01438a.htm'
      },
      '11-24': BYZANTINE_BIO_CATHERINE,
      '11-25': BYZANTINE_BIO_CLEMENT,
      '11-20': {
        match: /Josaphata Hordashevska/i,
        name: 'Blessed Josaphata Hordashevska',
        meta: '1869–1919 · Co-founder of the Sisters Servants of Mary Immaculate',
        bio: 'Born in Lviv, Josaphata Hordashevska co-founded the Sisters Servants of Mary Immaculate in 1892. She dedicated her life to education, care for the sick, and serving Ukrainian communities. Pope John Paul II beatified her in 2001.',
        source: 'https://www.vatican.va/content/dam/wss/news_services/liturgy/saints/ns_lit_doc_20010627_hordashevska_en.html'
      },
      '11-14': { match:/Philip/i, name:'Holy Apostle Philip', meta:'First century · One of the Twelve Apostles', bio:'Philip was called by Jesus in Galilee and brought Nathanael to meet Christ. He also appears in the Gospel accounts of the feeding of the multitude and the Last Supper. The Byzantine Churches commemorate him on November 14, immediately before the beginning of Philip’s Fast.', source:'https://mci.archpitt.org/liturgy/November.html' },
      '11-12': { match:/Josaphat/i, name:'Holy Hieromartyr Josaphat', meta:'c. 1580–1623 · Archbishop of Polotsk', bio:'Josaphat was an Eastern Catholic bishop who worked for ecclesial unity while preserving Byzantine Christian worship. Killed in Vitebsk in 1623, he remains an important figure in the history of the Ukrainian Greek Catholic Church.', image:'https://commons.wikimedia.org/wiki/Special:FilePath/St_Josaphat_Saint_of_Ruthenia.jpg', imageCredit:'https://commons.wikimedia.org/wiki/File:St_Josaphat_Saint_of_Ruthenia.jpg', source:'https://www.britannica.com/biography/Saint-Josaphat-Kuntsevych' }
    },
    melkite: {
      ...SHARED_BYZANTINE_SAINT_BIOS,
      '12-30': BYZANTINE_BIO_MELANIA,
      '12-19': SHARED_BYZANTINE_SAINT_BIOS['12-20'],
      '12-15': {
        match: /Eleutherius/i,
        name: 'Holy Hieromartyr Eleutherius',
        meta: 'Second century · Bishop and Martyr',
        bio: 'Eleutherius is remembered as an early bishop of Illyria who preached Christ despite persecution. According to tradition, he and his mother Evanthia were martyred during the reign of Emperor Hadrian.',
        source: 'https://www.oca.org/saints/lives/2026/12/15/103548-hieromartyr-eleutherius-bishop-of-illyria-his-mother-martyr-evan'
      },
      '11-23': {
        match: /Gregory(?:,? Bishop of Agrigent| of Agrigent)/i,
        name: 'Saint Gregory of Agrigentum',
        meta: 'Sixth–seventh century · Bishop of Agrigentum',
        bio: 'Gregory was bishop of Agrigentum in Sicily and is remembered in Eastern Christian tradition for his pastoral care. Accounts of his life describe pilgrimages and a return to serve his diocese.',
        source: 'https://www.oca.org/saints/lives/2026/11/23/103376-saint-gregory-bishop-of-agrigentum'
      },
      '11-24': BYZANTINE_BIO_CLEMENT,
      '11-25': BYZANTINE_BIO_CATHERINE,
      '11-20': {
        match: /Gregory (?:the )?Decapolit|Gregory of Decapolis/i,
        name: 'Saint Gregory the Decapolite',
        meta: 'Eighth–ninth century · Monk and Confessor',
        bio: 'Gregory the Decapolite was a ninth-century monk remembered for ascetic prayer, travels through the Byzantine world, and defense of the veneration of icons. Eastern Christians honor him as a confessor of the faith.',
        source: 'https://www.oca.org/saints/lives/2026/11/20/103340-venerable-gregory-the-decapolite'
      },
      '11-12': { match:/John the Merciful/i, name:'Saint John the Merciful', meta:'d. c. 619 · Patriarch of Alexandria', bio:'John served as Patriarch of Alexandria and became renowned for his care of people in poverty. His generous almsgiving reflected his conviction that service to the needy was central to Christian life.', source:'https://www.oca.org/saints/lives/2026/11/12/103286-saint-john-the-merciful-patriarch-of-alexandria' },
      '11-14': { match:/Philip/i, name:'Holy Apostle Philip', meta:'First century · One of the Twelve Apostles', bio:'Called by Christ in Galilee, Philip brought Nathanael to Jesus and became one of the Twelve Apostles. The Byzantine calendar commemorates him on November 14; in the Melkite tradition he is remembered alongside Saint Gregory Palamas.', source:'https://melkitetypikon.org/' },
      '11-13': { match:/John Chrysostom/i, name:'Saint John Chrysostom', meta:'c. 347–407 · Archbishop of Constantinople', bio:'John Chrysostom was celebrated for his preaching, biblical teaching, and concern for the poor. The Byzantine liturgical tradition especially remembers him through the Divine Liturgy bearing his name.', source:'https://www.britannica.com/biography/Saint-John-Chrysostom' }
    },
    sarum: {
      ...WESTERN_SHARED_SAINT_BIOS,
      // These dates keep the already sourced biographies when the named feast
      // or octave actually outranks the temporal calendar; Sundays remain primary.
      '11-11': SARUM_BIO_MARTIN,
      '11-18': SARUM_BIO_MARTIN,
      '12-07': WESTERN_SHARED_SAINT_BIOS['11-30'],
      '11-08': { match: /Four Crowned Martyrs/i, name: "The Four Crowned Martyrs", meta: "Early fourth century · Martyrs of Roman tradition", bio: "An ancient group of martyrs was honored at Rome under the name Four Crowned Martyrs. Their exact identities are uncertain; later accounts associate their commemoration with Christian stonecutters who refused an idolatrous commission.", source: "https://www.newadvent.org/cathen/06163a.htm" },
      '11-09': { match: /Theodore/i, name: "Saint Theodore of Amasea", meta: "d. c. 306 · Soldier and Martyr", bio: "Theodore, a Christian soldier at Amasea in Asia Minor, was martyred during the persecution of the early fourth century. Known as Theodore Tiro, he is honored in both Eastern and Western Christian traditions.", source: "https://www.newadvent.org/cathen/14573a.htm" },
      '12-21': { match: /Thomas,? Apostle/i, name: "Saint Thomas the Apostle", meta: "First century · One of the Twelve Apostles", bio: "Thomas first doubted the news of Jesus’ Resurrection, then confessed the risen Christ as his Lord and God. Ancient Christian tradition associates his missionary preaching with India.", source: "https://www.newadvent.org/cathen/14658b.htm" },
      '11-03': { match: /Malachy(?: of Armagh)?/i, name: "Saint Malachy of Armagh", meta: "1094–1148 · Archbishop and Reformer", bio: "Malachy worked to reform Church life in Ireland and helped establish the Cistercian abbey at Mellifont. He died at Clairvaux in 1148 while visiting Saint Bernard.", source: "https://www.newadvent.org/cathen/09565a.htm" },
      '11-06': { match: /Leonard/i, name: "Saint Leonard of Noblac", meta: "Early medieval · Venerated as patron of prisoners", bio: "Leonard has long been honored at Noblac near Limoges, particularly as a patron of prisoners. The familiar accounts of his life were written centuries later and cannot be securely verified.", source: "https://www.newadvent.org/cathen/09178b.htm" },
      '11-13': { match: /Brice/i, name: "Saint Brice of Tours", meta: "d. 444 · Bishop of Tours", bio: "Brice succeeded Saint Martin as Bishop of Tours in 397. After a period of controversy and exile, he returned to his diocese and continued serving until his death.", source: "https://www.newadvent.org/cathen/15002a.htm" },
      '11-23': BYZANTINE_BIO_CLEMENT,
      '11-24': { match: /Chrysogonus/i, name: "Saint Chrysogonus", meta: "Early fourth century · Martyr at Aquileia", bio: "Chrysogonus was an early Christian martyr venerated at Aquileia, probably during Diocletian’s persecution. Devotion to him spread to Rome, where a church bears his name; accounts connecting him to Saint Anastasia are later traditions.", source: "https://www.newadvent.org/cathen/03742b.htm" },
      '11-25': BYZANTINE_BIO_CATHERINE,
      '11-26': { match: /Linus/i, name: "Pope Saint Linus", meta: "First century · Early Bishop of Rome", bio: "Early episcopal lists place Linus immediately after Saint Peter as Bishop of Rome. Traditional calendars call him a martyr, although the historical evidence for his martyrdom remains uncertain.", source: "https://www.newadvent.org/cathen/09272b.htm" },
      '12-31': { match: /Silvester|Sylvester/i, name: "Pope Saint Sylvester I", meta: "d. 335 · Bishop of Rome", bio: "Sylvester served as Bishop of Rome from 314 to 335, during Constantine’s reign and the Church’s emergence from imperial persecution. His pontificate saw the construction of major Christian basilicas in Rome.", source: "https://www.vaticannews.va/en/saints/12/31/st--sylvester-i--pope.html" },
      '11-16': { match: /Edmund.*(?:Archbishop|Canterbury)|St\. Edmund, Archbishop/i, name: 'Saint Edmund Rich', meta: 'c. 1175–1240 · Archbishop of Canterbury', bio: 'Edmund taught at Oxford before becoming Archbishop of Canterbury in 1234. He defended the independence of the Church in conflicts with Henry III and died in France in 1240.', source: 'https://www.newadvent.org/cathen/05294a.htm' },
      '11-17': { match: /Hugh.*(?:Bishop|Lincoln)/i, name: 'Saint Hugh of Lincoln', meta: 'c. 1135–1200 · Bishop', bio: 'Hugh was a Carthusian monk who became Bishop of Lincoln in 1186. He was known for pastoral care, defending the rights of the Church, and supporting the building of Lincoln Cathedral.', source: 'https://www.newadvent.org/cathen/07519c.htm' },
      '11-20': { match: /Edmund.*(?:King|Martyr)/i, name: 'Saint Edmund the Martyr', meta: 'd. 870 · King of East Anglia', bio: 'Edmund ruled East Anglia and was killed during a Danish invasion. Later accounts remember him refusing to renounce his Christian faith; his shrine at Bury St Edmunds became a major pilgrimage destination.', source: 'https://www.newadvent.org/cathen/05295a.htm' },
      '12-04': { match: /Osmund/i, name: 'Saint Osmund of Salisbury', meta: 'd. 1099 · Bishop of Sarum', bio: 'Osmund became Bishop of Sarum in 1078 and organized the cathedral community at Old Sarum. He is closely associated with the development of the Sarum liturgical tradition.', source: 'https://www.newadvent.org/cathen/11340a.htm' },
      '12-12': { match: /Finnian.*Clonard/i, name: 'Saint Finnian of Clonard', meta: 'Sixth century · Abbot and Teacher', bio: 'Finnian founded the famous monastic school at Clonard, Ireland. The tradition remembers him as a teacher of many saints, including figures later called the Twelve Apostles of Ireland.', source: 'https://www.newadvent.org/cathen/04064a.htm' },
      '12-29': { match: /Thomas Becket/i, name: 'Saint Thomas Becket', meta: '1118–1170 · Archbishop of Canterbury and Martyr', bio: 'Becket was Archbishop of Canterbury and resisted royal interference in Church affairs. He was killed in Canterbury Cathedral on December 29, 1170, and his shrine became a major medieval pilgrimage destination.', source: 'https://www.newadvent.org/cathen/14676a.htm' },
      '11-15': {
        match: /Machut(?:us|is)?|Maclovius|Malo/i,
        name: 'Saint Machutus (Malo)',
        meta: 'Early medieval · Bishop of Aleth',
        bio: 'Malo was a Welsh monk and missionary who became Bishop of Aleth in Brittany. Remembered for his preaching and monastic life, he gave his name to the city of Saint-Malo, France.',
        source: 'https://www.vaticannews.va/en/saints/11/15/saint-malo.html'
      },
      '11-14': {
        match: /Laurence O['’]?Toole|Lawrence O['’]?Toole/i,
        name: 'Saint Laurence O’Toole',
        meta: '1128–1180 · Archbishop of Dublin · Patron of Dublin',
        bio: 'An Irish monk and former abbot of Glendalough, Laurence became Archbishop of Dublin in 1162. Remembered for his care for the poor and efforts to make peace, he died in Normandy in 1180 and was canonized in 1225.',
        source: 'https://www.dublindiocese.ie/the-story-of-st-laurence-otoole/'
      },
      '11-12': { match:/Begnet/i, name:'Saint Begnet', meta:'Early Irish saint · Patron of Dalkey', bio:'Little is known with certainty about Begnet’s life. She is remembered in the Christian heritage of Dalkey, Ireland, where churches and local traditions preserve her name.', source:'https://www.dalkeyheritage.com/' }
    }
  };

  // Curated identity-matched artwork only; never search by date or substitute
  // an unrelated saint's portrait. No image or reserved space without art.
  const SAINT_ART_BY_NAME = Object.freeze({
    'Saint Clement of Rome': {
      image: 'https://commons.wikimedia.org/wiki/Special:FilePath/4-St.Clement_I.jpg?width=300',
      source: 'https://commons.wikimedia.org/wiki/File:4-St.Clement_I.jpg',
      alt: 'Mosaic medallion depicting Saint Clement I',
      credit: 'St Paul Outside the Walls mosaic · public domain'
    },
    'Saint Catherine of Alexandria': {
      image: 'https://commons.wikimedia.org/wiki/Special:FilePath/St.CatherineofAlexandria.jpg?width=300',
      source: 'https://commons.wikimedia.org/wiki/File:St.CatherineofAlexandria.jpg',
      alt: 'Medieval icon depicting Saint Catherine of Alexandria',
      credit: 'Fourteenth-century icon · public domain'
    },
    'Holy Great-Martyr Catherine of Alexandria': {
      image: 'https://commons.wikimedia.org/wiki/Special:FilePath/St.CatherineofAlexandria.jpg?width=300',
      source: 'https://commons.wikimedia.org/wiki/File:St.CatherineofAlexandria.jpg',
      alt: 'Medieval icon depicting Saint Catherine of Alexandria',
      credit: 'Fourteenth-century icon · public domain'
    },
    'Saint Andrew Dung-Lac and Companions': {
      image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Saint_Paul_Catholic_Church_%28Westerville%2C_Ohio%29_-_stained_glass%2C_arcade%2C_Saint_Andrew_Dung_Lac.jpg?width=330',
      source: 'https://commons.wikimedia.org/wiki/File:Saint_Paul_Catholic_Church_(Westerville,_Ohio)_-_stained_glass,_arcade,_Saint_Andrew_Dung_Lac.jpg',
      alt: 'Stained-glass portrait depicting Saint Andrew Dung-Lac',
      credit: 'Nheyob · CC BY-SA 3.0'
    },
    'Saint Martin of Tours': {
      image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Saint_Martin_of_Tours_MET_DP144442.jpg?width=330',
      source: 'https://commons.wikimedia.org/wiki/File:Saint_Martin_of_Tours_MET_DP144442.jpg',
      alt: 'Historical sculpture depicting Saint Martin of Tours',
      credit: 'Metropolitan Museum of Art · CC0'
    }
  });
  function todaySaintBio(v) {
    const tradition = S.rite === 'byz' ? S.byzChurch : S.rite;
    const calendar = S.rite === 'byz' ? v.byz : S.rite === 'sarum' ? v.sarum : v.roman;
    const title = String(calendar?.title || '');
    // A feast's primary title may be seasonal, with the commemorated saints
    // stored under calendar.also (notably in the Melkite monthly typikon).
    // Roman and Traditional commemorations displaced by a higher Sunday or
    // feast must not become the primary Saint of the Day.
    // Byzantine typika may hold the named saint in calendar.also.
    // Roman weekday optional memorials belong in the saint biography panel
    // even though the weekday itself remains the selected observance. Do not
    // display a displaced saint as appointed on a Sunday or solemnity.
    const optionalTitles = S.rite === 'roman' && calendar?.rank === 'Weekday'
      ? (calendar?.also || []).filter(item => item?.note === 'Optional commemoration').map(item => String(item?.title || ''))
      : [];
    const titles = S.rite === 'byz'
      ? [title, ...(calendar?.also || []).map(item => String(item?.title || ''))]
      : [title, ...optionalTitles];
    const listed = TODAY_SAINT_BIOS[tradition]?.[v.iso.slice(5)];
    const entry = listed && titles.some(item => listed.match.test(item)) ? listed : null;
    // Prefer the first actual saint over an unrelated Sunday or pre-feast
    // heading. Never invent facts when no sourced biography is present.
    const commemorations = titles.flatMap(item => S.rite === 'byz'
      ? byzantineCommemorations(displayTitle(item))
      : westernCommemorations(item));
    const recognized = /\b(?:saint|saints|st\.|apostle|martyr|hieromartyr|confessor|bishop|abbot|virgin|theologian|evangelist|prophet|venerable|blessed|father|mother)\b/i;
    // Marian feasts belong on the Liturgical Day card; they are not individual
    // saint biographies. Retain separately named saints (e.g. Saint Anna).
    const marianTitle = /\b(?:mother of god|theotokos|virgin mary|blessed virgin|our lady)\b/i;
    const namedSaint = /\b(?:saint|saints|st\.|apostle|martyr|hieromartyr|confessor|bishop|abbot|evangelist|prophet|venerable)\b/i;
    const primary = commemorations.find(item =>
      recognized.test(item) && (!marianTitle.test(item) || namedSaint.test(item))) || '';
    if (!entry && !primary) return '';
    const optionalSaint = S.rite === 'roman' && optionalTitles.includes(primary);
    const saint = entry || {
      name: displayTitle(primary),
      meta: 'Commemorated in the selected calendar',
      bio: 'A verified short biography is not yet available.'
    };
    const label = tradition === 'ukrainian' ? 'Ukrainian' : tradition === 'melkite' ? 'Melkite' : tradition === 'sarum' ? 'Traditional' : 'Roman';
    const art = SAINT_ART_BY_NAME[saint.name] ||
      (saint.image ? { image: saint.image, source: saint.imageCredit || saint.source,
        alt: 'Traditional depiction of ' + saint.name, credit: 'Artwork source' } : null);
    return `<section class="card today-saint-bio">
      <div class="lab">${todayAccent('bio')}<span class="grow">Saint of the Day</span><span class="saint-bio-rite">${label}</span></div>
      <h2 class="saint-bio-name">${esc(saint.name)}</h2>
      <p class="saint-bio-meta">${esc(saint.meta)}${optionalSaint ? ' · Optional memorial' : ''}</p>
      <div class="saint-bio-body">
        ${art ? `<div class="saint-bio-portrait"><a class="saint-bio-image-link" href="${esc(art.source)}" target="_blank" rel="noopener noreferrer" aria-label="View artwork source for ${esc(saint.name)}"><img class="saint-bio-image" src="${esc(art.image)}" alt="${esc(art.alt)}" loading="lazy" decoding="async" onerror="this.closest('.saint-bio-body').querySelector('.saint-bio-art-credit')?.remove();this.closest('.saint-bio-portrait').remove()"></a></div>` : ''}
        <p class="saint-bio-copy">${esc(saint.bio)}</p>
        ${art ? `<p class="saint-bio-art-credit"><a href="${esc(art.source)}" target="_blank" rel="noopener noreferrer">Art: ${esc(art.credit)}</a></p>` : ''}
      </div>
      ${saint.source ? `<a class="saint-bio-source" target="_blank" rel="noopener noreferrer" href="${esc(saint.source)}">Learn more about this saint</a>` : ""}
    </section>`;
  }
  function viewToday() {
    const v = dayInfo(st.date); loadReadings(st.date);
    const q = quoteFor(v, S.rite), a = artFor(v, S.rite);
    const saints = `<section class="card"><div class="lab">${todayAccent("saint")}<span class="grow">From the saints</span></div><div class="quote">“${esc(q.t)}”<small>${esc(q.s)} · ${esc(q.w)}</small></div>
      <div class="row">${speakBtn(`${q.t} — ${q.s}, ${q.w}`)}<button class="btn sm" data-act="qnext">Another</button></div></section>`;
    return glanceHTML(v) + todaySaintBio(v) + saints + `<section class="card"><div class="lab"><span class="art-heading-icon">${todayAccent("art")}</span><span class="grow">Sacred art</span></div>${artHTML(a)}</section>` + histCard(v.iso, S.rite) + popeCard(v.iso);
  }


  const SHOURS = [['M', 'Matins'], ['L', 'Lauds'], ['LH', 'Little Hrs'], ['V', 'Vespers'], ['C', 'Compline']];
  const kindOf = rite => rite === 'sarum' ? st.shour : st.kind;
  const edmontonMatinsFor = (rite, kind, iso) => rite === 'byz'
    ? ByzantineOffice.edmontonMatins(kind, S.byzChurch, iso, C.TEXTS) : null;
  function stepsFor(rite, kind, v, matins = edmontonMatinsFor(rite, kind, v.iso)) {
    const r = v[rite === 'sarum' ? 'sarum' : rite === 'byz' ? 'byz' : 'roman'];
    const tpl = matins?.steps ?? (rite==='byz'&&ByzantineOffice.plan(kind,S.byzChurch,v.iso,r.pascha).brightWeek
      ? C.FLOWS.byz[kind].filter(s=>['Sign of the Cross','Reader’s opening','O Heavenly King','Jesus Prayer','Prayer before sleep'].includes(s.title)||s.type==='hourlink')
      : C.FLOWS[rite][kind]);
    const out = [];
    const sat = P(v.iso).getUTCDay() === 6;
    for (let s0 of tpl) {
      if(rite==='byz'&&s0.type==='byzresurrection'){
        const hymnDate=kind==='evening'?L.iso(L.add(P(v.iso),1)):v.iso;
        const hymnDay=dayInfo(hymnDate).byz;
        const verified=S.byzChurch==='melkite'?!!Melkite.entry(hymnDate):!!Edmonton.entry(hymnDate);
        const hymn=ByzantineOffice.troparionFor(kind,v.iso,hymnDay,verified);
        if(!hymn)continue;
        s0={type:'prayer',title:hymn.title,text:hymn.text};
      }
      // The Roman Office includes its own opening versicle, and calendar facts
      // are already available on Today. Do not interrupt or repeat the office.
      if (rite === 'roman' && (s0.type === 'calendar' ||
          (s0.type === 'prayer' && s0.title === 'Opening'))) continue;
      if (s0.type === 'silence' && !s0.text) continue;
      if(rite==='byz'&&['byzpsalms','byzfixed'].includes(s0.type)&&ByzantineOffice.plan(kind,S.byzChurch,v.iso,r.pascha).brightWeek)continue;
      if (s0.type === 'bvm' && !(sat && window.Hours && Hours.sarumBVM)) continue;   // Our Lady's office: Saturdays
      if ((s0.type === 'matins' || s0.type === 'little') && !window.Hours) continue;  // silence timers removed
      if(rite==='byz'&&s0.title==='O Heavenly King'){
        const plan=ByzantineOffice.plan(kind,S.byzChurch,v.iso,r.pascha);
        if(!plan.heavenlyKing){
          if(plan.paschal)out.push({type:'prayer',title:'Paschal opening · three times',body:'Christ is risen from the dead, trampling down death by death, and upon those in the tombs bestowing life.',text:'Christ is risen from the dead, trampling down death by death, and upon those in the tombs bestowing life. Repeat three times.'});
          continue;
        }
      }
      const s = s0.type==='byzfixed'?{type:'prayer',title:s0.title,text:ByzantineOffice.fixed[s0.key]}:s0.type === 'silence' ? { type: 'prayer', title: s0.title, text: s0.text } : s0;
      const x = Object.assign({}, s);
      if (s.type === 'calendar') { x.text = `${r.title}. ${r.season}.${r.fast ? ' ' + r.fast + '.' : ''}${rite === 'sarum' && r.notes ? ' ' + r.notes : ''}`; x.head = r.title; x.sub = [r.rank, r.season, r.fast].filter(Boolean).join(' · '); }
      if (s.type === 'quote') { const q = quoteFor(v, rite); x.q = q; x.text = `${q.t} — ${q.s}, ${q.w}.`; }
      if (s.type === 'art') { const a = artFor(v, rite); x.a = a; x.text = `${a.t}. ${a.a}. ${a.p}`; }
      if (s.type === 'readings') {
        if (rite === 'byz') x.text = byzSpeech(v.iso) || 'The Epistle and Gospel of the day. Open the daily propers to read them.';
        else if (rite === 'sarum' && r.mass) x.text = `${r.mass.title}. Open the Mass to read the Epistle and Gospel.`;
        else { const rd = st.readings[v.iso]; x.text = rd && rd !== 'loading' ? readingsSpeech(rd) : 'The Mass readings of the day. Open the readings to read or listen.'; }
      }
      if (s.type === 'silence') x.text = `${s.title}. ${s.text || 'Be still.'}`;
      if (s.type === 'oor') x.text = '';
      if (s.type === 'office') x.text = s.title;
      if (s.type === 'bvm') x.text = 'The Commemoration of Our Lady.';
      if (s.type === 'matins' || s.type === 'little') x.text = s.title + '.';
      if (s.type === 'byzpsalms') {
        x.psalmBlocks = Hours.modernPsalm(s.psalms).map(p => ({
          number: p.n,
          verses: p.rows.map(row => row[2].replace(/\*/g, '')),
          repeatedVerses: s.repeatedVerses?.[p.n] ?? []
        }));
        x.text = x.psalmBlocks.flatMap(p => [...p.verses, ...p.repeatedVerses]).join(' ');
      }
      if (s.type === 'hourlink') x.text = `${s.title}. Open the full office to pray the psalms.`;
      if (s.type === 'prayer') { x.body = s.text; x.text = `${s.title}. ${s.text}`; }
      out.push(x);
    }
    return out;
  }
  const HOURLINKS = {
    roman: { lauds: ['Universalis', 'https://universalis.com/'], vespers: ['Universalis', 'https://universalis.com/'], compline: ['Universalis', 'https://universalis.com/'], any: ['Divine Office (audio & text)', 'https://divineoffice.org/'] },
    byz: { orthros: ['Horologion · MCI', 'https://mci.archpitt.org/liturgy/Horologion.html'], vespers: ['Horologion · MCI', 'https://mci.archpitt.org/liturgy/Horologion.html'], hours: ['Horologion · MCI', 'https://mci.archpitt.org/liturgy/Horologion.html'], compline: ['Horologion · MCI', 'https://mci.archpitt.org/liturgy/Horologion.html'], midnight: ['Horologion · MCI', 'https://mci.archpitt.org/liturgy/Horologion.html'], any: ['Horologion · MCI', 'https://mci.archpitt.org/liturgy/Horologion.html'] },
    sarum: { any: ['Breviary Offices — Sarum hours in English (1880)', 'https://commons.ptsem.edu/id/breviaryofficesf00cath'], more: [['Sarum Office with chant, English edition', 'https://www.sarum-chant.ca/'], ['Lesser Hours of the Sarum Breviary', 'https://archive.org/details/lesserhoursofsar00cathuoft']] }
  };
  function linksHTML(rite, hour) {
    if(rite==='byz')return ByzantineOffice.plan(kindOf(rite),S.byzChurch,st.date,dayInfo(st.date).byz.pascha).sources.map(([label,url])=>`<a class="btn sm" target="_blank" rel="noopener" href="${esc(url)}">${esc(label)}</a>`).join('');
    const m = HOURLINKS[rite], a = m[hour] || m.any, b = m.any;
    let h = `<a class="btn sm" target="_blank" rel="noopener" href="${a[1]}">${esc(a[0])}</a>`;
    if (b[1] !== a[1]) h += `<a class="btn sm" target="_blank" rel="noopener" href="${b[1]}">${esc(b[0])}</a>`;
    for (const [t, u] of (m.more || [])) h += `<a class="btn sm" target="_blank" rel="noopener" href="${u}">${esc(t)}</a>`;
    return h;
  }

  function pentecostVigilHTML(iso) {
    if (iso !== PENTECOST_VIGIL_DATE) return '';
    const source = 'https://bible.usccb.org/bible/readings/051627-';
    return `<details class="roman-pentecost-vigil" style="margin:8px 0 12px">
      <summary>Saturday evening: Pentecost Vigil</summary>
      <p class="muted">Choose the form used at your parish. These references are separate from Saturday morning’s readings and audio. Open the USCCB pages for the full text, or choose the Vigil in your saved Missal for the Mass prayers.</p>
      <h3>Vigil Mass</h3>
      <p>One Old Testament reading: Genesis 11:1–9, Exodus 19:3–8a, 16–20b, Ezekiel 37:1–14, or Joel 3:1–5.</p>
      <p><a class="btn sm" target="_blank" rel="noopener" href="${source}Vigil.cfm">Read the Vigil Mass on USCCB</a></p>
      <h3>Extended Vigil</h3>
      <ol>
        <li>Genesis 11:1–9 · Psalm 33:10–11, 12–13, 14–15</li>
        <li>Exodus 19:3–8a, 16–20b · Daniel 3:52–56 or Psalm 19:8–11</li>
        <li>Ezekiel 37:1–14 · Psalm 107:2–3, 4–5, 6–7, 8–9</li>
        <li>Joel 3:1–5 · Psalm 104</li>
      </ol>
      <p><a class="btn sm" target="_blank" rel="noopener" href="${source}Extended.cfm">Read the Extended Vigil on USCCB</a></p>
      <p class="muted">Both forms: Romans 8:22–27 and John 7:37–39. U.S. Lectionary 62.</p>
    </details>`;
  }

  function peterPaulVigilHTML(iso) {
    if (iso !== IRENAEUS_DAY_2027) return '';
    return `<details class="roman-peter-paul-vigil" style="margin:8px 0 12px">
      <summary>Monday evening: Saints Peter and Paul Vigil</summary>
      <p class="muted">These are separate from the daytime readings and recording. U.S. Lectionary 590.</p>
      <p>Acts 3:1–10 · Psalm 19:2–3, 4–5 · Galatians 1:11–20 · John 21:17 (Alleluia) · John 21:15–19</p>
      <p><a class="btn sm" target="_blank" rel="noopener" href="https://bible.usccb.org/bible/readings/062927-Vigil.cfm">Read the Vigil Mass on USCCB</a></p>
    </details>`;
  }

  function christmasMassControls(iso) {
    const forms = CHRISTMAS_MASS_FORMS[iso];
    if (!forms) return '';
    const options = [['default', forms.defaultLabel], ...Object.entries(forms.alternatives).map(([form, mass]) => [form, mass.label])];
    const buttons = options.map(([form, label]) => {
      const selected = st.christmasMassForm === form;
      return `<button type="button" class="${selected ? 'on' : ''}" aria-pressed="${selected}" data-act="christmasMassForm" data-v="${form}">${label}</button>`;
    });
    const groupLabel = isChristmasEveMass(iso) ? 'December 24 Mass form' : 'Christmas Mass form';
    return `<div class="seg" role="group" aria-label="${groupLabel}" data-christmas-mass-forms>${buttons.join('')}</div>`;
  }

  function viewReadings() {
    const v = dayInfo(st.date); loadReadings(st.date);
    const rr = st.readRite === 'byz' ? 'byz' : st.readRite === 'sarum' ? 'sarum' : 'roman';
    const b = (k, t) => `<button data-act="rr" data-v="${k}" class="${rr === k ? 'on' : ''}">${t}</button>`;
    const body = rr === 'byz' ? byzReadingsHTML(v) : rr === 'sarum' ? sarumMassHTML(v) : pentecostVigilHTML(st.date) + peterPaulVigilHTML(st.date) +
      (st.date === PENTECOST_VIGIL_DATE ? '<h3>Saturday morning</h3>' : '') + christmasMassControls(st.date) + romanReadingsHTML(st.date);
    return `<section class="card"><div class="office-card-eyebrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.5C9 4.5 6 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-3-.5-6-.5-9 1.5zM12 6.5v13"/></svg><span>Today’s Readings</span></div><div class="seg">${b('roman', 'Roman')}${b('byz', 'Byzantine')}${b('sarum', 'Traditional')}</div>${body}</section>`;
  }
  function updateRomanReadingsView(iso) {
    // The dated feed can update the default form without disturbing an alternate.
    if (christmasAlternate(iso, st.christmasMassForm)) return;
    const mass = document.querySelector('#app [data-inline-mass-readings]');
    if (mass?.dataset.inlineMassReadings === iso) {
      // Leave the private Missal preview, selected Eucharistic Prayer and
      // management controls in place when the public readings arrive.
      mass.querySelector('.roman-readings-title').innerHTML = romanReadingsTitleHTML(st.readings[iso]);
      mass.querySelector('.roman-readings-content').innerHTML = romanReadingsContentHTML(iso, st.readings[iso], false);
      return;
    }
    const panel = document.querySelector('#app [data-roman-readings-date]');
    if (panel?.dataset.romanReadingsDate !== iso) return;
    if (!panel.querySelector('.readings-audio-player')) { render(); return; }
    // Replace the text around the iframe without detaching its playback context.
    const r = st.readings[iso];
    panel.querySelector('.roman-readings-title').innerHTML = romanReadingsTitleHTML(r);
    panel.querySelector('.roman-readings-content').innerHTML = romanReadingsContentHTML(iso, r);
  }
  // Supplemental daily parts are kept separate by sui iuris church and date.
  // Any part successfully placed in the document must not be repeated below.
  function hydrateByzantinePropers(iso,church){
    LiturgyDocument.loadRecord(church,iso).then(entry=>{
      const target=document.querySelector('.byz-daily-propers[data-iso="'+iso+'"][data-church="'+church+'"]');
      const owner=document.querySelector('.liturgical-text');
      if(!target||!owner||!entry||st.date!==iso||S.byzLiturgyChurch!==church)return;
      target.replaceChildren();
      const placed=(owner.dataset.placedDaily||'').split(',');
      for(const [key,label] of Object.entries(LiturgyDocument.labels)){
        if(placed.includes(key))continue;
        const lines=LiturgicalFormat.properPrayerLines(entry.groups?.[key]);
        if(!lines.length)continue;
        const part=document.createElement('section');
        part.className='byz-proper-group';part.dataset.proper=key;
        const heading=document.createElement('h3');heading.textContent=LiturgyDocument.properLabel(key,entry.groups?.[key]);part.append(heading);
        for(const raw of lines){
          if(typeof raw!=='string'||!raw.trim())continue;
          const p=document.createElement('p');
          p.textContent=LiturgyDocument.displayLine(raw);
          part.append(p);
        }
        target.append(part);
      }
    });
  }
  // The appointed variable prayers belong to the selected church's dated
  // calendar. Keep them distinct from the ordinary service text stored
  // privately on the phone. Never substitute another church's propers.
  // Keep optional dated information after the prayer, not in its opening.
  function byzLiturgyDailyChanges(iso,church,day,service){
    const melkite=church==='melkite',dated=melkite?Melkite.entry(iso):Edmonton.entry(iso);
    const readingDay=dated?byzDay(iso,church):null;
    const readingNote=melkite?Melkite.typicon(iso)?.readingNote:readingDay?.sourceWarning;
    const refs=(readingDay?.sets||[]).flatMap(group=>group.r||[]).filter(pair=>
      /^(?:Epistle|Gospel|Apostle)$/i.test(pair[0]));
    const source=melkite?'https://melkite.org/liturgical-resources':
      (dated?.source||'https://eeparchy.com/calendar');
    const sourceName=melkite?'Melkite calendar and propers':'Ukrainian calendar and propers';
    const items=refs.map(([label,ref])=>'<div class="reading-heading">'+
      '<span class="reading-label">'+esc(label)+'</span>'+
      '<span class="reading-reference">'+esc(ref)+'</span></div>').join('');
    // A dated source can contain hymn text even when no Divine Liturgy is
    // appointed. Do not offer those hymns as an appointed service on
    // aliturgical or source-conflict days.
    const appointment=dated&&service.id==='chrysostom'&&service.verification!=='source-conflict';
    if(appointment)hydrateByzantinePropers(iso,church);
    const dailyHymns=appointment?'<div class="byz-daily-propers" data-iso="'+esc(iso)+'" data-church="'+esc(church)+'"></div>':'';
    const caution=service.verification==='source-conflict'
      ?'<p class="muted">'+esc(service.sourceDiscrepancy||(melkite&&iso==='2026-12-24'
        ?'Newton appoints Vesperal St. Basil, not a morning Liturgy; the December typicon also names Chrysostom. Confirm local directions.'
        :'Service appointment needs confirmation with the eparchy.'))+'</p>'
      :service.sourceDiscrepancy?'<p class="muted">'+esc(service.sourceDiscrepancy)+'</p>'
      :!dated?'<p class="muted">Daily appointments are not verified for this date.</p>':'';
    return '<details class="byz-liturgy-variations">'+
      '<summary>Readings &amp; propers'+(day.tone?' · Tone '+Number(day.tone):'')+'</summary>'+
      dailyHymns+
      (items||'<p class="muted">Daily reading references are unavailable.</p>')+
      (readingNote?'<p class="muted byz-reading-note">'+esc(readingNote)+'</p>':'')+
      caution+
      '<a class="btn sm" target="_blank" rel="noopener noreferrer" href="'+esc(source)+'">'+
      esc(sourceName)+'</a>'+
      (melkite?melkiteReferenceLink(iso):'')+
      (service.detailSource?'<a class="btn sm" target="_blank" rel="noopener noreferrer" href="'+
        esc(service.detailSource)+'">'+esc(service.detailSourceLabel||'Source service order')+'</a>':'')+'</details>';
  }
  function inlineRomanMassReadings(iso, goodFriday=false) {
    const label = christmasFormLabel(iso, st.christmasMassForm);
    const form = iso === PENTECOST_VIGIL_DATE ? ' · Saturday morning' : label ? ` · <span data-christmas-mass-label>${label}</span>` : '';
    return `<details class="mass-inline-readings" data-inline-mass-readings="${esc(iso)}"><summary>${goodFriday?'Read the appointed readings':'Read the day’s Mass readings'}${form}</summary>${christmasMassControls(iso)}${romanReadingsHTML(iso, false)}</details>`;
  }
  function romanMassPropersLink(day, settings) {
    // Both U.S. Ascension choices use Sunday Epiphany and Corpus Christi.
    const usCalendar = settings.epiphany === 'sunday' && settings.corpus === 'sunday'
      && ['thursday', 'sunday'].includes(settings.ascension);
    // The revised U.S. formulary was confirmed before the July 2023 memorial.
    if (!usCalendar || day.kind !== 'M' || day.title !== 'Saint Kateri Tekakwitha, Virgin'
        || day.date < '2023-07-14' || !day.date.endsWith('-07-14')) return '';
    return '<div class="row"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="https://www.usccb.org/resources/st-kateri-tekakwitha-expanded-formulary-ENG.pdf">Official Mass propers (USCCB PDF)</a></div>';
  }
  function viewLiturgy() {
    const v=dayInfo(st.date);loadReadings(st.date);
    const byzantine=st.liturgyView==='byz';
    const service=LiturgySchedule.service(st.date,S.byzLiturgyChurch);
    const day=byzantine?L.byzantine(P(st.date),{...S,byzChurch:S.byzLiturgyChurch}):v.roman;
    const goodFriday=!byzantine&&day.title==='Good Friday of the Passion of the Lord';
    const manualAvailable=byzantine&&service.id==='unknown'&&service.verification==='unavailable';
    const choice=manualAvailable&&st.manualBook?.date===st.date&&st.manualBook?.church===S.byzLiturgyChurch?st.manualBook.id:'';
    const serviceId=choice||service.id;
    const bookId=byzantine&&['chrysostom','basil','presanctified'].includes(serviceId)&&S.byzLiturgyChurch==='melkite'?'melkite-'+serviceId:byzantine?serviceId:'roman';
    const reader=choice||!manualAvailable?LiturgicalText.card(bookId,{church:S.byzLiturgyChurch,date:st.date,dayTitle:day.title,dayRank:day.rank,daySeason:byzantine?'':day.season,manual:!!choice,massAppointed:!goodFriday}):'';
    const manualBooks=manualAvailable?`<details class="manual-service-books" ${choice?'open':''}><summary>Open a saved service book</summary><p class="muted">The service for this date has not been verified. Choose a book to read; this does not identify the appointed service.</p><div class="row" role="group" aria-label="Choose a service book">${[['chrysostom','St. John Chrysostom'],['basil','St. Basil'],['presanctified','Presanctified Gifts']].map(([id,label])=>`<button type="button" class="btn sm" data-act="manualBook" data-v="${id}" aria-pressed="${choice===id}">${label}</button>`).join('')}</div></details>`:'';
    return `<div class="seg" aria-label="Liturgy type"><button data-act="liturgyview" data-v="mass" class="${byzantine?'':'on'}">${v.roman.title==='Good Friday of the Passion of the Lord'?'Roman Liturgy':'Roman Mass'}</button><button data-act="liturgyview" data-v="byz" class="${byzantine?'on':''}">Divine Liturgy</button></div>
    <section class="card simple-liturgy">
      <h2 class="simple-liturgy-title">${esc(day.title)}</h2>
      ${byzantine?`<p class="service-summary"><strong>${esc(service.title)}</strong></p>`:goodFriday?'<p class="service-summary"><strong>Celebration of the Lord’s Passion</strong></p><p class="muted">No Mass is celebrated on Good Friday.</p>':''}
      ${manualBooks}
      ${byzantine?'':pentecostVigilHTML(st.date)+peterPaulVigilHTML(st.date)}
      ${reader}
      ${byzantine?byzLiturgyDailyChanges(st.date,S.byzLiturgyChurch,day,service):inlineRomanMassReadings(st.date,goodFriday)}
      <button class="btn sm" data-act="goReadings" data-v="${byzantine?'byz':'roman'}">Open the day’s readings</button>
      ${byzantine?'':romanMassPropersLink(day,S)}
    </section>`;
  }
  function romanNightHTML() {
    // Modern Roman Night Prayer's ordinary weekday psalm assignments (Vulgate numbering).
    // Psalms/readings remain Douay–Rheims; prayer sections use ICEL / ICET wording.
    const RT=self.RomanOfficeTexts;
    const days = [
      {refs:['90'],note:'Sunday night after Evening Prayer II',reading:'Revelation 22:4–5',verse:'And they shall see his face: and his name shall be on their foreheads. And night shall be no more; and they shall not need the light of the lamp, nor the light of the sun, because the Lord God shall enlighten them, and they shall reign for ever and ever.'},
      {refs:['85'],note:'Monday',reading:'1 Thessalonians 5:9–10',verse:'For God hath not appointed us unto wrath, but unto the purchasing of salvation by our Lord Jesus Christ, who died for us: that, whether we watch or sleep, we may live together with him.'},
      {refs:['142(1-11)'],note:'Tuesday',reading:'1 Peter 5:8–9a',verse:'Be sober and watch: because your adversary the devil, as a roaring lion, goeth about seeking whom he may devour. Whom resist ye, strong in faith.'},
      {refs:['30(2-6)','129'],note:'Wednesday',reading:'Ephesians 4:26–27',verse:'Be angry, and sin not. Let not the sun go down upon your anger. Give not place to the devil.'},
      {refs:['15'],note:'Thursday',reading:'1 Thessalonians 5:23',verse:'And may the God of peace himself sanctify you in all things; that your whole spirit, and soul, and body may be preserved blameless in the coming of our Lord Jesus Christ.'},
      {refs:['87'],note:'Friday',reading:'Jeremiah 14:9a',verse:'But thou, O Lord, art among us, and thy name is called upon by us: forsake us not.'},
      {refs:['4','133'],note:'Saturday night after Evening Prayer I',reading:'Deuteronomy 6:4–7',verse:'Hear, O Israel, the Lord our God is one Lord. Thou shalt love the Lord thy God with thy whole heart, and with thy whole soul, and with thy whole strength. And these words which I command thee this day, shall be in thy heart: And thou shalt tell them to thy children, and thou shalt meditate upon them sitting in thy house, and walking on thy journey, sleeping and rising.'}
    ];
    const plan=Hours.romanNightPlan(L,P(st.date),S);
    const dow=plan.index, chosen=days[dow], official=RT.night(plan);
    // First Vespers can belong to tomorrow's Sunday or solemnity. Explain
    // the apparent date mismatch without adding another calendar card.
    const holySaturday=plan.kind==='holy-saturday';
    const triduumTitle=({'holy-thursday':'Holy Thursday','good-friday':'Good Friday','holy-saturday':'Holy Saturday'})[plan.kind];
    const vespersContext=plan.kind==='christmas-octave'
      ? 'Night Prayer · Christmas octave (Sunday form)'
      : /-(?:i|ii)$/.test(plan.kind)
      ? 'Night Prayer after '+(plan.kind.endsWith('-i')?'First':'Second')+' Vespers · '+esc(plan.observance)
      : '';
    const psalms=chosen.refs.map((ref,index)=>{
      let num=ref;
      const selection=Hours.modernPsalm(num)[0];
      const verses=selection?.rows;
      num=selection?.n||num;
      if(!verses)return `<div class="sec"><b>Psalm ${esc(num)} (Vulgate)</b><p class="muted">Text not available in Ora's current psalter.</p></div>`;
      const label=({90:91,85:86,142:143,30:31,129:130,15:16,87:88,4:4,133:134})[num]||num;
      const refrain=official.antiphons[index];
      return `<div class="sec"><b>Psalm ${label} · Douay–Rheims</b><p class="ant"><i>Ant.</i> ${esc(refrain)}</p><p class="tx">${verses.map(row=>esc(row[2]).replace(/\s*\*\s*/g,' ')).join('<br>')}</p><p>${esc(RT.ordinary.gloria).replace(/\n/g,'<br>')}</p><p class="ant"><i>Ant.</i> ${esc(refrain)}</p></div>`;
    }).join('');
    return `
      ${vespersContext?'<p class="roman-office-heading muted" style="font-size:.82rem">'+vespersContext+'</p>':''}
      ${triduumTitle?'<p class="roman-office-heading muted"><b>Night Prayer for '+triduumTitle+'</b>'+(holySaturday?'<br>Pray this Hour only if you do not attend the Easter Vigil.':'')+'</p>':''}
      <div class="sec"><b>Opening</b>${RT.vr(RT.ordinary.opening)}${RT.vr(RT.ordinary.gloria+(plan.alleluia?' Alleluia.':''))}</div><details class="sec"><summary>Examination of conscience</summary><p>Recall the day before God in silence, giving thanks and asking forgiveness.</p></details>
      <div class="sec"><b>Hymn · historical English — Before the Ending of the Day (Neale, 1852)</b><p>Before the ending of the day,<br>Creator of the world, we pray<br>That with Thy wonted favor, Thou<br>Wouldst be our guard and keeper now.</p><p>From all ill dreams defend our sight,<br>From fears and terrors of the night;<br>Withhold from us our ghostly foe,<br>That spot of sin we may not know.</p><p>O Father, that we ask be done,<br>Through Jesus Christ, Thine only Son;<br>Who, with the Holy Ghost and Thee,<br>Doth live and reign eternally. Amen.</p></div>
      ${psalms}
      <div class="sec"><b>Short reading · ${esc(chosen.reading)} · Douay–Rheims</b><p>${esc(chosen.verse)}</p></div>${official.responseAntiphon?'<div class="sec"><b>Antiphon after the reading</b>'+RT.html(official.responseAntiphon)+'</div>':'<div class="sec"><b>Responsory</b>'+RT.vr(official.responsory)+'</div>'}
      <div class="sec"><b>Canticle of Simeon (Nunc Dimittis)</b><p class="ant"><i>Ant.</i> ${esc(official.gospelAntiphon)}</p>${RT.html(RT.ordinary.nuncDimittis)}${RT.html(RT.ordinary.gloria)}<p class="ant"><i>Ant.</i> ${esc(official.gospelAntiphon)}</p></div>
      <div class="sec"><b>Concluding prayer</b>${RT.html(official.collect)}</div><div class="sec"><b>Blessing</b>${RT.html(RT.ordinary.nightBlessing)}</div><div class="sec"><b>${plan.easter?'Regina Caeli':'Salve Regina'}</b><p>${plan.easter?'Queen of heaven, rejoice, alleluia. For he whom thou didst merit to bear, alleluia, hath risen as he said, alleluia. Pray for us to God, alleluia.':'Hail, holy Queen, Mother of mercy, our life, our sweetness, and our hope. To thee do we cry, poor banished children of Eve; to thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us; and after this our exile, show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary.'}</p></div>${RT.acknowledgment()}`;
  }
  // Hide editorial notices from daily Roman Office without editing prayers.
  function officePrayerMarkup(markup, firstHour=false) {
    const container=document.createElement('div');
    container.innerHTML=markup;
    // GILH 34-35, 41: when Lauds begins the day's Office, the invitatory
    // verse replaces the ordinary opening. Before Lauds its psalm and
    // antiphon may be omitted; do not invent an unverified seasonal text.
    if(firstHour){
      const opening=container.querySelector('.sec');
      if(opening?.querySelector('b')?.textContent.trim()==='Opening')
        opening.innerHTML='<b>Invitatory verse (psalm omitted)</b>'+self.RomanOfficeTexts.vr('Lord, open my lips.\n— And my mouth will proclaim your praise.');
    }
    const psalmodyHeading = Array.from(container.querySelectorAll('.sec > b'))
      .find(heading => heading.textContent === 'Psalmody');
    if (psalmodyHeading) {
      const credit = document.createElement('p');
      credit.className = 'muted roman-reading-credit roman-psalmody-credit';
      credit.textContent = container.querySelector('.roman-canticle-alternative')
        ? 'Psalms · Douay–Rheims' : 'Psalms and biblical canticles · Douay–Rheims';
      psalmodyHeading.after(credit);
    }
    for(const paragraph of container.querySelectorAll('p')){
      const text=(paragraph.textContent||'').replace(/\s+/g,' ').trim();
      if((/modern four.week psalter|each psalm.s antiphon is its own opening verse|current books. antiphons, readings and intercessions/i.test(text)
        && /Douay|copyright|Vulgate|traditional ones/i.test(text))
        || /^(?:source note|editorial note):/i.test(text))paragraph.remove();
    }
    // The source marks pauses for chanting with bare asterisks. In Ora's
    // reading view, hide only these display marks; leave the source intact.
    const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
    const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
    for(const node of nodes)node.nodeValue=node.nodeValue.replace(/\s*\*\s*/g,' ');
    return container.innerHTML;
  }
  function officeHourLabel(which,rite) {
    if(rite==='roman')return {L:'Morning Prayer',V:'Evening Prayer',C:'Night Prayer',O:'Office of Readings'}[which]||'Prayer text';
    return 'Prayer text';
  }
  function viewPray() {
    const v = dayInfo(st.date); loadReadings(st.date);
    const rite = S.rite, kind = kindOf(rite), matins = edmontonMatinsFor(rite, kind, v.iso);
    const steps = stepsFor(rite, kind, v, matins);
    const inlinePsalms = rite === 'byz' && kind === 'morning' && S.byzChurch === 'ukrainian';
    let h = `<section class="card divine-office-card"><div class="office-card-eyebrow"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21V11l2-5c.5-1.2 2-1 2 .4V14M16 21V11l-2-5c-.5-1.2-2-1-2 .4V14M8 15l-2-3c-.7-1.1-2.3-.4-1.8.8L8 21M16 15l2-3c.7-1.1 2.3-.4 1.8.8L16 21M12 14v7"/></svg><span>Today’s Prayers</span></div><div class="seg prayer-major" role="group" aria-label="Prayer tradition">${Object.keys(RITES).map(k => `<button data-act="rite" data-v="${k}" class="${rite === k ? 'on' : ''}">${k === 'roman' ? 'Roman' : k === 'byz' ? 'Byzantine' : 'Traditional'}</button>`).join('')}</div>
      ${rite === 'sarum' ? `<div class="seg hrs prayer-minor" role="group" aria-label="Prayer hour">${SHOURS.map(([k, n]) => `<button data-act="shour" data-v="${k}" class="${st.shour === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : `<div class="seg prayer-minor" role="group" aria-label="Prayer hour"><button data-act="kind" data-v="morning" class="${st.kind === 'morning' ? 'on' : ''}">${rite === 'byz' ? 'Orthros' : 'Lauds'}</button> <button data-act="kind" data-v="evening" class="${st.kind === 'evening' ? 'on' : ''}">${rite === 'byz' ? 'Vespers' : 'Vespers'}</button><button data-act="kind" data-v="night" class="${st.kind === 'night' ? 'on' : ''}">${rite === 'byz' ? 'Compline' : 'Compline'}</button></div>`}`;
    if (rite === 'roman') {
      const officeName = {morning:'Lauds',evening:'Vespers',night:'Compline'}[st.kind] || 'Lauds';
      const audioName = {morning:'Morning Prayer',evening:'Evening Prayer',night:'Night Prayer'}[st.kind] || 'Morning Prayer';
      const rubric=kind==='evening'?self.RomanOffice?.eveningPrayerRubric?.(L,P(st.date)):'';
      h += `<div class="roman-office-player"><h3>${esc(officeName)}</h3>${rubric?`<p class="roman-office-rubric muted">${esc(rubric)}</p>`:''}${doSlot(st.date,audioName)}</div>`;
    }
    if (rite === 'byz') h += `<h3 class="prayer-rite-title">${{morning:'Orthros',evening:'Vespers',night:'Compline'}[kindOf(rite)]}</h3>`;
    if(matins){
      h += `<div class="byz-office-guide"><p>Ukrainian Catholic · Edmonton</p><p>${esc(matins.title)} · Reader’s selections</p>${matins.coverage ? `<details><summary>About this reader’s order</summary><p>${esc(matins.coverage)}</p></details>` : ''}<p><a href="${esc(matins.source)}" target="_blank" rel="noopener noreferrer">${esc(matins.sourceName)}</a></p></div>`;
    }else if(rite==='byz'){
      const plan=ByzantineOffice.plan(kindOf(rite),S.byzChurch,v.iso,v.byz.pascha);
      h+=`<div class="byz-office-guide"><p>${esc(plan.church)} · Prayer companion</p>${LiturgySchedule.paschalBasis(P(v.iso).getUTCFullYear(),S.byzChurch)?'':'<p class="muted byz-unverified-pascha">The seasonal prayer order uses a calculated Gregorian Pascha; this church’s calendar for the year has not yet been verified.</p>'}${kindOf(rite)==='morning'&&S.byzChurch==='melkite'&&Melkite.typicon(v.iso)?.orthrosGospel?`<p>Appointed Orthros Gospel${Melkite.typicon(v.iso).orthrosNumber?' '+Melkite.typicon(v.iso).orthrosNumber:''}: ${esc(Melkite.typicon(v.iso).orthrosGospel)} · November 2026 monthly typicon.</p>`:''}${plan.brightWeek?'<p>Bright Week: use the Paschal order in your church’s service book. The ordinary psalm selections and fixed Compline additions are omitted here.</p>':''}<details><summary>Order of the full office</summary><p>The prayers below are selections for personal prayer, with clergy litanies omitted. Historical fixed prayers and Resurrection troparia use Shann’s English translation (1891). The full office also includes the appointed hymns and daily propers.</p>${kindOf(rite)==='night'?'<p>The fixed additions use Shann’s public-domain English translation (1891), including the prayers to the Mother of God and before sleep. Follow your church’s service book for the canon, kontakion, seasonal variations, final petitions and forgiveness.</p>':''}<ol>${plan.outlines.map(line=>`<li>${esc(line)}</li>`).join('')}</ol><p>Psalm numbers follow the Septuagint. ${esc(plan.note)}</p>${plan.brightWeek?'<p>During Bright Week, use the Paschal order; this ordinary outline does not apply.</p>':''}<p>The liturgical day begins with Vespers. The full daily cycle also includes the Midnight Office and First, Third, Sixth and Ninth Hours (traditionally about 6 am, 9 am, noon and 3 pm). Parish service times vary.</p><div class="row">${linksHTML('byz','any')}</div></details></div>`;
    }
    if (rite === 'sarum') h += '<h3 class="prayer-rite-title">'+esc(((SHOURS.find(([k]) => k === st.shour) || SHOURS[0])[1] === 'Little Hrs') ? 'Little Hours' : (SHOURS.find(([k]) => k === st.shour) || SHOURS[0])[1])+'</h3>';
    if (rite === 'roman') h += `<div class="step prayer-opening"><div class="t">Sign of the Cross</div><div class="tx">${esc(C.TEXTS.cross)}</div></div>`;
    if (hasTTS) h += '<div class="row" style="margin:0 0 14px"><button class="btn fill" data-act="play">▶ Play session aloud</button></div>';
    steps.forEach((s, i) => {
      h += `<div class="step ${st.active === i ? 'on' : ''}" id="st${i}">${["office","oor","matins"].includes(s.type) ? "" : `<div class="t">${esc(s.title)}</div>`}`;
      if (s.type === 'prayer') h += `${s.credit ? `<p class="muted roman-reading-credit">${esc(s.credit)}</p>` : ''}<div class="tx">${esc(s.body)}</div>${speakBtn(s.text)}`;
      else if (s.type === 'byzpsalms') {
        const psalms = `<p class="muted roman-reading-credit">Douay–Rheims · Septuagint numbering · personal prayer</p>${s.psalmBlocks.map(p => {
          const verses = p.verses.map(esc).join('<br>');
          const repeat = p.repeatedVerses.length ? `<br><br><span class="byz-repeated-verses">${p.repeatedVerses.map(esc).join('<br>')}</span>` : '';
          return `<p class="t">Psalm ${esc(p.number)}</p><div class="tx">${verses}${repeat}</div>`;
        }).join('')}`;
        h += inlinePsalms ? `<div class="byz-fixed-psalms">${psalms}</div>`
          : `<details class="byz-fixed-psalms"><summary>Read the psalms</summary>${psalms}</details>`;
      }
      else if (s.type === 'matinsgap') h += `<p class="muted byz-matins-gap">${esc(s.notice)}</p>`;
      else if (s.type === 'calendar') h += `<div class="tx">${esc(s.head)}</div><div class="muted">${esc(s.sub)}</div>`;
      else if (s.type === 'quote') h += `<div class="quote">“${esc(s.q.t)}”<small>${esc(s.q.s)} · ${esc(s.q.w)}</small></div>`;
      else if (s.type === 'art') h += artHTML(s.a);
      else if (s.type === 'readings') h += (rite === 'byz' ? byzReadingsHTML(v) : rite === 'sarum' ? sarumMassHTML(v) : romanReadingsHTML(st.date));
      else if (s.type === 'office' && rite === 'roman' && (!window.Hours || !self.RomanOfficeTexts)) {
        h += '<div class="roman-office-unavailable" role="status"><p>The Roman Office text library did not load. Reconnect and reopen Ora. Your saved books and bookmarks are not affected.</p><p>Use your breviary or the recording if available.</p></div>'+ '<div class="row">'+linksHTML('roman',s.hour)+'</div>';
      }
      else if (s.type === 'office') h += window.Hours
        ? (rite === 'roman'
            ? (s.which === 'C' ? romanNightHTML() : officePrayerMarkup(Hours.modern(L, P(st.date), s.which, S),s.which==='L'))
            : rite === 'sarum'
              ? (Hours.sarum && Hours.sarum(L, P(st.date), s.which, window.Sarum) || '<p class="muted">This Sarum office is unavailable for this date.</p>')
              : Hours.hour(L, P(st.date), s.which))
          + (rite === 'roman' ? `<div class="row">${linksHTML('roman', s.hour)}</div>` : '')
        : '';
      else if (s.type === 'matins') h += Hours.sarumMatins
        ? `<div class="matins-slot" data-d="${esc(st.date)}"><p class="muted" style="font-size:.8rem">Loading Matins…</p></div>`
        : '';
      else if (s.type === 'little') h += `<div class="muted" style="font-size:.82rem">Prime at about 6, Terce at 9, Sext at noon, None at 3. Open each hour to pray it.</div>${[['P', 'Prime'], ['T', 'Terce'], ['S', 'Sext'], ['N', 'None']].map(([w, n]) => `<details style="margin:4px 0"><summary class="muted">${n}</summary>${Hours.sarum(L, P(st.date), w, window.Sarum) || ''}</details>`).join('')}`;
      else if (s.type === 'sarumhours') h += `<div class="muted" style="font-size:.82rem">Matins at night; Prime, Terce, Sext and None at about 6, 9, noon and 3.</div>${Hours.sarumMatins ? `<details class="matins-d" style="margin:4px 0"><summary class="muted">Matins</summary><div class="matins-slot" data-d="${esc(st.date)}"><p class="muted" style="font-size:.8rem">Loading Matins… (the first time, Ora downloads the Matins texts, about 3.6 MB; after that they work offline).</p></div></details>` : ''}${[['P', 'Prime'], ['T', 'Terce'], ['S', 'Sext'], ['N', 'None']].map(([w, n]) => `<details style="margin:4px 0"><summary class="muted">${n}</summary>${Hours.sarum(L, P(st.date), w, window.Sarum) || ''}</details>`).join('')}`;
      else if (s.type === 'bvm') h += `<div class="muted" style="font-size:.82rem">A short office of Mary, said on free days, chiefly Saturdays. Optional.</div>${s.hrs.map(([w, n]) => `<details style="margin:4px 0"><summary class="muted">${n}</summary>${Hours.sarumBVM(L, P(st.date), w, window.Sarum) || ''}</details>`).join('')}`;
      else if (s.type === 'hourlink') h += rite==='byz'?`<details class="byz-propers-source"><summary>Read the appointed texts</summary><div class="row">${linksHTML(rite,s.hour)}</div></details>`:`<div class="row">${linksHTML(rite, s.hour)}</div>`;
      else if (s.type === 'silence') h += `<div class="tx">${esc(s.text || 'Be still before God.')}</div><div class="timer" id="tm${i}">${Math.floor(s.seconds / 60)}:${pad(s.seconds % 60)}</div><button class="btn sm" data-act="timer" data-i="${i}" data-s="${s.seconds}">Start timer</button>`;
      h += '</div>';
    });
    return h + '</section>';
  }

  const QS = 'font-family:var(--serif);font-size:1.05rem;line-height:1.55;margin:.3em 0';
  function justiceIcon(kind) {
    const paths = {
      scales:'<path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7h6L5 7zm14 0-3 7h6l-3-7z"/>',
      leaf:'<path d="M20 4C10 4 4 8 4 15c0 3 2 5 5 5 7 0 11-6 11-16zM5 19c3-5 7-8 12-10"/>',
      quote:'<path d="M4 6h6v7H6c0 3 1 4 3 5l-2 2c-3-2-4-4-4-7V6zm11 0h6v7h-4c0 3 1 4 3 5l-2 2c-3-2-4-4-4-7V6z"/>',
      quill:'<path d="M4 21 19 6M7 18c-3-8 4-14 14-15-1 10-7 17-15 14M11 13l6 1M13 11l-1-6"/>',
      scroll:'<path d="M7 4h11a3 3 0 0 1 3 3v2h-5V7a3 3 0 0 0-6 0v10a3 3 0 0 1-6 0v-2h6M7 20h11a3 3 0 0 0 3-3v-2h-5M12 11h6M12 14h3"/>',
      archive:'<path d="M3 4h18v5H3zM5 9v12h14V9M9 13h6M10 16h4"/>',
      hands:'<path d="M3 14l4-4 4 4M21 14l-4-4-4 4M7 10V6m10 4V6M7 17c2 2 4 3 5 3s3-1 5-3M9 13l3 3 3-3"/>',
      flame:'<path d="M12 22c4.4 0 7-3.1 7-7.2 0-3.5-2.1-6.1-4.1-8.2.2 3-1 4.5-2 5.1C13 8.3 11.4 5.5 9 2c.2 4.3-4 7.5-4 12.8C5 18.9 7.7 22 12 22z"/>',
      heart:'<path d="M12 20s-9-5.7-9-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5.3-9 11-9 11z"/>'
    };
    return '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-justice-icon="'+kind+'" style="flex:none;color:var(--justice-accent,var(--gold))">'+(paths[kind]||paths.quote)+'</svg>';
  }
  function justiceCard(j) {
    return `<section class="card"><div class="lab">${justiceIcon("quote")}<span class="grow">${esc(j.tag === "Creation" ? "Care for creation" : j.tag)}</span></div><p style="${QS}">“${esc(j.text)}”</p><p class="muted" style="margin:.2em 0">${esc(j.who)}${j.note ? ' — ' + esc(j.note) : ''}${j.url ? ` · <a target="_blank" rel="noopener" href="${esc(j.url)}">full text</a>` : ''}</p></section>`;
  }
  function jRow(text, who, extra, url) {
    return `<div style="padding:10px 0;border-top:1px solid var(--line)"><p style="${QS}">“${esc(text)}”</p><p class="muted" style="margin:.2em 0;font-size:.85rem">${esc(who)}${url ? ` · <a target="_blank" rel="noopener" href="${esc(url)}">source</a>` : ''}</p>${extra ? `<p class="muted" style="margin:.2em 0;font-size:.76rem">${esc(extra)}</p>` : ''}</div>`;
  }
  function charitySaints(d) {
    const S = window.JUSTICE_SAINTS || []; if (!S.length) return '';
    const m = d.getUTCMonth() + 1, dd = d.getUTCDate(), today = S.filter(x => x.m === m && x.d === dd);
    if(!today.length)return '';
    return `<section class="card justice-charity"><div class="lab">${justiceIcon("heart")}<span class="grow">${today.length>1?'Saints':'Saint'} of charity · today</span></div>${today.map(x=>`<div class="charity-saint"><p style="font-family:var(--serif);font-size:1.1rem;margin:6px 0 2px"><b>${esc(x.name)}</b></p><p style="margin:0;font-family:var(--serif);font-size:1.05rem;line-height:1.55">${esc(x.why)}</p>${x.cal?`<p class="muted" style="font-size:.78rem;margin:5px 0">${esc(x.cal)}</p>`:''}</div>`).join('')}</section>`;
  }
  /* typographic quotes in text (not inside tags): "x" -> “x”, it's -> it’s */
  const curly = html => html.replace(/(^|>)([^<]+)/g, (m, a, t) => a + t
    .replace(/&quot;|"/g, '\u0001').replace(/&#39;|'/g, '\u0002')
    .replace(/(^|[\s(\[—–\-\/])\u0001/g, '$1“').replace(/\u0001/g, '”')
    .replace(/(^|[\s(\[—–\-\/“])\u0002/g, '$1‘').replace(/\u0002/g, '’'));
  function viewJustice() {
    const J = window.JUSTICE || [];
    if (!J.length) return '<p class="muted">No excerpts loaded.</p>';
    const daily = J.filter(j=>j.tag!=='Creation'), pool=daily.length?daily:J;
    const d = P(st.date), n = Math.floor(d.getTime() / 864e5), f = pool[((n % pool.length) + pool.length) % pool.length];
    const items = (feed && feed._justice && feed._justice.items) || [];
    const R = window.JUSTICE_RADICAL || [], T = window.JUSTICE_TEACH || [], S = window.JUSTICE_SAINTS || [];
    let h = '';
    // Today: one quotation and one short piece, so the material lasts across many days
    h += `<div class="justice-daily">${justiceCard(f)}</div>`;
    const creation = J.filter(j => j.tag === 'Creation');
    if (creation.length) {
      const e = creation[((n % creation.length) + creation.length) % creation.length];
      h += `<section class="card justice-ecology"><div class="lab">${justiceIcon("leaf")}<span class="grow">Care for Creation</span></div><p style="${QS}">“${esc(e.text)}”</p><p class="muted" style="font-size:.85rem">${esc(e.who)}${e.note ? ' · '+esc(e.note) : ''}${e.url ? ` · <a target="_blank" rel="noopener noreferrer" href="${esc(e.url)}">source</a>` : ''}</p></section>`;
    }
    const economic = J.filter(j => j !== f && j.tag !== 'Creation' && /poor|poverty|wealth|rich|wages|workers|labor|labour|property|goods|economic|money|possess|common good|distribution|destitute|hungry|hunger|deprive them|share in our/i.test(j.text));
    if (economic.length) {
      const e = economic[((n % economic.length) + economic.length) % economic.length];
      h += `<section class="card justice-economic"><div class="lab">${justiceIcon("scales")}<span class="grow">Economic Justice</span></div><p style="${QS}">“${esc(e.text)}”</p><p class="muted" style="font-size:.85rem">${esc(e.who)}${e.note ? ' · '+esc(e.note) : ''}${e.url ? ` · <a target="_blank" rel="noopener noreferrer" href="${esc(e.url)}">source</a>` : ''}</p></section>`;
    }

    if (R.length) {
      const x = R[((n % R.length) + R.length) % R.length];
      h += `<section class="card justice-voice"><div class="lab">${justiceIcon("flame")}<span class="grow">A radical voice · ${esc(x.who)}</span></div><p style="${QS}">“${esc(x.text)}”</p><p class="muted" style="margin:.2em 0;font-size:.85rem">${esc(x.src)}${x.url ? ` · <a target="_blank" rel="noopener" href="${esc(x.url)}">source</a>` : ''}</p><p class="muted" style="font-size:.78rem;margin:.3em 0 0">${esc(x.bio)}</p></section>`;
    }
    h += charitySaints(d);
    const readings = JusticeReadings.combine(items);
    // Saved parts stay together. Longer readings can be expanded in this card;
    // no continuation is scheduled for a later date.
    const dailyReadings = readings.filter(r=>r.complete);
    const kinds = [dailyReadings.length ? 'r' : 't', 't'], kind = kinds[((n % kinds.length) + kinds.length) % kinds.length], m3 = Math.floor(n / kinds.length);
    if (kind === 'r') {
      const c = dailyReadings[((m3 % dailyReadings.length) + dailyReadings.length) % dailyReadings.length];
      const para=p=>`<p style="${QS}">${esc(p)}</p>`;
      const passage=c.words>1200&&c.paras.length>1?para(c.paras[0])+`<details class="justice-reading-rest"><summary>Continue reading · the rest of this passage</summary>${c.paras.slice(1).map(para).join('')}</details>`:c.paras.map(para).join('');
      h += `<section class="card justice-reading"><div class="lab">${justiceIcon("scroll")}<span class="grow">Reading · ${esc(c.author)}</span></div>${passage}<p class="muted" style="font-size:.85rem">${esc(c.work)} · <a target="_blank" rel="noopener noreferrer" href="${esc(c.url)}">source</a></p></section>`;
    } else if (T.length) {
      const c = T[((m3 % T.length) + T.length) % T.length];
      h += `<section class="card justice-teaching"><div class="lab">${justiceIcon("quill")}<span class="grow">Teaching · ${esc(c.t)}</span></div><div class="justice-teaching-text" style="font-family:var(--serif);font-size:1.02rem;line-height:1.65">${c.h}</div></section>`;
    }

    // Library: complete pieces, with every saved reading part kept together.
    const tabs = [['teach', 'Teaching'], ['readings', 'Readings'], ['saints', 'Saints'], ['quotes', 'Quotations'], ['voices', 'Voices']];
    const jt = st.jtab || 'teach';
    let body = '';
    if (jt === 'teach') body = T.map(t => `<details style="border-top:1px solid var(--line);padding:10px 0"><summary style="font-weight:600;cursor:pointer">${esc(t.t)}</summary><div style="margin-top:8px;font-family:var(--serif);font-size:1.02rem;line-height:1.55">${t.h}</div></details>`).join('');
    else if (jt === 'readings') body = readings.length ? readings.map(r=>`<details class="justice-full-reading"><summary>${esc(r.author)} · ${esc(r.work)}</summary>${r.complete?r.paras.map(p=>`<p style="${QS}">${esc(p)}</p>`).join(''):'<p class="muted">Some saved sections are missing. Use the source for the complete reading.</p>'}<p><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Read the source</a></p></details>`).join('') : '<p class="muted">No complete readings are saved yet. Teaching and quotations remain available.</p>';
    else if (jt === 'saints') body = `<p class="muted" style="font-size:.82rem">${S.length} saints who gave their lives to the poor, through the year.</p>` + S.slice().sort((a, b) => a.m * 100 + a.d - b.m * 100 - b.d).map(x => `<div style="padding:9px 0;border-top:1px solid var(--line)"><b>${esc(x.name)}</b> <span class="muted" style="font-size:.8rem">· ${esc(L.MN[x.m - 1].slice(0, 3))} ${x.d}</span><br><span style="font-size:.92rem">${esc(x.why)}</span></div>`).join('');
    else if (jt === 'quotes') {
      const order = ['Scripture', 'Church Father', 'Doctor of the Church', 'Saint', 'Council', 'Pope', 'Encyclical', 'Catechism', 'Creation'], groups = {};
      J.forEach(j => (groups[j.tag] = groups[j.tag] || []).push(j));
      const label = { 'Church Father': 'The Fathers', 'Doctor of the Church': 'Doctors of the Church', Saint: 'Saints', Council: 'Councils', Pope: 'Popes', Encyclical: 'Encyclicals', Catechism: 'The Catechism', Scripture: 'Scripture', Creation: 'Care for creation' };
      body = Object.keys(groups).sort((a, b) => (order.indexOf(a) + 99) % 99 - (order.indexOf(b) + 99) % 99).map(t => `<details style="border-top:1px solid var(--line);padding:10px 0"><summary style="font-weight:600;cursor:pointer">${esc(label[t] || t)} <span class="muted" style="font-weight:400">· ${groups[t].length}</span></summary>${groups[t].map(j => jRow(j.text, j.who + (j.note ? ' — ' + j.note : ''), '', j.url)).join('')}</details>`).join('');
    } else body = `<p class="muted" style="font-size:.82rem">Catholic Workers, liberation theologians, Catholic socialists, labour leaders and peacemakers, in their own words. Some of their views were debated in the Church in their time.</p>` + R.map(x => jRow(x.text, x.who + ' · ' + x.src, x.bio, x.url)).join('');
    h += `<details class="card justice-library" ${st.jtab ? 'open' : ''}><summary style="font-weight:600;cursor:pointer">${justiceIcon("archive")} Library <span class="muted" style="font-weight:400;font-size:.85rem">· everything, to browse at your own pace</span></summary><div class="seg" style="margin-top:10px">${tabs.map(([k, t]) => `<button data-act="jtab" data-v="${k}" class="${jt === k ? 'on' : ''}">${t}</button>`).join('')}</div>${body}</details>`;
    return curly(h);
  }

  // Ukrainian Catholic commemorations: curated, not a fabricated daily sanctoral.
  const UKRAINIAN_SAINTS = {
    '11-12': { name: 'Saint Josaphat Kuntsevych', bio: 'A seventeenth-century archbishop of Polotsk, born in the lands of present-day Ukraine. He worked for communion between Eastern Christians and Rome and was killed in Vitebsk in 1623. His feast is observed on November 12 in the Roman calendar; Byzantine commemorations may differ.' },
    '06-27': { name: 'Blessed Mykola Charnetsky and Companions', bio: 'Bishop Mykola Charnetsky and fellow Ukrainian Greek Catholic martyrs suffered persecution under Soviet rule. They were beatified by Pope John Paul II in Lviv in 2001.' },
    '09-17': { name: 'Saint Sophia of Kyiv: Ukrainian Christian heritage', bio: 'The cathedral of Holy Wisdom in Kyiv was built in the eleventh century and preserves the artistic and spiritual heritage of Kyivan Christianity. This is a heritage feature, not a feast of a canonized person.' }
  };
  function ukrainianSaintCard(iso) {
    const key = iso.slice(5), saint = UKRAINIAN_SAINTS[key];
    return `<section class="card"><div class="lab"><span class="grow">Ukrainian saint of the day</span></div>${saint ? `<h3 style="font-family:var(--serif)">${esc(saint.name)}</h3><p style="font-family:var(--serif);font-size:1.02rem;line-height:1.55">${esc(saint.bio)}</p>` : '<p class="muted">No verified Ukrainian saint is listed for this date yet. This collection is being expanded; no commemoration is invented for dates without a verified entry.</p>'}<p class="muted" style="font-size:.75rem">Ukrainian heritage collection · commemorations may follow different dates in Ukrainian liturgical calendars.</p></section>`;
  }
  function viewCalendar() {
    if (!st.month) { const d = P(st.date); st.month = { y: d.getUTCFullYear(), m: d.getUTCMonth() }; }
    const { y, m } = st.month, first = L.D(y, m + 1, 1), start = L.add(first, -first.getUTCDay()), today = todayISO();
    let h = `<section class="card calendar-overview"><div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><button class="ib" data-act="mprev" aria-label="Previous month">‹</button><h2 style="flex:1;text-align:center;margin:0">${L.MN[m]} ${y}</h2><button class="ib" data-act="mnext" aria-label="Next month">›</button></div>
      <div class="legend">${['roman', 'byz', 'sarum'].map(k => `<button data-act="layer" data-v="${k}" class="${st.layers[k] ? 'on' : ''}">${k === 'roman' ? 'Roman' : k === 'byz' ? 'Byzantine' : 'Traditional'}</button>`).join('')}<button type="button" class="calendar-jump-today" data-act="today">Today</button></div><div class="grid">`;
    for (const d of L.DN) h += `<div class="dow">${d.slice(0, 3)}</div>`;
    for (let i = 0; i < 42; i++) {
      const d = L.add(start, i), iso = L.iso(d), v = dayInfo(iso), out = d.getUTCMonth() !== m;
      const dots = ['roman', 'byz', 'sarum'].filter(k => st.layers[k]).map(k => calendarSwatch(v[k],k)).join('');
      const disciplineGuidance = ['roman','byz','sarum'].filter(k=>st.layers[k]).map(k=>({rite:k,info:LiturgicalColors.discipline(v[k],k)})).filter(x=>x.info);
      const f = disciplineGuidance.length>0;
      const obligation = st.layers.roman ? bostonHolyDay(iso) : null;
      const label = fmtLong(iso) + '. ' + (obligation ? 'Roman Catholic Boston: Holy day of obligation, '+obligation+'. ' : '') + ['roman', 'byz', 'sarum'].filter(k => st.layers[k]).map(k => {const p=calendarPair(v[k],k);return RITES[k]+': '+v[k].title+(v[k].fast?'. '+v[k].fast:'')+'. '+vestmentLabel(v[k],v[k].color||'w')+'; daily observance color '+COLOR_NAMES[p.observance]+'; liturgical season '+LiturgicalColors.season(v[k],k).label+' ('+(COLOR_NAMES[p.category]||p.category)+')';}).join('. ');
      h += `<button class="cell ${out ? 'out' : ''} ${iso === today ? 'today' : ''} ${iso === st.date ? 'sel' : ''}" data-act="pick" data-d="${iso}" aria-label="${esc(label)}" aria-pressed="${iso === st.date}"${iso === today ? ' aria-current="date"' : ''}><span>${d.getUTCDate()}</span>${f ? '<span class="f" aria-hidden="true" title="'+esc(disciplineGuidance.map(x=>RITES[x.rite]+': '+x.info.label).join('; '))+'">ƒ</span>' : ''}<span class="dots" aria-hidden="true">${dots}</span></button>`;
    }
    const keys=[['g','Green · Ordinary Time / After Pentecost'],['v','Violet · Advent, Lent, fasts, Ember and Rogation Days'],['r','Red · Whitsuntide, Pentecost, martyrs and the Cross'],['w','Off-white · Christmas and other saints / feasts'],['gold','Gold · Easter/Pascha season and major feasts'],['rose','Rose · Gaudete (Advent III) and Laetare (Lent IV)'],['blue','Blue · Marian observance accent']];
    keys.push(['k','Black · Good Friday and remembrance of the dead']);
    const visibleRites = ['roman', 'byz', 'sarum'].filter(k => st.layers[k]).map(k => k === 'roman' ? 'Roman' : k === 'byz' ? 'Byzantine' : 'Traditional').join(' · ') || 'None selected';
    h += '</div><div class="calendar-quick-key"><div>Dots, left to right: <b>'+visibleRites+'</b></div><div class="calendar-symbols"><span class="dot dual" style="--c:#a8232a;--ring:#8a6ba4" aria-hidden="true"></span><span><b>Inner</b> observance · <b>Ring</b> season</span><span class="calendar-fast-symbol" aria-hidden="true">ƒ</span><span>fast/abstinence</span></div></div>';
    h += '<details class="calendar-guide"><summary>Color guide</summary>';
    h += '<div class="calendar-key" aria-label="Season and observance color legend">'+keys.map(([key,label])=>`<span><i class="key-dot" style="--key:${CALENDAR_CATEGORY_COLORS[key] || col(key)}"></i> ${label}</span>`).join('')+'</div>';
    h += '<p class="calendar-guide-note">Ora’s devotional colors reflect the season and daily observance, not the vestment rubrics. The ring appears only when the colors differ. The ƒ marks separate fasting or abstinence guidance, which may not be obligatory. Sundays are not fasting days.</p></details>';
    h += '</section>';
    const v = dayInfo(st.date);
    h += `<h3 class="calendar-selected-heading">${esc(fmtLong(st.date))}</h3>${st.layers.roman ? (bostonHolyDay(v.iso) ? '<section class="card">'+bostonObligationNotice(v.iso)+'</section>' : '') + cardRoman(v) : ''}${st.layers.byz ? cardByz(v) : ''}${st.layers.sarum ? cardSarum(v) : ''}`;
    return h;
  }

  function felireMore() {
    if (!window.FELIRE_PRO) return '';
    const v = a => a.map(t => `<p style="font-family:var(--serif);font-size:1.02rem;line-height:1.55;margin:0 0 10px">${esc(t)}</p>`).join('');
    return `<details class="more-source-sub more-felire"><summary>Félire Óengusso</summary><div class="more-source-content"><p class="muted">The Calendar of Óengus the Culdee, a monk of Tallaght, written about 800: a verse for every day of the year naming the saints kept on it, with a long prologue and epilogue. Today’s verse is on the Today page when Traditional is chosen.</p>
      <details style="margin:8px 0"><summary><b>The Prologue</b> <span class="muted" style="font-size:.8rem">· the saints outlast the kings</span></summary><div style="margin-top:10px">${v(window.FELIRE_PRO)}</div></details>
      <details style="margin:8px 0"><summary><b>The Epilogue</b> <span class="muted" style="font-size:.8rem">· the troops of heaven, and “Mayst Thou save me, O Jesus”</span></summary><div style="margin-top:10px">${v(window.FELIRE_EPI)}</div></details>
      <p class="muted" style="font-size:.74rem">Tr. Whitley Stokes, <i>The Martyrology of Oengus the Culdee</i> (Henry Bradshaw Society, 1905). Read from a scan of the printed book, so a letter here and there may be misread; brackets and question marks are Stokes’s own.</p></div></details>`;
  }
  function paschalCoverageHTML() {
    const year=Number(st.date.slice(0,4));
    const basis=LiturgySchedule.paschalBasis(year,S.byzChurch);
    if(!basis)return '<p class="muted">Ora uses the Gregorian Paschal calculation for this Byzantine calendar. A checked diocesan Paschal source for '+esc(year)+' has not been bundled. Service appointments are unavailable, and some reading references are calculated.</p>';
    const link=(url,label)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
    let h='<p>For '+esc(year)+', Ora uses <b>'+esc(basis.label)+'</b> (Pascha '+esc(basis.pascha)+'). Source: '+link(basis.source,S.byzChurch==='ukrainian'?'Edmonton Easter program':'Melkite diocesan resources')+'.</p>';
    if(basis.alternativePascha)h+='<p>The '+link(basis.alternativeSource,'national UGCC 2026 calendar')+' places Pascha on '+esc(basis.alternativePascha)+' while keeping fixed feasts on the <b>new calendar</b>. '+link(basis.julianParishSource,'St. George Parish in Edmonton')+' also follows April 12 Pascha, but uses the <b>Julian calendar for fixed feasts too</b>. These are different calendar profiles. Both are <b>not selectable yet</b> until its readings, offices, Divine Liturgy and dated propers can be aligned.</p>';
    h+='<p class="muted">These records verify the specified sources and dates, not a universal parish timetable. Unverified daily propers are never transferred from another Paschal cycle.</p>';
    return h;
  }
  function savedOfficeInMore() {
    const hour = ['morning','evening','night'].includes(st.kind) ? st.kind : 'morning';
    const first = hour === 'evening' && !!window.Hours && Hours.modernPsalmody(L, P(st.date), 'V', S).first;
    return `<section class="card more-office-book"><button class="btn sm" data-act="saved-office" data-v="close">Back to More</button>${LiturgicalText.card('roman-office', {date: st.date, hour, first})}</section>`;
  }
  function viewMore() {
    if (st.savedOffice) return savedOfficeInMore();
    return `<div class="more-section-heading">Preferences</div>
    <section class="card more-appearance"><h3>Appearance</h3><div class="seg" role="group" aria-label="Color theme">${[['light','Light'],['dark','Dark'],['system','System']].map(([value,label])=>`<button data-act="theme" data-v="${value}" class="${S.theme===value?'on':''}" aria-pressed="${S.theme===value}">${label}</button>`).join('')}</div><p class="muted">System follows your device’s appearance.</p></section>
    <section class="card more-settings"><h3>Settings</h3><div class="row"><button class="btn fill" data-act="settings">Open settings</button></div></section>
    <section class="card"><div class="lab"><span class="grow">Byzantine Calendar</span></div><div class="seg" role="group" aria-label="Byzantine Catholic Church calendar"><button data-act="byzchoice" data-v="ukrainian" class="${S.byzChurch === 'ukrainian' ? 'on' : ''}">Ukrainian · Edmonton</button><button data-act="byzchoice" data-v="melkite" class="${S.byzChurch === 'melkite' ? 'on' : ''}">Melkite</button></div><p class="muted" style="font-size:.83rem;margin:12px 0 0">This setting controls Byzantine dates and readings throughout Ora.</p><details class="more-paschal-basis"><summary>Paschal calendar coverage</summary><div class="more-source-content">${paschalCoverageHTML()}</div></details></section>
    <div class="more-section-heading">Prayer books</div>
    <section class="card"><button class="btn fill" data-act="saved-office" data-v="open">Saved Liturgy of the Hours book</button></section>
    <details class="card more-liturgy"><summary><b>Sacred Liturgy</b></summary><div class="more-liturgy-content">${viewLiturgy()}</div></details>
    <div class="more-section-heading">Sources</div>
    <details class="card more-sources"><summary><b>Sources &amp; References</b></summary>
      <p class="muted more-sources-intro">Calendars, official liturgical texts, reading sources, and acknowledgments.</p>
      <details class="more-source-sub"><summary>Calendar sources</summary><div class="more-source-content">
        <p><b>Roman (modern)</b> — General Roman Calendar with U.S. additions checked against the <a href="https://www.usccb.org/resources/2026cal.pdf" target="_blank" rel="noopener noreferrer">USCCB 2026 calendar</a>. Ascension, Corpus Christi and Epiphany follow your saved settings. New installations use Sunday transfers; retain Thursday Ascension where observed locally.</p>
        <p><b>Divine Liturgy appointments</b> — Ukrainian and Melkite service selections use a labelled calculated Byzantine cycle. <a href="https://eeparchy.com/wp-content/uploads/2020/09/ugcc-catechism-english-20200924-2nd-ed-final-for-print.pdf" target="_blank" rel="noopener noreferrer">Ukrainian catechism, §§393–394</a>; <a href="https://melkite.org/liturgical-resources" target="_blank" rel="noopener noreferrer">Newton calendar and monthly typika</a>. Dates with source conflicts are withheld from definitive appointment claims. Calculated service appointments are not a verified parish timetable; consult the respective eparchial typikon for the appointed service.</p>
      <p><b>Byzantine</b> — The Ukrainian option follows the Eparchy of Edmonton’s checked 2026 daily entries, using Gregorian Pascha and fixed feasts. New Westminster supplies fixed commemorations when Edmonton has no verified date; seasonal calculations and reading-cycle fallbacks are labelled. Inconsistent source dates are withheld. The Melkite option follows Newton’s dated 2026 calendar. The November 2026 monthly typicon, prepared by Rev. Protodeacon Saleem Naber of Christ the Savior Melkite Catholic Church in Yonkers, verifies twelve dated Divine Liturgy appointments and supplies Orthros references. Conflicting epistle or Gospel references are identified in Readings; the annual calendar is retained until clarified. Canada-specific obligations are not applied as U.S. obligations; consult your own eparchy.</p>
      <p><b>Traditional</b> — the Sarum Use, the medieval rite of Salisbury that was followed in England and Ireland: its temporal cycle with Ember Days, Rogation, vigils, octaves, Lenten and St Martin’s fasts, and the feasts from your Gaelic Sarum calendars (valid for any year).</p>
        ${felireMore()}
      </div></details>
      <details class="more-source-sub"><summary>Liturgical documents</summary><div class="more-source-content">
        <p class="muted"><b>Melkite dated hymns:</b> English troparia, prokeimena, and Alleluia verses are imported from the Eparchy of Newton’s twelve 2026 monthly typika. Only 63 clearly dated Chrysostom records are eligible; the conflicting January 30 heading and December 24 service are withheld. Missing words are never inferred. The original monthly Word documents and any other unresolved source details remain available at <a href="https://melkite.org/liturgical-resources" target="_blank" rel="noopener noreferrer">Newton’s liturgical resources</a>.</p>
        <p class="muted"><b>Prayer reader notes:</b> The Roman Gloria and creed are available for personal prayer but are not appointed at every Mass. The English Melkite <a href="https://melkite.org/wp-content/uploads/2012/02/LITURGY2009.pdf" target="_blank" rel="noopener noreferrer">2009 draft Divine Liturgy</a> has not been verified as the currently approved edition. Saved prayer books remain private on your device.</p>
        <p class="muted">Official publisher resources for personal reading. These open in the publisher's website.</p><h3>Ukrainian Catholic</h3><p><a href="https://eeparchy.com/calendar" target="_blank" rel="noopener noreferrer">Edmonton · calendar and daily liturgical texts</a></p><p><a href="https://nweparchy.ca/menaion/" target="_blank" rel="noopener noreferrer">New Westminster · fixed Menaion</a></p><h3>Melkite Catholic</h3><p><a href="https://melkite.org/liturgical-resources" target="_blank" rel="noopener noreferrer">Melkite liturgical resources</a></p><h3>Additional Ruthenian references</h3><p class="muted">A separate local calendar and translation; these do not supply the selected Edmonton calendar.</p><p><a href="https://mci.archpitt.org/servicebooks/DivineLiturgies.pdf" target="_blank" rel="noopener noreferrer">Divine Liturgies of St. John Chrysostom and St. Basil</a></p><p><a href="https://mci.archpitt.org/Publications.html" target="_blank" rel="noopener noreferrer">Metropolitan Cantor Institute · service books and publications</a></p><p><a href="https://mci.archpitt.org/LiturgicalCalendar2026.html" target="_blank" rel="noopener noreferrer">Ruthenian liturgical calendar · 2026</a></p><h3>Roman</h3><p><a href="https://www.liturgyoffice.org.uk/Missal/Text/MCFL.pdf" target="_blank" rel="noopener noreferrer">Order of Mass · England and Wales</a></p><p><a href="https://www.usccb.org/prayer-and-worship/the-mass/order-of-mass" target="_blank" rel="noopener noreferrer">USCCB · Order of Mass resources</a></p>
        <details class="more-source-sub more-source-nested"><summary>Divine Office texts</summary><div class="more-source-content">
        <p class="muted"><b>US Roman Liturgy of the Hours, Second Edition:</b> Ora’s Roman Office does not use the Second Edition. <a href="https://divineoffice.org/" target="_blank" rel="noopener noreferrer">DivineOffice.org</a></p>
        <p class="muted"><b>First Edition Roman Office:</b> Ora uses First Edition ICEL prayer texts where available and identifies historical or devotional alternatives. The Benedictus, Magnificat, Nunc Dimittis and doxology use the older ICET translations.</p>
        <p class="muted"><b>Office coverage:</b> The four-week psalter supplies verified antiphons, responsories and intercessions in Ordinary Time, plus weekday concluding prayers. Sunday proper prayers and Gospel antiphons are selected separately when verified. Seasonal and feast-day coverage remains partial; identified historical or devotional alternatives remain where the appointed text has not yet been checked.</p>
        <p class="muted"><b>Short readings:</b> Appointed Lauds and Vespers references are supplied in public-domain Douay–Rheims–Challoner wording where checked. When a reference specifies only part of a verse, an expanded whole verse is labelled. Biblical numbering differences are aligned separately; unresolved passages retain a labelled historical alternative. <a href="https://www.drbo.org/" target="_blank" rel="noopener noreferrer">Scripture source</a>. Judith 8:25–27 uses <a href="https://ebible.org/eng-lxx2012/JDT08.htm" target="_blank" rel="noopener noreferrer">LXX2012</a> to preserve the Greek passage rather than the differently divided Vulgate text.</p>
        <p class="muted"><b>Compline:</b> ICEL antiphons, responsory, concluding prayers and blessing follow the weekday or Sunday/solemnity arrangement. Psalms and short readings remain Douay–Rheims. The hymn is John Mason Neale’s public-domain 1852 translation of <i>Te lucis ante terminum</i>; the traditional Salve Regina is used outside Easter and Regina Caeli during Easter.</p>
        <p class="muted">The Byzantine prayer sequences in Ora are devotional adaptations, not complete official liturgical offices. Small Compline includes the Small Doxology, Symbol of Faith and Prayer of the Hours in G. V. Shann’s public-domain 1891 English translation; the concluding prayers to the Mother of God and before sleep, and all eight Resurrection troparia also use this historical translation. Daily canons, other hymns, seasonal orders and final petitions still follow the selected church’s service books. For the selected date’s Ukrainian Hours and Vespers, consult the <a href="https://eeparchy.com/calendar" target="_blank" rel="noopener noreferrer">Edmonton liturgical calendar</a>. Roman and Traditional texts also identify their sources within the prayers.</p>
        <p class="muted">Prayer text acknowledgments appear with each Roman Office. Source explanations and coverage details are collected here.</p>
      </div></details>
      </div></details>
      <details class="more-source-sub"><summary>Credits &amp; acknowledgments</summary><div class="more-source-content">
        
      <p class="muted">Roman readings: USCCB daily readings feed (bible.usccb.org); fallback citations from the <a href="https://cpbjr.github.io/catholic-readings-api/">Catholic Readings API</a>. Art images: Wikipedia / Wikimedia Commons. Prayer texts: public domain (Douay-Rheims–Challoner wording, Keble’s Phos Hilaron). Official links: USCCB, Universalis, Divine Office and the Metropolitan Cantor Institute of Pittsburgh.</p>
      <p class="muted">Sarum Mass: F. E. Warren, <i>The Sarum Missal in English</i> (1911). Sarum Matins: Divinum Officium texts, with Irish Lives from the Book of Lismore (Stokes, 1890) and Plummer. Félire Óengusso: Whitley Stokes (1905). Texts read from scans, so an occasional misread word is possible.</p>
      <p class="muted"><b>Roman Liturgy of the Hours:</b> The English translation of The Liturgy of the Hours (Four Volumes) © 1974, International Commission on English in the Liturgy Corporation. All rights reserved. English translations of the Benedictus, Magnificat, Nunc Dimittis and Gloria Patri © 1998, International Consultation on English Texts (ICET), and used by permission. www.englishtexts.org. Prayer witnesses: <a href="https://divineoffice.org/">DivineOffice.org</a>. Psalms and other biblical texts: public-domain Douay–Rheims; Judith 8:25–27 uses the separately credited public-domain LXX2012 Septuagint. Historical alternatives remain individually identified.</p>
      <p class="muted">Byzantine calendar: Edmonton daily facts and reading citations; New Westminster fixed Menaion; separately labelled computed cycles. Ukrainian heritage data from Winnipeg remains separate. Audio of the Roman hours: the free daily recordings of <a href="https://divineoffice.org" target="_blank" rel="noopener">Divine Office</a> (DivineOffice.org), streamed from their podcast.</p>
      <p class="muted">Papal quotations and the Sunday Angelus: the official English texts on <a href="https://www.vatican.va" target="_blank" rel="noopener">vatican.va</a> © Dicastero per la Comunicazione – Libreria Editrice Vaticana; only short excerpts are shown, with links to the full text.</p>
      <p class="muted">Quotations are modern renderings of public-domain translations; check the cited work before quoting in print.</p>
      </div></details>
    </details>`;
  }
  function hoursHTML() {
    const rite = S.rite, hrs = C.HOURS[rite], now = new Date().getHours() + new Date().getMinutes() / 60;
    let cur = -1; hrs.forEach((x, i) => { if (x.start != null && x.start <= now) cur = i; });
    if (rite === 'byz' && now >= 0 && cur < 0) cur = 0;
    let h = `<div class="seg">${Object.keys(RITES).map(k => `<button data-act="rite" data-v="${k}" class="${rite === k ? 'on' : ''}">${k === 'roman' ? 'Roman' : k === 'byz' ? 'Byzantine' : 'Traditional'}</button>`).join('')}</div>`;
    hrs.forEach((x, i) => { h += `<div class="cite" style="${i === cur ? 'background:var(--line);border-radius:8px;padding:7px 8px' : ''}"><span><b style="color:var(--ink)">${esc(x.n)}</b> <span class="muted">· ${esc(x.alt)}</span><br><span class="muted">${esc(x.d)}</span></span><span>${esc(x.at)}${i === cur ? '<br><b>now</b>' : ''}</span></div>`; if (rite === 'roman') h += doSlot(st.date, x.n, true); if (rite === 'roman' && /^(lauds|vespers)$/.test(x.hour || '') && window.Hours && Hours.modern) h += `<details style="margin:0 0 8px"><summary class="muted" style="font-size:.82rem">Pray ${esc(x.n)} for ${esc(fmtShort(st.date))}</summary>${Hours.modern(L, P(st.date), x.hour === 'lauds' ? 'L' : 'V', S)}</details>`; else if (rite === 'sarum' && x.w === 'M' && window.Hours && Hours.sarumMatins) h += `<details class="matins-d" style="margin:0 0 8px"><summary class="muted" style="font-size:.82rem">Pray Matins for ${esc(fmtShort(st.date))}</summary><div class="matins-slot" data-d="${esc(st.date)}"><p class="muted" style="font-size:.8rem">Loading Matins… (the first time, Ora downloads the Matins texts, about 3.6 MB; after that they work offline).</p></div></details>`; else if (rite === 'sarum' && x.w && window.Hours && Hours.sarum) h += `<details style="margin:0 0 8px"><summary class="muted" style="font-size:.82rem">Pray ${esc(x.n)} for ${esc(fmtShort(st.date))}</summary>${Hours.sarum(L, P(st.date), x.w, window.Sarum) || ''}</details>`; });
    if (rite === 'sarum' && window.Hours && Hours.sarumBVM) h += `<details style="margin:10px 0 8px"><summary><b>The Commemoration of Our Lady</b> <span class="muted" style="font-size:.8rem">· a short office of Mary, said on free days, chiefly Saturdays</span></summary>${[['L', 'Lauds'], ['P', 'Prime'], ['T', 'Terce'], ['S', 'Sext'], ['N', 'None'], ['V', 'Vespers'], ['C', 'Compline']].map(([w, n]) => `<details style="margin:4px 0 4px 10px"><summary class="muted" style="font-size:.82rem">${n}</summary>${Hours.sarumBVM(L, P(st.date), w, window.Sarum) || ''}</details>`).join('')}</details>`;
    h += `<div class="row">${linksHTML(rite, 'any')}</div>`;
    return h;
  }

  /* ---------- render ---------- */

  /* ---------- ASV text for Byzantine readings (public domain, fetched once, cached) ---------- */
  const asvCache = {};
  // Douay–Rheims verses per chapter, pinned from seven1m/open-bibles 3c3298f (eng-dra.usfx.xml).
  const DRA_CHAPTERS = Object.fromEntries('GEN:31,25,24,26,32,22,24,22,29,32,32,20,18,24,21,16,27,33,38,18,34,24,20,67,34,35,46,22,35,43,55,32,20,31,29,43,36,30,23,23,57,38,34,34,28,34,31,22,32,25;EXO:22,25,22,31,23,30,25,32,35,29,10,51,22,31,27,36,16,27,25,26,36,31,33,18,40,37,21,43,46,38,18,35,23,35,35,38,29,31,43,36;LEV:17,16,17,35,19,30,38,36,24,20,47,8,59,57,33,34,16,30,37,27,24,33,44,23,55,45,34;NUM:54,34,51,49,31,27,89,26,23,36,34,15,34,45,41,50,13,32,22,30,35,41,30,25,18,65,23,31,39,17,54,42,56,29,34,13;DEU:46,37,29,49,33,25,26,20,29,22,32,32,18,29,23,22,20,22,21,20,23,30,25,22,19,19,26,68,29,20,30,52,29,12;JOS:18,24,17,25,16,27,26,35,27,43,23,24,33,15,63,10,18,28,51,9,43,34,16,33;JDG:36,23,31,24,32,40,25,35,57,18,40,15,25,20,20,31,13,31,30,48,24;RUT:22,23,18,22;1SA:28,36,21,22,12,21,17,22,27,27,15,25,23,52,35,23,58,30,24,43,15,23,28,23,44,25,12,25,11,31,13;2SA:27,32,39,12,25,23,29,18,13,19,27,31,39,33,37,23,29,33,43,26,22,51,39,25;1KI:53,46,28,34,18,38,51,66,28,29,43,33,34,31,34,34,24,46,21,43,29,54;2KI:18,25,27,44,27,33,20,29,37,36,21,21,25,29,38,20,41,37,37,21,26,20,37,20,30;1CH:54,55,24,43,26,81,40,40,44,14,46,40,14,17,29,43,27,17,19,7,30,19,32,31,31,32,34,21,30;2CH:17,18,17,22,14,42,22,18,31,19,23,16,22,15,19,14,19,34,11,37,20,12,21,27,28,23,9,27,36,27,21,33,25,33,27,23;EZR:11,70,13,24,17,22,28,36,15,44;NEH:11,20,31,23,19,19,73,18,38,39,36,46,31;EST:22,23,15,17,14,14,10,17,32,13,12,6,18,19,19,24;JOB:22,13,26,21,27,30,21,22,35,22,20,25,28,22,35,23,16,21,29,29,34,30,17,25,6,14,23,28,25,31,40,22,33,37,16,33,24,41,35,28,25,16;PSA:6,13,9,10,13,11,18,10,39,8,9,6,7,5,11,15,51,15,9,14,32,6,10,22,12,14,9,11,13,25,11,22,23,28,13,40,23,14,18,14,12,6,26,18,12,10,15,21,23,21,11,7,9,24,13,12,12,18,14,9,13,12,11,14,20,8,36,37,6,24,20,28,23,11,13,21,72,13,20,17,8,19,13,14,17,7,19,53,17,16,16,5,23,11,13,12,9,9,5,8,29,22,35,45,48,43,14,31,7,10,10,9,26,9,10,2,29,176,7,8,9,4,8,5,7,5,6,8,8,3,18,3,3,21,27,9,8,24,14,10,8,12,15,21,10,11,9,14,9,6;PRO:33,22,35,27,23,35,27,36,18,32,31,28,25,35,33,33,28,24,29,30,31,29,35,34,28,28,27,28,27,33,31;ECC:18,26,22,17,19,11,30,17,18,20,10,14;SNG:16,17,11,16,17,12,13,14;ISA:31,22,26,6,30,13,25,22,21,34,16,6,22,32,9,14,14,7,25,6,17,25,18,23,12,21,13,29,24,33,9,20,24,17,10,22,38,22,8,31,29,25,28,28,26,12,15,22,26,11,23,15,12,17,13,12,21,14,21,22,11,12,19,12,25,24;JER:19,37,25,31,31,30,34,22,26,25,23,17,27,22,21,21,27,23,15,18,14,30,40,10,38,24,22,17,32,24,40,44,26,22,19,32,20,28,18,16,18,22,13,30,5,28,7,47,39,46,64,34;LAM:22,22,66,22,22;EZK:28,9,27,17,17,14,27,18,11,22,25,28,23,23,8,63,24,32,14,49,32,31,49,27,17,21,36,26,21,26,18,32,33,31,15,38,28,23,29,49,26,20,27,31,25,24,23,35;DAN:21,49,100,34,31,28,28,27,27,21,45,13,65,42;HOS:11,24,5,19,15,11,16,14,17,15,12,14,15,10;JOL:20,32,21;AMO:15,16,15,13,27,15,17,14,15;OBA:21;JON:16,11,10,11;MIC:16,13,12,13,14,16,20;NAM:15,13,19;HAB:17,20,19;ZEP:18,15,20;HAG:14,24;ZEC:21,13,10,14,11,15,14,23,17,12,17,14,9,21;MAL:14,17,18,6;TOB:25,23,25,23,28,22,20,24,12,13,21,22,23,17;JDT:12,18,15,16,29,21,25,34,19,20,21,20,31,18,15,31;WIS:16,25,19,20,24,27,30,21,19,21,27,27,19,31,19,29,20,25,20;SIR:40,23,34,36,18,37,40,22,25,34,36,19,32,27,22,31,31,33,28,33,31,33,38,47,36,28,33,30,34,27,42,28,33,31,26,28,34,39,41,32,28,26,37,27,31,23,31,28,19,31,38;BAR:22,35,38,37,9,72;1MA:67,70,60,61,68,63,50,32,73,89,74,54,54,49,41,24;2MA:36,33,40,50,27,31,42,36,29,38,38,46,26,46,40;MAT:25,23,17,25,48,34,29,34,38,42,30,50,58,36,39,28,26,35,30,34,46,46,39,51,46,75,66,20;MRK:45,28,35,40,43,56,37,39,49,52,33,44,37,72,47,20;LUK:80,52,38,44,39,49,50,56,62,42,54,59,35,35,32,31,37,43,48,47,38,71,56,53;JHN:51,25,36,54,47,72,53,59,41,42,57,50,38,31,27,33,26,40,42,31,25;ACT:26,47,26,37,42,15,59,40,43,48,30,25,52,27,41,40,34,28,40,38,40,30,35,27,27,32,44,31;ROM:32,29,31,25,21,23,25,39,33,21,36,21,14,23,33,27;1CO:31,16,23,21,13,20,40,13,27,33,34,31,13,40,58,24;2CO:24,17,18,18,21,18,16,24,15,18,33,21,13;GAL:24,21,29,31,26,18;EPH:23,22,21,32,33,24;PHP:30,30,21,23;COL:29,23,25,18;1TH:10,20,13,17,28;2TH:12,16,18;1TI:20,15,16,16,25,21;2TI:18,26,17,22;TIT:16,15,15;PHM:25;HEB:14,18,19,16,14,20,28,13,28,39,40,29,25;JAS:27,26,18,17,20;1PE:25,25,22,19,14;2PE:21,22,18;1JN:10,29,24,21,21;2JN:13;3JN:14;JUD:25;REV:20,29,22,11,14,17,17,13,21,11,19,18,18,20,8,21,18,24,21,15,27,21'
    .split(';').map(book => { const [id, n] = book.split(':'); return [id, n.split(',').map(Number)]; }));
  // Book names in Ora's Douay references, so that text saved before this check can be checked too.
  const DRA_BOOKS = Object.fromEntries('genesis:GEN,exodus:EXO,leviticus:LEV,numbers:NUM,deuteronomy:DEU,joshua:JOS,josue:JOS,judges:JDG,ruth:RUT,1 samuel:1SA,2 samuel:2SA,1 kings:1KI,2 kings:2KI,1 chronicles:1CH,2 chronicles:2CH,ezra:EZR,nehemiah:NEH,tobit:TOB,tobias:TOB,judith:JDT,esther:EST,job:JOB,psalm:PSA,psalms:PSA,proverbs:PRO,ecclesiastes:ECC,song of songs:SNG,wisdom:WIS,sirach:SIR,ecclesiasticus:SIR,isaiah:ISA,isaias:ISA,jeremiah:JER,jeremias:JER,lamentations:LAM,baruch:BAR,ezekiel:EZK,daniel:DAN,hosea:HOS,joel:JOL,amos:AMO,obadiah:OBA,jonah:JON,micah:MIC,nahum:NAM,habakkuk:HAB,zephaniah:ZEP,haggai:HAG,zechariah:ZEC,malachi:MAL,1 maccabees:1MA,2 maccabees:2MA,matthew:MAT,mark:MRK,luke:LUK,john:JHN,acts:ACT,romans:ROM,1 corinthians:1CO,2 corinthians:2CO,galatians:GAL,ephesians:EPH,philippians:PHP,colossians:COL,1 thessalonians:1TH,2 thessalonians:2TH,1 timothy:1TI,2 timothy:2TI,titus:TIT,philemon:PHM,hebrews:HEB,james:JAS,1 peter:1PE,2 peter:2PE,1 john:1JN,2 john:2JN,3 john:3JN,jude:JUD,revelation:REV,apocalypse:REV,ezechiel:EZK,song of solomon:SNG'.split(',').map(pair => pair.split(':')));
  // The chapter:verse list a Douay reference returns: exactly the requested verses, except where the
  // Douay chapter ends before a requested verse. Null for other forms, which keep the earlier behaviour.
  function draWanted(ref, bookId) {
    const m = /^\s*(\S.*?)\s(\d+):(\d+)(?:-(?:(\d+):)?(\d+))?\s*$/.exec(ref);
    const ends = m && DRA_CHAPTERS[DRA_BOOKS[m[1].toLowerCase()] || String(bookId || '').toUpperCase()];
    if (!ends) return null;
    const c1 = +m[2], v1 = +m[3], c2 = m[4] ? +m[4] : c1, v2 = m[5] ? +m[5] : v1, want = [];
    for (let c = c1; c <= c2; c++)
      for (let v = c === c1 ? v1 : 1; v <= Math.min(c === c2 ? v2 : Infinity, ends[c - 1] || 0); v++) want.push(c + ':' + v);
    return want;
  }
  function draReplyMatches(ref, verses) {
    const expectedBook = DRA_BOOKS[ref.trim().replace(/\s+\d.*$/, '').toLowerCase()];
    if (!verses.every(v => v && typeof v.text === 'string' && v.text.trim() &&
      (!expectedBook || String(v.book_id || '').toUpperCase() === expectedBook))) return false;
    const want = draWanted(ref, verses[0].book_id);
    return !want || (want.length > 0 && want.join() === verses.map(v => v.chapter + ':' + v.verse).join());
  }
  // Saved text keeps only verse numbers, so an incomplete copy saved by an earlier build is fetched again.
  function draSavedMatches(ref, html) {
    const want = draWanted(ref);
    const legacy = String(html).split(/<sup>(\d+)<\/sup>/);
    if (legacy.length < 3 || legacy[0] || legacy.some((part,i) => i > 0 && i % 2 === 0 && !part.trim())) return false;
    return !want || (want.length > 0 && want.map(cv => cv.split(':')[1]).join() === legacy.filter((_,i) => i % 2 === 1).join());
  }
  async function asvText(ref, tr) {
    const k = `ora.${tr}.` + ref;
    if (asvCache[k]) return asvCache[k];
    const c = store.get(k, null); if (c && (tr !== 'dra' || draSavedMatches(ref, c))) return (asvCache[k] = c);
    const r = await fetch('https://bible-api.com/' + encodeURIComponent(ref) + '?translation=' + tr);
    if (!r.ok) throw new Error('http ' + r.status);
    const j = await r.json();
    if (tr === 'dra' && j.verses && j.verses.length && !draReplyMatches(ref, j.verses)) throw new Error('reply does not match ' + ref);
    const html = (j.verses || []).map(v => `<sup>${v.verse}</sup>${esc(String(v.text).replace(/\s+/g, ' ').trim())}`).join(' ');
    if (!html) throw new Error('empty');
    store.set(k, html); return (asvCache[k] = html);
  }
  async function hydrateAsv() {
    for (const el of document.querySelectorAll('.asv[data-ref]:not([data-done])')) {
      el.dataset.done = '1'; delete el.dataset.asvOffline; el.textContent = 'Loading text…';
      const tr = el.dataset.tr || 'asv', office = !!el.closest('.divine-office-card');
      try {
        const parts = [];
        for (const reference of el.dataset.ref.split('|')) {
          // bible-api.com needs a book name repeated for references in multiple chapters.
          // E.g. "2 Thessalonians 2:13-17; 3:1-5".
          const segments = reference.split(/\s*;\s*/);
          const first = segments[0].trim();
          const book = first.match(/^(.+?)\s+\d+:\d+/)?.[1] || '';
          for (const [index, segment] of segments.entries()) {
            const normalized = index && /^\d+:\d+/.test(segment) && book ? book + ' ' + segment : segment;
            parts.push(await asvText(normalized.trim(), tr));
          }
        }
        el.innerHTML = parts.join(' ') + `<div class="muted" style="font-size:.74rem;margin-top:4px">${tr === 'dra' ? 'Douay-Rheims (public domain). Verse numbers can differ slightly from the Liturgy of the Hours.' : 'American Standard Version (1901, public domain) — close to the RSV but not identical.'}</div>`;
      } catch (e) {
        if (office && navigator.onLine === false) {
          el.dataset.asvOffline = '1';
          el.innerHTML = '<span class="muted">Text unavailable offline. Reconnect to try loading this passage again.</span>';
        } else if (office) {
          el.innerHTML = '<span class="muted">This text could not be loaded just now, so none of it is shown. Tap Retry, or reopen this day later.</span> <button type="button" class="btn" data-asv-retry>Retry</button>';
        } else {
          el.innerHTML = '<span class="muted">Text unavailable offline — it loads and is saved the first time you open this day online.</span>';
        }
      }
    }
  }
  // Retrying a failed Office reading does not discard already saved parts.
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-asv-retry]'); if(!button)return;
    const el=button.closest('.asv[data-ref]'); if(!el)return;
    delete el.dataset.done;
    hydrateAsv().then(()=>{
      if(!el.isConnected)return;
      const next=el.querySelector('[data-asv-retry]');
      if(next) next.focus();
      else {el.setAttribute('tabindex','-1');el.focus({preventScroll:true});}
    }).catch(error=>console.warn('Office text Retry failed',error));
  });
  // Only texts that failed while offline refresh on reconnect. An online
  // failure remains deliberate until the reader taps Retry.
  window.addEventListener('online',()=>{
    const waiting=document.querySelectorAll('.divine-office-card .asv[data-asv-offline]');
    for(const el of waiting){delete el.dataset.asvOffline;delete el.dataset.done;}
    if(waiting.length)hydrateAsv();
  });
  /* ---------- Divine Office recordings (DivineOffice.org podcast). office_audio.json holds only the links,
     refreshed twice a day by tools/fetch_divineoffice.py; the audio streams from Divine Office's own podcast host. ---------- */
  let doAudio = store.get('ora.doaudio', {}) || {};
  let doAudioPending = false;
  function refreshDoAudio() {
    if (doAudioPending) return Promise.resolve(false);
    doAudioPending = true;
    return fetch('office_audio.json', { cache: 'no-cache' })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length) return false;
        const updated = {};
        for (const [day, entries] of Object.entries(data)) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !entries || typeof entries !== 'object' || Array.isArray(entries)) continue;
          updated[day] = {...doAudio[day], ...entries};
        }
        if (!Object.keys(updated).length) return false;
        if (doAudio[st.date] && !updated[st.date]) updated[st.date] = doAudio[st.date];
        doAudio = updated;
        store.set('ora.doaudio', doAudio);
        // Only retry empty slots. Existing audio elements keep their playback state.
        document.querySelectorAll('.doaud[data-done]').forEach(el => {
          if (!el.querySelector('audio')) delete el.dataset.done;
        });
        hydrateDo();
        return true;
      })
      .catch(() => false)
      .finally(() => { doAudioPending = false; });
  }
  refreshDoAudio();
  function retryMissingDoAudio() {
    if (document.visibilityState !== 'visible' || st.tab !== 'pray' || S.rite !== 'roman') return;
    const slot = document.querySelector('.roman-office-player .doaud');
    if (slot && !slot.querySelector('audio')) refreshDoAudio();
  }
  const doSlot = (iso, name, quiet) => name ? `<div class="doaud"${quiet ? ' data-q="1"' : ''} data-iso="${esc(iso)}" data-k="${esc(String(name).replace(/[^A-Za-z]/g, ''))}"></div>` : '';
  function hydrateDo() {
    if (!doAudio) return;
    document.querySelectorAll('.doaud:not([data-done])').forEach(el => {
      el.dataset.done = '1';
      const day = doAudio[el.dataset.iso] || {}, kk = Object.keys(day).find(k => k.toLowerCase() === el.dataset.k.toLowerCase()), x = kk && day[kk];
      if (x && self.RomanOffice?.recordingMatchesOffice && !self.RomanOffice.recordingMatchesOffice(L,P(el.dataset.iso),kk,S,x)) {
        if (!el.dataset.q) el.innerHTML = '<p class="muted" style="font-size:.74rem;margin:2px 0 6px">This recording is for a different liturgical calendar.</p>';
        return;
      }
      if (!x) { if (el.dataset.q) return; el.innerHTML = `<p class="muted" style="font-size:.74rem;margin:2px 0 6px">No Divine Office recording for this day yet (they are posted the evening before).</p>`; return; }
      el.innerHTML = `<div style="margin:4px 0 2px"><audio controls preload="none" src="${esc(x.u)}" style="width:100%;height:38px"></audio></div><p class="muted" style="font-size:.72rem;margin:0 0 8px">Listen · ${esc(x.t)} · recording by <a href="https://divineoffice.org" target="_blank" rel="noopener">Divine Office</a></p>`;
    });
  }
  /* ---------- Office of Readings: full second-reading texts (oortext.json, individually credited translations), loaded when first opened ---------- */
  // Verified public-domain historical editions for missing Office readings.
  // These are *not* the approved ICEL Office translation or a substitute for
  // the appointed excerpt, which is still marked unavailable in Ora.
  const OOR_PUBLIC_DOMAIN_SOURCES = Object.freeze({
    'Augustine|On Psalm 127, 2': [
      ['Exposition on Psalm 127, section 2', 'https://www.newadvent.org/fathers/1801127.htm']
    ],
    'Augustine|On Psalm 140, 4-6': [
      ['Exposition on Psalm 140, sections 4–6', 'https://www.newadvent.org/fathers/1801140.htm']
    ],
    'Augustine|On Psalm 148, 1-2': [
      ['Exposition on Psalm 148, sections 1–2', 'https://www.newadvent.org/fathers/1801148.htm']
    ],
    'Augustine|On Psalm 33, 7-8': [
      ['Exposition on Psalm 33, sections 7–8', 'https://www.newadvent.org/fathers/1801033.htm']
    ],
    'Augustine|On Psalm 48, 7': [
      ['Exposition on Psalm 48', 'https://www.newadvent.org/fathers/1801048.htm']
    ],
    'Augustine|On Psalm 60, 2-3': [
      ['Exposition on Psalm 60', 'https://www.newadvent.org/fathers/1801060.htm']
    ],
    'Augustine|On Psalm 61, 4': [
      ['Exposition on Psalm 61', 'https://www.newadvent.org/fathers/1801061.htm']
    ],
    'Augustine|On Psalm 85, 1': [
      ['Exposition on Psalm 85', 'https://www.newadvent.org/fathers/1801085.htm']
    ],
    'Augustine|On Psalm 96, 14-15': [
      ['Exposition on Psalm 96', 'https://www.newadvent.org/fathers/1801096.htm']
    ],
    'Augustine|Confessions 9, 10-11': [
      ['Confessions, Book IX, chapters 10–11', 'https://www.newadvent.org/fathers/110109.htm']
    ],
    'Augustine|Confessions 7, 10.18; 10, 27': [
      ['Confessions, Book VII', 'https://www.newadvent.org/fathers/110107.htm'],
      ['Confessions, Book X', 'https://www.newadvent.org/fathers/110110.htm']
    ],
    'Athanasius of Alexandria|On the Incarnation of the Word 8-9': [
      ['On the Incarnation of the Word, sections 8–9', 'https://www.newadvent.org/fathers/2802.htm']
    ],
    'Athanasius of Alexandria|On the Incarnation of the Word 10': [
      ['On the Incarnation of the Word, section 10', 'https://www.newadvent.org/fathers/2802.htm']
    ],
    'Athanasius of Alexandria|The Life of Saint Anthony 2-4': [
      ['Life of Saint Anthony, sections 2–4', 'https://www.newadvent.org/fathers/2811.htm']
    ],
    'Tertullian|On Prayer 28-29': [
      ['On Prayer, chapters 28–29', 'https://www.newadvent.org/fathers/0322.htm']
    ],
    'Tertullian|On the Prescription of Heretics 20, 1-9; 21, 3; 22, 8-10': [
      ['Prescription Against Heretics, chapters 20–22', 'https://www.newadvent.org/fathers/0311.htm']
    ],
    'Athanasius of Alexandria|Against the Pagans 40-42': [
      ['Against the Heathen, sections 40–42', 'https://www.newadvent.org/fathers/2801.htm']
    ],
    'Athanasius of Alexandria|Against the Pagans 42-43': [
      ['Against the Heathen, sections 42–43', 'https://www.newadvent.org/fathers/2801.htm']
    ],
    'Athanasius of Alexandria|Letter to Epictetus 5-9': [
      ['Letter to Epictetus (Letter 59), sections 5–9', 'https://www.newadvent.org/fathers/2806059.htm']
    ],
    'Basil the Great|On the Holy Spirit 9, 22-23': [
      ['On the Holy Spirit, chapter 9, sections 22–23', 'https://www.newadvent.org/fathers/3203.htm']
    ],
    'Basil the Great|On the Holy Spirit 15, 35-36': [
      ['On the Holy Spirit, chapter 15, sections 35–36', 'https://www.newadvent.org/fathers/3203.htm']
    ],
    'Basil the Great|On the Holy Spirit 26, 61-64': [
      ['On the Holy Spirit, chapter 26, sections 61–64', 'https://www.newadvent.org/fathers/3203.htm']
    ],
    "Ambrose of Milan|On Virgins 1, 2.5.7-9": [
      ["Concerning Virginity, Book I", 'https://www.newadvent.org/fathers/34071.htm']
    ],
    "Ambrose of Milan|On the Death of his Brother Satyrus 2": [
      ["On the Death of Satyrus, Book II", 'https://www.newadvent.org/fathers/34032.htm']
    ],
    "Cyprian|On Mortality 18.24.26": [
      ["On Mortality (Treatise 7), sections 18, 24 and 26", 'https://www.newadvent.org/fathers/050707.htm']
    ],
    "Cyprian|On the Lord's Prayer 1-3": [
      ["On the Lord's Prayer (Treatise 4), sections 1–3", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 4-6": [
      ["On the Lord's Prayer (Treatise 4), sections 4–6", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 8-9": [
      ["On the Lord's Prayer (Treatise 4), sections 8–9", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 11-12": [
      ["On the Lord's Prayer (Treatise 4), sections 11–12", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 13-15": [
      ["On the Lord's Prayer (Treatise 4), sections 13–15", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 18.22": [
      ["On the Lord's Prayer (Treatise 4), sections 18 and 22", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 23-24": [
      ["On the Lord's Prayer (Treatise 4), sections 23–24", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Cyprian|On the Lord's Prayer 28-30": [
      ["On the Lord's Prayer (Treatise 4), sections 28–30", 'https://www.newadvent.org/fathers/050704.htm']
    ],
    "Augustine|On the Gospel of John 123, 5": [
      ["Tractate 123 on John, section 5", 'https://www.newadvent.org/fathers/1701123.htm']
    ],
    "Augustine|On the Gospel of John 124, 5": [
      ["Tractate 124 on John, section 5", 'https://www.newadvent.org/fathers/1701124.htm']
    ],
    "Augustine|On the Gospel of John 124, 5.7": [
      ["Tractate 124 on John, sections 5 and 7", 'https://www.newadvent.org/fathers/1701124.htm']
    ],
    "Augustine|On the Gospel of John 15, 10-12.16-17": [
      ["Tractate 15 on John, sections 10–12 and 16–17", 'https://www.newadvent.org/fathers/1701015.htm']
    ],
    "Augustine|On the Gospel of John 17, 7-9": [
      ["Tractate 17 on John, sections 7–9", 'https://www.newadvent.org/fathers/1701017.htm']
    ],
    "Augustine|On the Gospel of John 26, 4-6": [
      ["Tractate 26 on John, sections 4–6", 'https://www.newadvent.org/fathers/1701026.htm']
    ],
    "Augustine|On the Gospel of John 34, 8-9": [
      ["Tractate 34 on John, sections 8–9", 'https://www.newadvent.org/fathers/1701034.htm']
    ],
    "Augustine|On the Gospel of John 35, 8-9": [
      ["Tractate 35 on John, sections 8–9", 'https://www.newadvent.org/fathers/1701035.htm']
    ],
    "Augustine|On the Gospel of John 65, 1-3": [
      ["Tractate 65 on John, sections 1–3", 'https://www.newadvent.org/fathers/1701065.htm']
    ],
    "Augustine|On the First Letter of John 1, 1.3": [
      ["Homily 1 on the First Epistle of John, sections 1 and 3", 'https://www.newadvent.org/fathers/170201.htm']
    ],
    "Augustine|On the first letter of John": [
      ["Homilies on the First Epistle of John — collection index", 'https://www.newadvent.org/fathers/1702.htm']
    ],
    "Augustine|Against Faustus 20, 21": [
      ["Against Faustus, Book XX, chapters 20–21", 'https://www.newadvent.org/fathers/140620.htm']
    ],
    "Augustine|The City of God 10, 6": [
      ["City of God, Book X, chapter 6", 'https://www.newadvent.org/fathers/120110.htm']
    ],
    "Augustine|The Confessions 1, 1–2, 2.5, 5": [
      ["Confessions, Book I, historical edition", 'https://www.newadvent.org/fathers/110101.htm']
    ],
    "Augustine|The Confessions 10, 1, 1–2, 2; 5, 7": [
      ["Confessions, Book X, historical edition", 'https://www.newadvent.org/fathers/110110.htm']
    ],
    "Augustine|The Confessions 10, 26.37–29, 40": [
      ["Confessions, Book X, historical edition", 'https://www.newadvent.org/fathers/110110.htm']
    ],
    "Augustine|The Confessions 10, 43, 68-70": [
      ["Confessions, Book X, historical edition", 'https://www.newadvent.org/fathers/110110.htm']
    ],
    "Augustine|On the predestination of the saints": [
      ["On the Predestination of the Saints, historical edition index", 'https://www.newadvent.org/fathers/1512.htm']
    ]
  });
  let oortxP = null;
  const loadOorText = () => oortxP || (oortxP = fetch('oortext.json').then(r => { if (!r.ok) throw new Error('x'); return r.json(); }).catch(e => { oortxP = null; throw e; }));
  document.addEventListener('toggle', ev => {
    const det = ev.target; if (!det || !det.classList || !det.classList.contains('oortx') || !det.open) return;
    const slot = det.querySelector('.oortx-slot'); if (!slot || slot.dataset.done) return;
    loadOorText().then(d => {
      const x = d[slot.dataset.k]; slot.dataset.done = '1';
      if (!x) {
        const [author,work] = slot.dataset.k.split('|');
        const martin = /Sulpicius Severus/i.test(author) && /^Letter 3$/i.test(work);
        const url = martin ? 'https://en.wikisource.org/wiki/Nicene_and_Post-Nicene_Fathers:_Series_II/Volume_XI/Sulpitius_Severus/Letters/Letter_III' : null;
        const publicDomainSources = OOR_PUBLIC_DOMAIN_SOURCES[slot.dataset.k] || [];
        const publicDomainLinks = publicDomainSources.map(([label, link]) =>
          '<p><a target="_blank" rel="noopener noreferrer" href="'+esc(link)+'">Read source edition: '+esc(label)+'</a></p>'
        ).join('');
        // Search for the indexed author and work, not an invented modern Office excerpt.
        const query = [author, work, 'English translation'].filter(Boolean).join(' ');
        const search = 'https://www.google.com/search?q=' + encodeURIComponent(query);
        slot.innerHTML = '<p class="muted" style="font-size:.88rem;line-height:1.55">A verified translation of this appointed excerpt has not yet been bundled. The reference above is preserved; no substitute text is shown.</p>' +
          (url ? '<p><a target="_blank" rel="noopener noreferrer" href="'+url+'">Read public-domain Letter III (1894 translation)</a></p>' : '') +
          publicDomainLinks +
          (publicDomainSources.length ? '<p class="muted" style="font-size:.76rem">These historical source editions may use different wording or section boundaries from the officially appointed Office reading.</p>' : '') +
          '<p><a target="_blank" rel="noopener noreferrer" href="'+esc(search)+'">Search for this author and work</a></p>' +
          '<p class="muted" style="font-size:.76rem">Search results are external references, not verified texts appointed for this date.</p>';
        return;
      }
      const icel=x.rights==='icel-web-policy';
      // Required ICEL notices remain visible at both ends of the reading.
      // Longer provenance belongs in a closed disclosure, not the prayer flow.
      const notice=icel?`<p class="roman-office-credit">First Edition · ${esc(x.acknowledgment)}</p>`:'';
      const sourceLink=typeof x.sourceUrl==='string'&&/^https:\/\//i.test(x.sourceUrl)
        ?` <a href="${esc(x.sourceUrl)}" target="_blank" rel="noopener noreferrer">View source</a>`:'';
      const provenance=x.src||x.sourceUrl
        ?`<details class="oortx-source"><summary class="muted">Translation and source</summary><p class="muted" style="font-size:.76rem;line-height:1.5">${esc(x.src||'')}${sourceLink}</p></details>`:'';
      const historicalNotice=icel?'':'<p class="muted" style="font-size:.82rem">Historical translation, not the approved First Edition wording.</p>';
      slot.innerHTML = notice+historicalNotice+(x.title?`<h4>${esc(x.title)}</h4>`:'')+x.p.map(p => `<p style="font-family:var(--serif);font-size:1.1rem;line-height:1.7;margin:.65em 0">${esc(p).replace(/\\[(\\d+(?::\\d+)?)\\]/g, '<sup class="muted">$1</sup>')}</p>`).join('') + (x.responsory?`<div class="step"><div class="t">Responsory${x.responsoryRef?' · '+esc(x.responsoryRef):''}</div><div class="tx">${esc(x.responsory)}</div></div>`:'') + notice + provenance;
    }).catch(() => { slot.innerHTML = '<p class="muted" style="font-size:.8rem">The text could not be loaded. Ora needs to be online the first time you open it.</p>'; });
  }, true);
  /* ---------- Sarum Matins: the texts (matins.json) are loaded the first time Matins is opened ---------- */
  let matinsP = null;
  function loadMatins() {
    if (!matinsP) matinsP = fetch('matins.json').then(r => { if (!r.ok) throw new Error('http ' + r.status); return r.json(); }).then(d => { Hours.setMatins(d); return d; }).catch(e => { matinsP = null; throw e; });
    return matinsP;
  }
  document.addEventListener('toggle', ev => {
    const det = ev.target; if (!det || !det.classList || !det.classList.contains('matins-d') || !det.open) return;
    const slot = det.querySelector('.matins-slot'); if (!slot || slot.dataset.done) return;
    loadMatins().then(() => { slot.dataset.done = '1'; slot.innerHTML = Hours.sarumMatins(L, P(slot.dataset.d), window.Sarum); hydrateAsv(); })
      .catch(() => { slot.innerHTML = '<p class="muted" style="font-size:.8rem">Matins could not be loaded. Ora needs to be online the first time you open Matins; please try again when you have a connection.</p>'; });
  }, true);
  new MutationObserver(() => { hydrateAsv(); hydrateDo(); document.querySelectorAll('.office-readings-text details.oortx[open]:not([data-requested])').forEach(el => { el.dataset.requested='1'; el.dispatchEvent(new Event('toggle', {bubbles:true})); }); }).observe(document.getElementById('app'), { childList: true, subtree: true });

  function renderHeader() {
    const header = $('#hdr');
    let trigger = header.querySelector('[data-act="datepick"]');
    if (!trigger) {
      header.innerHTML = `<button class="ib" data-act="prev" aria-label="Previous day">‹</button><button class="date" data-act="datepick" aria-haspopup="dialog" style="flex:1;text-align:center"><b></b><span class="muted" style="font-size:.74rem"></span></button><button class="ib" data-act="next" aria-label="Next day">›</button>`;
      trigger = header.querySelector('[data-act="datepick"]');
    }
    // An asynchronous Today refresh can run between press and release.
    // Keep the date controls attached so the browser can finish the click.
    const dateLabel = fmtShort(st.date);
    trigger.setAttribute('aria-label', `Choose date, ${dateLabel}`);
    trigger.querySelector('b').textContent = dateLabel;
    trigger.querySelector('span').textContent = st.date === todayISO() ? 'Today' : 'Tap to choose date';
    const input = $('#dp');
    if (input && !$('#date-picker')?.open) input.value = st.date;
  }
  function setLitColour() {
    try {
      const v = dayInfo(st.date);
      // Use the selected rite's prayer-season color, matching its Today left dot and Calendar outer ring.
      // Reading and liturgy selections take precedence over the primary prayer rite.
      const rite = st.tab === 'readings' ? st.readRite
        : st.tab === 'liturgy' ? (st.liturgyView === 'byz' ? 'byz' : 'roman')
        : S.rite;
      const r = rite === 'sarum' ? v.sarum : rite === 'byz' ? v.byz : v.roman;
      const c = LiturgicalColors.season(r, rite).color;
      document.documentElement.style.setProperty('--lit', CALENDAR_CATEGORY_COLORS[c] || col(c));
    } catch (e) { /* keep the default */ }
  }
  let renderedView = '', pageTouchActive = false, pendingTouchRender = false;
  const detailKey = d => [d.closest('.step')?.id || '', d.className, d.querySelector(':scope > summary')?.textContent || '', d.dataset.cite || '', d.dataset.d || ''].join('|');
  function tabHeading() {
    const titles = {today:'Today', pray:'Divine Office', readings:'Daily Mass Readings', liturgy:'Sacred Liturgy', justice:'Catholic Social Teaching', more:'More', calendar:'Calendar'};
    return `<section class="tab-heading"><h1>${titles[st.tab]}</h1></section>`;
  }
  function render() {
    // Keep the touch target attached until the finger lifts. Replacing it
    // during an artwork/readings refresh interrupts the remaining touch events.
    if (pageTouchActive) { pendingTouchRender = true; return; }
    pendingTouchRender = false;
    const view = JSON.stringify([st.tab, st.date, S.rite, st.kind, st.shour, st.readRite, st.jtab]);
    const opened = new Map(view === renderedView ? [...document.querySelectorAll('#app details')].map(d => [detailKey(d), d.open]) : []);
    const active = document.activeElement;
    const activeDetail = active && active.matches('summary') ? detailKey(active.parentElement) : '';
    const focusSelector = active && active.matches('[data-act]') ? '[data-act="' + CSS.escape(active.dataset.act) + '"]' + ['v', 'd', 'i'].filter(k => active.dataset[k] != null).map(k => '[data-' + k + '="' + CSS.escape(active.dataset[k]) + '"]').join('') : '';
    setLitColour();
    renderHeader();
    document.querySelectorAll('#nav button').forEach(b => { b.classList.toggle('on', b.dataset.tab === st.tab); if (b.dataset.tab === st.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    const content = st.tab === 'today' ? viewToday() : st.tab === 'pray' ? viewPray() : st.tab === 'readings' ? viewReadings() : st.tab === 'liturgy' ? viewLiturgy() : st.tab === 'calendar' ? viewCalendar() : st.tab === 'justice' ? viewJustice() : viewMore();
    $('#app').innerHTML = tabHeading() + content;
    if (st.tab === 'liturgy' || st.tab === 'more') LiturgicalText.hydrate();
    document.querySelectorAll('.seg button[data-act], .legend button[data-act]').forEach(b => b.setAttribute('aria-pressed', b.classList.contains('on')));
    document.querySelectorAll('#app details').forEach(d => { const key = detailKey(d); if (opened.has(key)) d.open = opened.get(key); if (key === activeDetail && !active.isConnected) d.querySelector(':scope > summary')?.focus({ preventScroll: true }); });
    if (focusSelector && !active.isConnected) { const target = document.querySelector(focusSelector); if (target) target.focus({ preventScroll: true }); }
    renderedView = view;
    store.set('ora.navigation', { tab: st.tab, readRite: st.readRite, liturgyView: st.liturgyView });
  }

  /* ---------- audio (Web Speech API) ---------- */
  const A = { token: 0, paused: false, playing: false };
  function pickVoice() {
    if (!hasTTS) return null; const vs = speechSynthesis.getVoices();
    return vs.find(v => v.voiceURI === S.voice) || vs.find(v => /^en[-_]/i.test(v.lang) && /natural|enhanced|premium|samantha|daniel|serena|google uk/i.test(v.name)) || vs.find(v => /^en/i.test(v.lang)) || null;
  }
  const chunk = t => { const out = []; let cur = ''; for (const s of t.replace(/\s+/g, ' ').match(/[^.!?;:]+[.!?;:]*\s*/g) || [t]) { if ((cur + s).length > 180) { if (cur) out.push(cur); cur = s; } else cur += s; } if (cur) out.push(cur); return out; };
  function say(text) {
    return new Promise(res => {
      if (!hasTTS) return res();
      const my = A.token, parts = chunk(text); let i = 0;
      const next = () => { if (my !== A.token || i >= parts.length) return res(); const u = new SpeechSynthesisUtterance(parts[i++]); u.rate = S.rate; const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; } u.onend = next; u.onerror = () => res(); speechSynthesis.speak(u); };
      next();
    });
  }
  function stopAudio() { A.token++; A.playing = false; A.paused = false; if (hasTTS) speechSynthesis.cancel(); $('#player').classList.remove('show'); st.active = -1; }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function countdown(i, secs) {
    const my = A.token; let left = secs;
    while (left > 0 && my === A.token) { const e = $('#tm' + i); if (e) e.textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`; await wait(1000); if (!A.paused) left--; }
    const e = $('#tm' + i); if (e) e.textContent = `${Math.floor(secs / 60)}:${pad(secs % 60)}`;
  }
  async function playSession() {
    stopAudio(); const my = ++A.token; A.playing = true;
    const steps = stepsFor(S.rite, kindOf(S.rite), dayInfo(st.date));
    $('#player').classList.add('show'); $('#ppbtn').textContent = '❚❚';
    for (let i = 0; i < steps.length && my === A.token; i++) {
      if (steps[i].type === 'matinsgap') continue;
      st.active = i; $('#pname').textContent = steps[i].title;
      document.querySelectorAll('.step').forEach((e, j) => e.classList.toggle('on', j === i));
      const el = $('#st' + i); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await say(steps[i].text);
      if (steps[i].type === 'silence') await countdown(i, steps[i].seconds);
      else if (steps[i].type === 'quote' || steps[i].type === 'art') await wait(1500);
    }
    if (my === A.token) stopAudio();
  }

  /* ---------- settings dialog ---------- */
  function openSettings() {
    const d = $('#dlg'), vs = hasTTS ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : [];
    const sel = (id, label, opts, cur) => `<label for="${id}">${label}</label><select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    d.innerHTML = `<h3 id="settings-title">Settings</h3>
      ${sel('s_rite', 'Primary rite (prayer, quotes, hours)', Object.entries(RITES), S.rite)}
      ${sel('s_reading', 'Prayer and Scripture text size', [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['large', 'Large']], S.readingSize)}
      ${sel('s_asc', 'Roman: Ascension', [['thursday', 'Thursday · five US provinces'], ['sunday', 'Sunday · other US provinces']], S.ascension)}
      <p class="muted" style="font-size:.8rem;margin:4px 0 10px">U.S. calendar: Thursday in the provinces of Boston, Hartford, New York, Omaha and Philadelphia; Sunday elsewhere. Ora keeps the option you choose.</p>
      ${sel('s_corp', 'Roman: Corpus Christi', [['thursday', 'Thursday (universal)'], ['sunday', 'Sunday']], S.corpus)}
      ${sel('s_epi', 'Roman: Epiphany', [['jan6', 'January 6 (universal)'], ['sunday', 'Sunday (USA)']], S.epiphany)}
      ${sel('s_byzchurch', 'Byzantine Catholic calendar', [['ukrainian','Ukrainian Greek Catholic · Edmonton'],['melkite','Melkite Greek Catholic · Newton (2026 verified)']], S.byzChurch)}<p class="muted">Melkite dates are verified for 2026 only. Ukrainian uses verified Edmonton dates with a labelled New Westminster/calculated fallback. Canadian local obligations are identified separately from U.S. practice.</p>
      <div class="check"><input type="checkbox" id="s_lady" ${S.ladyDayTransfer ? 'checked' : ''}><label for="s_lady" style="margin:0;color:var(--ink)">Traditional calendar: move Lady Day out of Holy Week/Easter Octave</label></div>
      ${hasTTS ? `${sel('s_voice', 'Voice', [['', 'Automatic'], ...vs.map(v => [v.voiceURI, v.name + ' (' + v.lang + ')'])], S.voice)}<label for="s_rate">Speech speed: <span id="s_rv">${S.rate}</span></label><input type="range" id="s_rate" min="0.6" max="1.3" step="0.05" value="${S.rate}">` : ''}
      <div class="row" style="margin-top:14px"><button class="btn fill" data-act="savesettings">Save</button><button class="btn" data-act="closedlg">Cancel</button></div>`;
    d.showModal();
    const r = $('#s_rate', d); if (r) r.oninput = () => $('#s_rv', d).textContent = r.value;
  }
  function saveSettings() {
    const g = id => { const e = $('#' + id); return e ? e.value : null; };
    const previousAscension = S.ascension;
    const previousEpiphany = S.epiphany;
    Object.assign(S, { rite: g('s_rite'), ascension: g('s_asc'), corpus: g('s_corp'), epiphany: g('s_epi'), byzChurch: g('s_byzchurch') || S.byzChurch, byzLiturgyChurch: g('s_byzchurch') || S.byzChurch, byzAnna: 'default', readingSize: g('s_reading'), byzPascha: 'gregorian', byzOldCal: false, ladyDayTransfer: $('#s_lady').checked });
    if (S.ascension !== previousAscension) {
      for (const date of Object.keys(ASCENSION_READINGS_2027)) delete st.readings[date];
    }
    if (S.epiphany !== previousEpiphany) {
      for (const date of Object.keys(EPIPHANY_READINGS_2027)) delete st.readings[date];
    }
    if ($('#s_voice')) { S.voice = g('s_voice'); S.rate = +g('s_rate'); }
    applyReadingSize(); save(); infoCache.clear(); $('#dlg').close(); render();
  }

  /* ---------- events ---------- */
  function selectDate(iso, followToday = false) {
    if (iso !== st.date) st.christmasMassForm = 'default';
    st.date = iso;
    st.followToday = followToday;
  }
  function syncCurrentDate() {
    const today = todayISO();
    if (!st.followToday || st.date === today) return false;
    selectDate(today, true);
    st.month = null;
    return true;
  }
  function selectChristmasMassForm(button) {
    const form = button.dataset.v;
    const controls = button.closest('[data-christmas-mass-forms]');
    const forms = CHRISTMAS_MASS_FORMS[st.date];
    if (!forms || !controls || st.christmasMassForm === form || (form !== 'default' && !Object.hasOwn(forms.alternatives, form))) return;
    st.christmasMassForm = form;
    for (const option of controls.querySelectorAll('button')) {
      option.classList.toggle('on', option === button);
      option.setAttribute('aria-pressed', String(option === button));
    }
    const inline = controls.closest('[data-inline-mass-readings]');
    if (inline) inline.querySelector('[data-christmas-mass-label]').textContent = christmasFormLabel(st.date, form);
    controls.nextElementSibling.outerHTML = romanReadingsHTML(st.date, !inline);
  }
  function openTab(tab, fromSwipe = false) {
    syncCurrentDate();
    if (tab !== st.tab || tab === 'more') st.savedOffice = false;
    st.tab = tab; render(); window.scrollTo(0, 0);
    if (fromSwipe) $('#app').focus({preventScroll:true});
  }
  // One-finger horizontal swipes follow the visible navigation. Vertical
  // scrolling, selection, pinch zoom, controls and nested scrollers keep theirs.
  {
    const surface = $('#app');
    let gesture = null;
    const selecting = () => !!window.getSelection()?.toString();
    const blocked = target => {
      if (target.closest('input,select,textarea,label,audio,video,iframe,canvas,[contenteditable]:not([contenteditable="false"]),[data-no-swipe]')) return true;
      for (let el = target; el && el !== surface; el = el.parentElement) {
        const style = getComputedStyle(el);
        if ((el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(style.overflowX)) ||
            (el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(style.overflowY))) return true;
      }
      return false;
    };
    surface.addEventListener('touchstart', e => {
      pageTouchActive = true;
      gesture = null;
      if (e.touches.length !== 1 || document.querySelector('dialog[open]') || selecting() || blocked(e.target)) return;
      const t = e.touches[0];
      if (t.clientX < 24) return; // Reserve the browser's back edge; allow left swipes from the right edge.
      gesture = {id:t.identifier,x:t.clientX,y:t.clientY,time:performance.now(),tab:st.tab,horizontal:false};
    }, {passive:true});
    surface.addEventListener('touchmove', e => {
      if (!gesture) return;
      const t = [...e.touches].find(t => t.identifier === gesture.id);
      if (e.touches.length !== 1 || !t || selecting() || performance.now() - gesture.time > 1000) { gesture = null; return; }
      const dx = Math.abs(t.clientX - gesture.x), dy = Math.abs(t.clientY - gesture.y);
      if (!gesture.horizontal) {
        if (dy > 20 && dy > dx * 1.3) { gesture = null; return; }
        if (dx >= 16 && dx >= dy * 1.15) gesture.horizontal = true;
      }
      if (gesture.horizontal && e.cancelable) e.preventDefault();
    }, {passive:false});
    surface.addEventListener('touchend', e => {
      const start = gesture; gesture = null;
      if (!start || e.touches.length || start.tab !== st.tab || selecting() || document.querySelector('dialog[open]') || performance.now() - start.time > 1000) return;
      const t = [...e.changedTouches].find(t => t.identifier === start.id); if (!t) return;
      const dx = t.clientX - start.x, dy = t.clientY - start.y;
      if (Math.abs(dx) < Math.max(56,Math.min(80,innerWidth * .16)) || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      const tabs = [...document.querySelectorAll('#nav [data-tab]')].map(b => b.dataset.tab);
      const i = tabs.indexOf(st.tab), next = i + (dx < 0 ? 1 : -1);
      if (i < 0 || next < 0 || next >= tabs.length) return;
      if (e.cancelable) e.preventDefault();
      openTab(tabs[next], true);
    }, {passive:false});
    surface.addEventListener('touchcancel', () => { gesture = null; }, {passive:true});
    const flushTouchRender = () => {
      if (!pageTouchActive && pendingTouchRender && !selecting()) render();
    };
    const finishTouch = e => {
      if (e.type === 'touchcancel' || !e.touches.length) {
        pageTouchActive = false;
        // Finish the swipe handler first; its navigation render consumes any
        // pending refresh. Also handle touches ending outside the main area.
        setTimeout(flushTouchRender, 0);
      }
    };
    document.addEventListener('touchend', finishTouch, {capture:true,passive:true});
    document.addEventListener('touchcancel', finishTouch, {capture:true,passive:true});
    document.addEventListener('selectionchange', flushTouchRender);
    window.addEventListener('blur', () => { gesture = null; pageTouchActive = false; flushTouchRender(); });
  }
  let timer = null;
  document.addEventListener('click', e => {
    const tb = e.target.closest('[data-tab]'); if (tb) { openTab(tb.dataset.tab); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, v = b.dataset.v;
    switch (a) {
      case 'prev': selectDate(addISO(st.date, -1)); st.month = null; break;
      case 'next': selectDate(addISO(st.date, 1)); st.month = null; break;
      case 'today': selectDate(todayISO(), true); st.month = null; break;
      case 'datepick': {
        const picker = $('#date-picker');
        if (picker && !picker.open) {
          $('#dp').value = st.date;
          picker.showModal();
        }
        return;
      }
      case 'byzchoice': if (!['ukrainian','melkite'].includes(v)) return; S.byzChurch = v; S.byzLiturgyChurch = v; save(); infoCache.clear(); break;
      case 'rr': st.readRite = v; break;
      case 'christmasMassForm': selectChristmasMassForm(b); return;
      case 'goReadings': st.readRite=v==='byz'?'byz':'roman'; openTab('readings'); return;
      case 'jtab': st.jtab = v; break;
      case 'rite': if (!Object.hasOwn(RITES, v)) return; S.rite = v; st.readRite = v; save(); break;
      case 'kind': if (!['morning','evening','night'].includes(v)) return; st.kind = v; break;
      case 'prayview': st.prayView = v === 'mass' ? 'mass' : 'office'; break;
      case 'liturgyview': st.liturgyView = v === 'byz' ? 'byz' : 'mass'; break;
      case 'manualBook': {
        const current=LiturgySchedule.service(st.date,S.byzLiturgyChurch);
        if(st.tab!=='liturgy'||st.liturgyView!=='byz'||current.id!=='unknown'||current.verification!=='unavailable'||!['chrysostom','basil','presanctified'].includes(v))return;
        st.manualBook={date:st.date,church:S.byzLiturgyChurch,id:v};break;
      }
      case 'shour': st.shour = v; break;
      case 'goPray': st.kind = ['morning','evening','night'].includes(b.dataset.k) ? b.dataset.k : 'morning'; st.tab = 'pray'; window.scrollTo(0, 0); break;
      case 'qnext': st.quoteShift++; break;
      case 'pnext': st.popeShift++; break;
      case 'artnext': {
        const deck=SacredArt.order(C.ART,S.rite,st.date,tagsFor(dayInfo(st.date)));
        const key=b.closest('.art')?.dataset.artKey;
        const index=deck.findIndex(a=>a.q===key);
        st.artShift=index<0?st.artShift+1:index+1;break;
      }
      case 'mprev': st.month.m--; if (st.month.m < 0) { st.month.m = 11; st.month.y--; } break;
      case 'mnext': st.month.m++; if (st.month.m > 11) { st.month.m = 0; st.month.y++; } break;
      case 'layer': st.layers[v] = !st.layers[v]; break;
      case 'pick': selectDate(b.dataset.d); break;
      case 'theme': if(['light','dark','system'].includes(v)){S.theme=v;save();applyTheme();} break;
      case 'saved-office': {
        if (st.tab !== 'more') return;
        st.savedOffice = v === 'open';
        render();
        window.scrollTo(0, 0);
        document.querySelector(st.savedOffice ? '.more-office-book summary' : '[data-act="saved-office"]')?.focus();
        return;
      }
      case 'settings': openSettings(); return;
      case 'savesettings': saveSettings(); return;
      case 'closedlg': $('#dlg').close(); return;
      case 'say': { stopAudio(); const my = ++A.token; say(decodeURIComponent(b.dataset.say)); return; }
      case 'play': playSession(); return;
      case 'stop': stopAudio(); return;
      case 'pp': if (!hasTTS) return; if (A.paused) { speechSynthesis.resume(); A.paused = false; $('#ppbtn').textContent = '❚❚'; } else { speechSynthesis.pause(); A.paused = true; $('#ppbtn').textContent = '▶'; } return;
      case 'timer': { const i = +b.dataset.i; A.token++; countdown(i, +b.dataset.s); return; }
    }
    render();
  });
  document.addEventListener('keydown', e => { const el = e.target.closest('.glance .gl[role="button"]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); el.click(); } });
  const datePicker = $('#date-picker');
  datePicker?.addEventListener('submit', e => {
    e.preventDefault();
    const field = $('#dp'), date = field.value;
    if (e.submitter?.value === 'apply') {
      if (!date || !field.validity.valid) return;
      const changed = date !== st.date;
      selectDate(date);
      if (changed) {
        st.month = null;
        render();
      }
    }
    field.value = st.date;
    datePicker.close();
  });
  datePicker?.addEventListener('cancel', () => { $('#dp').value = st.date; });
  datePicker?.addEventListener('close', () => {
    // Closing queues an event. A later opening owns its own draft and focus.
    if (datePicker.open) return;
    $('#hdr [data-act="datepick"]')?.focus({preventScroll:true});
  });
  if (hasTTS) speechSynthesis.onvoiceschanged = () => { };

  // Refresh Today at local midnight. Other open tabs can finish what they
  // are showing until the next navigation or return to the app.
  let dateRolloverTimer;
  function scheduleDateRollover() {
    clearTimeout(dateRolloverTimer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    dateRolloverTimer = setTimeout(() => {
      if (document.visibilityState === 'visible' && st.tab === 'today' && syncCurrentDate()) render();
      scheduleDateRollover();
    }, midnight - now);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (syncCurrentDate()) render();
    scheduleDateRollover();
  });
  scheduleDateRollover();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshReadingsFeed(); });
  setInterval(refreshReadingsFeed, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', retryMissingDoAudio);
  setInterval(retryMissingDoAudio, 5 * 60 * 1000);
  window.addEventListener('online', () => {
    refreshReadingsFeed();
    retryMissingDoAudio();
  });
  // Check the published build, not the GitHub commit: Pages can lag behind.
  // A visible notice avoids interrupting someone halfway through a prayer.
  const APP_BUILD = 'ora-v918';
  let updateShown = false;
  async function checkForPublishedUpdate() {
    if (document.visibilityState !== 'visible' || updateShown) return;
    try {
      const response = await fetch('sw.js?update-check=' + Date.now(), { cache: 'no-store' });
      if (!response.ok) return;
      const match = (await response.text()).match(/const V = ['"](ora-v\d+)['"]/);
      // A delayed Pages deployment can briefly serve an older worker.
      // Only offer an update when the published build is newer.
      if (!match || Number(match[1].slice(5)) <= Number(APP_BUILD.slice(5))) return;
      // The page can be backgrounded while the published-version request is in flight.
      // Only show a notice when Ora is visible, and avoid overlapping duplicates.
      if (document.visibilityState !== 'visible' || updateShown) return;
      updateShown = true;
      const notice = document.createElement('div');
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(86px + env(safe-area-inset-bottom, 0px));z-index:1000;background:var(--card);color:var(--ink);border:1px solid var(--lit);border-radius:12px;padding:12px 14px;box-shadow:0 4px 22px #0007;display:flex;align-items:center;justify-content:space-between;gap:12px';
      notice.innerHTML = '<span>New Ora update available</span><button type="button" class="btn fill">Update now</button>';
      const updateButton = notice.querySelector('button');
      updateButton.addEventListener('click', async () => {
        if (updateButton.disabled) return;
        updateButton.disabled = true;
        updateButton.textContent = 'Updating...';
        store.set('ora.navigation', { tab: st.tab, readRite: st.readRite, liturgyView: st.liturgyView });
        const worker = navigator.serviceWorker;
        let onControllerChange;
        const controllerChange = new Promise(resolve => {
          onControllerChange = () => resolve();
          worker?.addEventListener('controllerchange', onControllerChange);
        });
        const activeBuild = async () => {
          if (!worker?.controller || typeof MessageChannel === 'undefined') return null;
          return await new Promise(resolve => {
            const channel = new MessageChannel();
            const timer = setTimeout(() => { channel.port1.close(); resolve(null); }, 600);
            channel.port1.onmessage = event => {
              clearTimeout(timer);
              channel.port1.close();
              resolve(event.data?.type === 'ORA_VERSION' ? event.data.version : null);
            };
            try { worker.controller.postMessage({ type: 'ORA_VERSION_QUERY' }, [channel.port2]); }
            catch (_) { clearTimeout(timer); channel.port1.close(); resolve(null); }
          });
        };
        try {
          const reg = await worker?.getRegistration();
          if (reg) await reg.update();
        } catch (_) { /* keep the current prayer open if activation cannot finish */ }
        const meetsOfferedBuild = (build, offered) => /^ora-v\d+$/.test(build || '') && /^ora-v\d+$/.test(offered || '') && Number(build.slice(5)) >= Number(offered.slice(5));
        let activated = meetsOfferedBuild(await activeBuild(), match[1]);
        if (!activated) {
          await Promise.race([
            controllerChange,
            new Promise(resolve => setTimeout(resolve, 5000))
          ]);
          // Another release may supersede the notice while this page is open.
          // Reload only after a worker identifies itself as at least that build.
          activated = meetsOfferedBuild(await activeBuild(), match[1]);
        }
        worker?.removeEventListener('controllerchange', onControllerChange);
        if (activated) {
          const { tab, date, followToday, readRite, liturgyView, kind, shour } = st;
          try {
            history.replaceState({ ...history.state, oraUpdateResume: { tab, date, followToday, readRite, liturgyView, kind, shour, rite: S.rite } }, '');
          } catch (_) { /* an unavailable handoff must not prevent updating */ }
          location.reload();
          return;
        }
        notice.querySelector('span').textContent = 'Update not ready. Check your connection and retry.';
        updateButton.textContent = 'Retry update';
        updateButton.disabled = false;
      });
      document.body.appendChild(notice);
    } catch (_) { /* offline */ }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForPublishedUpdate(); });
  setInterval(checkForPublishedUpdate, 60000);
  setTimeout(checkForPublishedUpdate, 12000);
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();




