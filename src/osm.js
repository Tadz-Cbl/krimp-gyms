// What we know of the way gyms are drawn on OpenStreetMap: which places are gyms open to visitors, and what to call their town.
// A place left out by mistake is easy to add by hand; a crag or a school wall in the list sends people to a closed door. When in doubt, it is left out.
import { distance, plain } from './gyms.js';

const LOOKS_LIKE_A_GYM = /climb|bould|bloc|blok|blocs|escal|grimp|klim|klatr|klatre|klatt|klätt|kletter|arramp|rocodrom|rocòdrom|búlder|bulder|wspin|lezec|lezeck|stena|stěna|sten[aě]|mászó|maszo|falmász|kiipei|laipio|kāpš|ronim|penja|plezal|escalad|αναρρ|катер|скал|penjač|alpin|vertical|vertikal|boulder|crux|rock|roc\b/i;
const NOT_A_GYM = /via ferrata|high ?ropes|zip ?(wire|line|coaster)|\bswing\b|\btrail\b|parco acrobatico|all.aperto|outdoor|plein air|im freien|climbing hut|jungle ?park|monkey ?park|seilpark|freizeitpark|standing stones|summer |hochseil|kletterwald|waldseil|seilgarten|klimbos|klimpark|klimwoud|accrobranche|adventure park|abenteuerpark|parc ?aventure|parco avventura|treetop|tree ?top|linový park|lanový|lanové|park linowy|høyt og lavt|klatrepark|klatreskov|klätterpark|höghöjd|seikkailu|spielplatz|playground|spelplats|kinderspiel|trampolin|laser|paintball|go ape|minigolf|swimming|schwimm|piscin|zwembad|kindergarten|(grund|haupt|real|volks|mittel)schule|école primaire|scuola (primaria|media|elementare)|kletterturm|klimtoren|climbing tower|klettersteig|^(ehem|former|ex |closed|geschlossen|fermée?\b)|\btennis\b|alpinist hut|refuge/i;
// halls that belong to a town or a school, with a wall in a corner
const SPORTS_HALL = /gymnase|gymnasium|halle? des sports|salles? de sports?|salle (polyvalente|omnisports?)|(centre|complexe|espace|pôle|palais) (multi)?(sportif|sports?)|collège|lycée|universit|hochschule|schule\b|sporthal|turnhal|mehrzweck|sport(zentrum|centrum|centret|park|halle|hall|center|centre|anlage|pavillon)\b|leisure cent|sports? (cent|hall|complex|club)|recreation cent|community|college|school|academy|polideportivo|poliesportiu|pabell[oó]n|pavell[oó]|pavilh|palazzetto|palasport|palestra comunale|centro sportivo|complejo|complexo|instituto|colegio|escola|hala (sportowa|widowiskowo)|osir\b|mosir|szkoł|sportovn[ií] (hala|are[aá]l|centrum)|sokol|tělocvičn|telocvičň|základn|idrott|idræt|idrett|flerbruks|skole|skola|urheilu|liikunta|koulu|sportcsarnok|iskola|sportska dvorana|športna dvorana|osnovna|κλειστό|γυμναστήριο|sala (de sport|sporturilor)|spordi(hall|keskus)|sporta (halle|centrs)|sporto (centras|salė)/i;
// climbing as a children's game
const FOR_FUN = /hapik|clip ?.?n.? ?climb|clip and climb|kids|kinder|children|enfants|jump|ninja|fun ?(park|city|world|climb)|play ?(park|land|zone)|soft ?play|escape ?(room|game)/i;
// the same words name parks in the trees and real gyms
const ADVENTURE = /avontur|abenteuer|aventur|avventur|adventure/i;
// the office of a club, not its wall
const CLUB = /^(cai|cas|caf|öav|dav)$|federaci[oó]n?|federazione|club alpin|alpine club|alpenverein$|speleo|^sektion |bergsteiger/i;
const NAMES_A_ROOM = /(climb|bould|escalad|grimp|klatr|kletter|arrampic|wspinacz|klim)\S*.{0,12}(hall|halle|cent|gym|zentrum|centrum|zaal|hal\b|schule|school|senter|club|klub|room)|boulderhal|kletterhal|klimzaal|klimhal|salle d.escalade|salle de (bloc|grimpe)/i;
// next to climbing, these are the other rooms of a climbing gym
const BESIDE = new Set(['climbing', 'bouldering', 'bouldern', 'fitness', 'yoga', 'pilates', 'parkour', 'parcour', 'ninja', 'multi', 'exercise', 'running', 'weightlifting', 'slackline', 'slacklining', 'calisthenics', 'crossfit', 'functional_training', 'gymnastics', 'rock_climbing', 'sauna', 'dance']);
const GENERIC = new Set(['climbing', 'climbing wall', 'climbing gym', 'climbing centre', 'climbing hall', 'bouldering', 'boulder', 'boulderhalle', 'boulderraum', 'kletterhalle', 'kletterwand', 'kletterturm', 'klimwand', 'klimmuur', 'klimhal', 'klimzaal', 'rocodromo', 'parete di arrampicata', 'palestra di arrampicata', 'palestra', 'escalade', 'mur d escalade', 'salle d escalade', 'scianka wspinaczkowa', 'lezecka stena', 'horolezecka stena', 'umela stena', 'maszofal', 'falmaszas', 'falmaszok', 'rocodrom', 'boulder halle', 'av kletterhalle', 'umela lezecka stena', 'boulderpark', 'bouldering wall', 'indoor climbing', 'climbing club', 'klatrevaeg', 'klatrevegg', 'klatrehall', 'klattervagg', 'klatterhall', 'sporthalle', 'turnhalle', 'sports hall', 'gym']);
const sports = text => text.split(/[;,]/).map(s => s.trim()).filter(Boolean);

// many crags are drawn as sports centres: without one of these, nothing shows that people are welcomed there
const WELCOMES = ['website', 'contact:website', 'url', 'opening_hours', 'phone', 'contact:phone', 'email', 'contact:email', 'contact:facebook', 'contact:instagram', 'brand'];
const welcomes = tags => WELCOMES.some(key => tags[key]) || (LOOKS_LIKE_A_GYM.test(tags.name) && (tags.indoor === 'yes' || (tags.building && tags.building !== 'roof')));
const ROOM = /climbing (gym|cent|hall|wall)|boulder|bloc\b|\bclimbing\b(?! (area|spot|site|crag|route|sector|tower|wall$))|salle d.escalade|salle de grimpe|kletter(halle|zentrum)|klim(zaal|hal|centrum)|klatre(hal|senter|klub)|klätter(hall|centr)|rocódromo|rocodromo|rocòdrom|indoor|ściank|centrum wspin|lezeck|falmászó|mászóterem|kiipeilykeskus|kiipeilyhalli|ronimaal/i;
const CRAG_SITE = /thecrag|bergsteigen\.com|27crags|camptocamp|climbing-?topo|mountainproject|falesia|climbook|topo-escalade|climbingaway|climbing-?away|ffme\.fr\/sne|\/site-escalade|isereoutdoor/i;

export function reason(tags) {
  const name = tags.name || '', list = sports(tags.sport);
  if (!name) return 'no name';
  if ([name, tags.alt_name, tags.official_name].some(n => NOT_A_GYM.test(n || ''))) return 'another activity';
  if (FOR_FUN.test(name) || FOR_FUN.test(tags.brand || '')) return 'a game for children';
  if (/kletterpark/i.test(name) && !/indoor|halle/i.test(name) && tags.indoor !== 'yes') return 'another activity';
  if (ADVENTURE.test(name) && tags.indoor !== 'yes' && !LOOKS_LIKE_A_GYM.test(name)) return 'another activity';
  if (CLUB.test(name) && !NAMES_A_ROOM.test(name)) return 'a club';
  if (tags.building === 'office' && !LOOKS_LIKE_A_GYM.test(name)) return 'a building, nothing says it is a gym';
  if (['school', 'bridge', 'transformer_tower', 'kindergarten', 'university'].includes(tags.building) && !NAMES_A_ROOM.test(name)) return 'a building, nothing says it is a gym';
  if (SPORTS_HALL.test(name) && !/climb|bould|kletter(halle|zentrum|centrum)|klim(zaal|hal|centrum)|klatre(hal|senter)|escalad|grimp|arrampicat|rocodrom|wspin/i.test(name)) return 'a sports hall';
  if (/^(le )?(mur|pan|structure|plateforme) |^kletterwand|^climbing wall|^parete|^muro d|^palestra (artificiale )?di roccia|^torre |^(es |mini-?)?roc[oòó]dro|^zona d.escalad|^klatrevegg|^klimmuur|^ścian/i.test(name) && !WELCOMES.some(key => tags[key])) return 'a wall on its own';
  if (/\(\d[abc+-]*\)$|\b(crag|falesia|falaise|klettergarten|sector|settore|falaises|carri[eè]re|falesie|felsen|quarry|rocher|rochers|site d.escalade)\b/i.test(name) && !(NAMES_A_ROOM.test(name) && tags.website) || CRAG_SITE.test(tags.website || '')) return 'a crag or a route';
  if (GENERIC.has(plain(name)) && !(tags.website && tags.opening_hours)) return 'the name says only what it is';
  if (['private', 'no'].includes(tags.access)) return 'private';
  if (tags.indoor !== 'yes' && (tags.indoor === 'no' || tags.covered === 'no' || (tags.outdoor === 'yes' && !tags.building && !/hall|zentrum|cent(re|er|rum)|gym|zaal|sala |salle/i.test(name)) || /boulder ?-?(park|anlage|block|fels)/i.test(name) || tags.landuse === 'quarry' || tags.location === 'outdoor')) return 'outdoors';
  if (tags.indoor !== 'yes' && ((tags.opening_hours === '24/7' && (tags.fee === 'no' || !tags.website)) || (!tags.building && /sunset|dawn|dusk/.test(tags.opening_hours || '')))) return 'outdoors';
  if (tags.disused === 'yes' || tags.abandoned === 'yes' || ['closed', 'off'].includes(tags.opening_hours)) return 'closed';
  if (tags.amenity && /school|university|kindergarten|college/.test(tags.amenity)) return 'school';
  if (tags.building === 'no' || tags.man_made === 'tower' || tags.building === 'tower') return 'tower';
  if (list.length > 3 && !LOOKS_LIKE_A_GYM.test(name) && !(/climbing|bouldering/.test(list[0]) && list.every(s => BESIDE.has(s)))) return 'sports centre';
  if (!tags.leisure && tags.indoor !== 'yes' && !LOOKS_LIKE_A_GYM.test(name) && !tags.website && !tags['contact:website']) return 'a building, nothing says it is a gym';
  if (!welcomes(tags) && !ROOM.test(name)) return 'nothing shows that people are welcomed there';
  if (list.length > 1 && !/climbing|bouldering/.test(list[0]) && !LOOKS_LIKE_A_GYM.test(name)) return 'climbing is not the first activity';
  if (list.some(s => /adventure|ropes|via_ferrata/.test(s)) && !NAMES_A_ROOM.test(name)) return 'adventure park';
  return '';
}

// the nearest town, a big one from further away than a village: what people would call the town of the gym
const REACH = { city: 9, town: 3.5, village: 1.6 };
/** How much a drawing says about the gym: of two drawings of the same one, the best is kept. */
export const detail = tags => (tags.website || tags['contact:website'] ? 4 : 0) + (tags.opening_hours ? 2 : 0) + (tags.leisure ? 1 : 0) + (NAMES_A_ROOM.test(tags.name || '') ? 1 : 0);
export const isTown = e => e.type === 'node' && e.tags.place in REACH && !e.tags.sport;
/** The nearest town, undefined when there is none. */
export const townOf = (gym, towns) => towns.map(t => [distance(gym, t) / REACH[t.tags.place], t]).sort((a, b) => a[0] - b[0])[0]?.[1];
export const latin = text => text && !/[\u0370-\u03ff\u0400-\u04ff]/.test(text);
// a town written BARCELONA or Vihti/Otalampi, a postal district as in Praha 5
export const tidyTown = text => { const t = text.trim().replace(/^'s-Gravenhage$/, 'Den Haag').replace(/\/\S.*$/, m => (text.includes(' / ') ? m : '')).replace(/^(Praha|Dublin|Wien|Budapest|Bratislava) \d+.*$/, '$1'); return t.length > 3 && t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase()) : t; };
export const nameOf = tags => (latin(tags.name) ? tags.name : tags['name:en'] || tags.int_name || tags['name:latin'] || tags['name:sr-Latn'] || tags.name);

export function website(tags) {
  const url = (tags.website || tags['contact:website'] || tags.url || '').split(';')[0].trim();
  try { const u = new URL(/^https?:/i.test(url) ? url : `https://${url}`); return url && u.hostname.includes('.') ? u.href.replace(/\/$/, '') : ''; } catch { return ''; }
}
