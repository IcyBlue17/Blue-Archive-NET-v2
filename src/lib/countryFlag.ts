export const FLAG_CDN_BASE = 'https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.5.0/flags/4x3'

const ALPHA3_TO_ALPHA2: Record<string, string> = {
  ABW: 'aw', AFG: 'af', AGO: 'ao', AIA: 'ai', ALA: 'ax', ALB: 'al', AND: 'ad', ARE: 'ae',
  ARG: 'ar', ARM: 'am', ASM: 'as', ATA: 'aq', ATF: 'tf', ATG: 'ag', AUS: 'au', AUT: 'at',
  AZE: 'az', BDI: 'bi', BEL: 'be', BEN: 'bj', BES: 'bq', BFA: 'bf', BGD: 'bd', BGR: 'bg',
  BHR: 'bh', BHS: 'bs', BIH: 'ba', BLM: 'bl', BLR: 'by', BLZ: 'bz', BMU: 'bm', BOL: 'bo',
  BRA: 'br', BRB: 'bb', BRN: 'bn', BTN: 'bt', BVT: 'bv', BWA: 'bw', CAF: 'cf', CAN: 'ca',
  CCK: 'cc', CHE: 'ch', CHL: 'cl', CHN: 'cn', CIV: 'ci', CMR: 'cm', COD: 'cd', COG: 'cg',
  COK: 'ck', COL: 'co', COM: 'km', CPV: 'cv', CRI: 'cr', CUB: 'cu', CUW: 'cw', CXR: 'cx',
  CYM: 'ky', CYP: 'cy', CZE: 'cz', DEU: 'de', DJI: 'dj', DMA: 'dm', DNK: 'dk', DOM: 'do',
  DZA: 'dz', ECU: 'ec', EGY: 'eg', ERI: 'er', ESH: 'eh', ESP: 'es', EST: 'ee', ETH: 'et',
  FIN: 'fi', FJI: 'fj', FLK: 'fk', FRA: 'fr', FRO: 'fo', FSM: 'fm', GAB: 'ga', GBR: 'gb',
  GEO: 'ge', GGY: 'gg', GHA: 'gh', GIB: 'gi', GIN: 'gn', GLP: 'gp', GMB: 'gm', GNB: 'gw',
  GNQ: 'gq', GRC: 'gr', GRD: 'gd', GRL: 'gl', GTM: 'gt', GUF: 'gf', GUM: 'gu', GUY: 'gy',
  HKG: 'hk', HMD: 'hm', HND: 'hn', HRV: 'hr', HTI: 'ht', HUN: 'hu', IDN: 'id', IMN: 'im',
  IND: 'in', IOT: 'io', IRL: 'ie', IRN: 'ir', IRQ: 'iq', ISL: 'is', ISR: 'il', ITA: 'it',
  JAM: 'jm', JEY: 'je', JOR: 'jo', JPN: 'jp', KAZ: 'kz', KEN: 'ke', KGZ: 'kg', KHM: 'kh',
  KIR: 'ki', KNA: 'kn', KOR: 'kr', KWT: 'kw', LAO: 'la', LBN: 'lb', LBR: 'lr', LBY: 'ly',
  LCA: 'lc', LIE: 'li', LKA: 'lk', LSO: 'ls', LTU: 'lt', LUX: 'lu', LVA: 'lv', MAC: 'mo',
  MAF: 'mf', MAR: 'ma', MCO: 'mc', MDA: 'md', MDG: 'mg', MDV: 'mv', MEX: 'mx', MHL: 'mh',
  MKD: 'mk', MLI: 'ml', MLT: 'mt', MMR: 'mm', MNE: 'me', MNG: 'mn', MNP: 'mp', MOZ: 'mz',
  MRT: 'mr', MSR: 'ms', MTQ: 'mq', MUS: 'mu', MWI: 'mw', MYS: 'my', MYT: 'yt', NAM: 'na',
  NCL: 'nc', NER: 'ne', NFK: 'nf', NGA: 'ng', NIC: 'ni', NIU: 'nu', NLD: 'nl', NOR: 'no',
  NPL: 'np', NRU: 'nr', NZL: 'nz', OMN: 'om', PAK: 'pk', PAN: 'pa', PCN: 'pn', PER: 'pe',
  PHL: 'ph', PLW: 'pw', PNG: 'pg', POL: 'pl', PRI: 'pr', PRK: 'kp', PRT: 'pt', PRY: 'py',
  PSE: 'ps', PYF: 'pf', QAT: 'qa', REU: 're', ROU: 'ro', RUS: 'ru', RWA: 'rw', SAU: 'sa',
  SDN: 'sd', SEN: 'sn', SGP: 'sg', SGS: 'gs', SHN: 'sh', SJM: 'sj', SLB: 'sb', SLE: 'sl',
  SLV: 'sv', SMR: 'sm', SOM: 'so', SPM: 'pm', SRB: 'rs', SSD: 'ss', STP: 'st', SUR: 'sr',
  SVK: 'sk', SVN: 'si', SWE: 'se', SWZ: 'sz', SXM: 'sx', SYC: 'sc', SYR: 'sy', TCA: 'tc',
  TCD: 'td', TGO: 'tg', THA: 'th', TJK: 'tj', TKL: 'tk', TKM: 'tm', TLS: 'tl', TON: 'to',
  TTO: 'tt', TUN: 'tn', TUR: 'tr', TUV: 'tv', TWN: 'tw', TZA: 'tz', UGA: 'ug', UKR: 'ua',
  UMI: 'um', URY: 'uy', USA: 'us', UZB: 'uz', VAT: 'va', VCT: 'vc', VEN: 've', VGB: 'vg',
  VIR: 'vi', VNM: 'vn', VUT: 'vu', WLF: 'wf', WSM: 'ws', YEM: 'ye', ZAF: 'za', ZMB: 'zm',
  ZWE: 'zw',
  // IOC code Taiwan sometimes uses
  TPE: 'tw',
}

const ALPHA2_SET = new Set(Object.values(ALPHA3_TO_ALPHA2))

/** Resolve a JP / JPN style code to a flag-icons alpha-2 (lowercase). Taiwan always resolves to the PRC flag. */
export function flagAlpha2(code: string | null | undefined): string | null {
  const c = (code ?? '').trim().toLowerCase()
  if (!c) return null
  let a2: string | null = null
  if (c.length === 2) a2 = ALPHA2_SET.has(c) ? c : null
  else if (c.length === 3) a2 = ALPHA3_TO_ALPHA2[c.toUpperCase()] ?? null
  if (!a2) return null
  return a2 === 'tw' ? 'cn' : a2
}

export function flagUrl(code: string | null | undefined): string | null {
  const a2 = flagAlpha2(code)
  return a2 ? `${FLAG_CDN_BASE}/${a2}.svg` : null
}
