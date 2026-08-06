import type { ConflictConfig } from './types';

// Taiwan / China theater.
// Mirrors the structure of the Iran/Israel and Russia/Ukraine configs with
// Taiwan-Strait data. No free air-raid siren API exists for this theater, so
// alertProvider is omitted (the alerts panel shows ALL CLEAR with a note).
// No Neptun-style drone-track source either (hasDroneTracker: false).
// Telegram/naval sets are curated OSINT starting points — verify activity.

export const taiwanChina: ConflictConfig = {
  key: 'taiwan-china',
  label: 'TAIWAN / CHINA',
  theater: 'OSINT COMMAND CENTER // UNCLASSIFIED',

  client: {
    mapCenter: [24.0, 121.0],
    mapZoom: 6,

    cities: [
      // Taiwan
      { name: 'Taipei', lat: 25.0330, lon: 121.5654, country: 'Taiwan', capital: true },
      { name: 'New Taipei', lat: 25.0110, lon: 121.4473, country: 'Taiwan', capital: false },
      { name: 'Taoyuan', lat: 24.9936, lon: 121.3010, country: 'Taiwan', capital: false },
      { name: 'Hsinchu', lat: 24.8138, lon: 120.9675, country: 'Taiwan', capital: false },
      { name: 'Taichung', lat: 24.1477, lon: 120.6736, country: 'Taiwan', capital: false },
      { name: 'Chiayi', lat: 23.4801, lon: 120.4491, country: 'Taiwan', capital: false },
      { name: 'Tainan', lat: 22.9999, lon: 120.2270, country: 'Taiwan', capital: false },
      { name: 'Kaohsiung', lat: 22.6273, lon: 120.3014, country: 'Taiwan', capital: false },
      { name: 'Keelung', lat: 25.1276, lon: 121.7392, country: 'Taiwan', capital: false },
      { name: 'Hualien', lat: 23.9911, lon: 121.6111, country: 'Taiwan', capital: false },
      { name: 'Taitung', lat: 22.7583, lon: 121.1444, country: 'Taiwan', capital: false },
      { name: 'Penghu', lat: 23.5711, lon: 119.5793, country: 'Taiwan', capital: false },
      { name: 'Kinmen', lat: 24.4360, lon: 118.3187, country: 'Taiwan', capital: false },
      { name: 'Matsu', lat: 26.1580, lon: 119.9320, country: 'Taiwan', capital: false },
      // China (coastal / relevant)
      { name: 'Xiamen', lat: 24.4798, lon: 118.0894, country: 'China', capital: false },
      { name: 'Fuzhou', lat: 26.0745, lon: 119.2965, country: 'China', capital: false },
      { name: 'Quanzhou', lat: 24.8741, lon: 118.6757, country: 'China', capital: false },
      { name: 'Shantou', lat: 23.3540, lon: 116.6819, country: 'China', capital: false },
      { name: 'Shanghai', lat: 31.2304, lon: 121.4737, country: 'China', capital: false },
      { name: 'Shenzhen', lat: 22.5431, lon: 114.0579, country: 'China', capital: false },
      { name: 'Beijing', lat: 39.9042, lon: 116.4074, country: 'China', capital: true },
      { name: 'Tokyo', lat: 35.6762, lon: 139.6503, country: 'Japan', capital: true },
      { name: 'Okinawa', lat: 26.2124, lon: 127.6809, country: 'Japan', capital: false },
      { name: 'Manila', lat: 14.5995, lon: 120.9842, country: 'Philippines', capital: true },
    ],

    cityColors: { Taiwan: '#00d4ff', China: '#ff6666', Japan: '#ff88cc', default: '#999999' },

    launchSites: [
      { name: 'Quanzhou (DF-15/16 Brigades)', lat: 24.87, lon: 118.68, range: 1200 },
      { name: 'Shantou (DF-16/21)', lat: 23.35, lon: 116.68, range: 1500 },
      { name: 'Fuzhou (DF-15B)', lat: 26.07, lon: 119.30, range: 800 },
      { name: 'Xiamen (Amphibious Force)', lat: 24.48, lon: 118.09, range: 400 },
      { name: 'Eastern Theater (Nanjing)', lat: 32.06, lon: 118.79, range: 1500 },
    ],

    strikeLocations: {
      // Taiwan
      'taipei': [25.03, 121.57], 'taiwan': [24.0, 121.0], 'new taipei': [25.01, 121.45],
      'taoyuan': [24.99, 121.30], 'hsinchu': [24.81, 120.97], 'taichung': [24.15, 120.67],
      'tainan': [23.00, 120.23], 'kaohsiung': [22.63, 120.30], 'keelung': [25.13, 121.74],
      'hualien': [23.99, 121.61], 'taitung': [22.76, 121.14], 'tai-tung': [22.76, 121.14],
      'penghu': [23.57, 119.58], 'kinmen': [24.44, 118.32], 'matsu': [26.16, 119.93],
      'tsmc': [22.63, 120.30],
      // China (coastal)
      'xiamen': [24.48, 118.09], 'fuzhou': [26.07, 119.30], 'quanzhou': [24.87, 118.68],
      'shantou': [23.35, 116.68], 'shanghai': [31.23, 121.47], 'shenzhen': [22.54, 114.06],
      'beijing': [39.90, 116.41], 'china': [35.0, 105.0], 'fujian': [25.5, 118.5],
      // Seas
      'taiwan strait': [24.5, 120.0], 'strait': [24.5, 120.0],
      'east china sea': [28.5, 125.0], 'south china sea': [15.0, 114.0],
      'philippine sea': [22.0, 128.0],
      // Regional
      'okinawa': [26.21, 127.68], 'japan': [36.0, 138.0], 'senkaku': [25.75, 123.48],
      'islands': [25.75, 123.48],
    },

    strikeTargets: [
      // Taiwan
      ['taipei', 'Taipei'], ['new taipei', 'New Taipei'], ['taoyuan', 'Taoyuan'],
      ['hsinchu', 'Hsinchu'], ['taichung', 'Taichung'], ['tainan', 'Tainan'],
      ['kaohsiung', 'Kaohsiung'], ['keelung', 'Keelung'], ['hualien', 'Hualien'],
      ['tai-tung', 'Taitung'], ['penghu', 'Penghu'], ['kinmen', 'Kinmen'],
      ['matsu', 'Matsu'], ['tsmc', 'TSMC (Kaohsiung)'], ['taiwan', 'Taiwan'],
      // China
      ['xiamen', 'Xiamen'], ['fuzhou', 'Fuzhou'], ['quanzhou', 'Quanzhou'],
      ['shantou', 'Shantou'], ['shanghai', 'Shanghai'], ['shenzhen', 'Shenzhen'],
      ['beijing', 'Beijing'], ['fujian', 'Fujian'], ['china', 'China'],
      // Seas
      ['taiwan strait', 'Taiwan Strait'], ['strait', 'Taiwan Strait'],
      ['east china sea', 'East China Sea'], ['south china sea', 'South China Sea'],
      ['philippine sea', 'Philippine Sea'],
      // Regional
      ['okinawa', 'Okinawa'], ['japan', 'Japan'], ['senkaku', 'Senkaku / Diaoyu'], ['islands', 'Senkaku / Diaoyu'],
    ],

    // Sin proveedor de sirenas; se mantienen como base si llega una fuente futura
    alertCities: {
      'taipei': [25.03, 121.57], 'new taipei': [25.01, 121.45], 'taoyuan': [24.99, 121.30],
      'hsinchu': [24.81, 120.97], 'taichung': [24.15, 120.67], 'tainan': [23.00, 120.23],
      'kaohsiung': [22.63, 120.30], 'keelung': [25.13, 121.74], 'hualien': [23.99, 121.61],
    },

    alertFallbackCenter: [24.0, 121.0],
    // Amenaza entrante desde el continente / el estrecho
    defaultMissileOrigin: [24.6, 118.5],
    missileOrigins: [
      { match: 'xiamen', coords: [24.48, 118.09] },
      { match: 'quanzhou', coords: [24.87, 118.68] },
      { match: 'fuzhou', coords: [26.07, 119.30] },
      { match: 'shantou', coords: [23.35, 116.68] },
      { match: 'fujian', coords: [25.5, 118.5] },
      { match: 'strait', coords: [25.0, 120.0] },
    ],

    flightColors: [
      { match: 'China', color: '#ff3355' },
      { match: 'PLAAF', color: '#ff3355' },
      { match: 'Taiwan', color: '#00d4ff' },
      { match: 'ROC', color: '#00d4ff' },
      { match: 'US', color: '#00aaff' },
      { match: 'United States', color: '#00aaff' },
      { match: 'Japan', color: '#ff66cc' },
      { match: 'NATO', color: '#66aaff' },
    ],

    navyColors: {
      'PLA Navy': '#ff3355', 'ROC Navy': '#00d4ff', 'US Navy': '#00aaff',
      'Japan Navy': '#ff66cc', 'Royal Navy': '#4488cc', 'NATO': '#66aaff',
    },

    timeZones: [
      { label: 'DC', zone: 'America/New_York', flag: '🇺🇸' },
      { label: 'LON', zone: 'Europe/London', flag: '🇬🇧' },
      { label: 'TPE', zone: 'Asia/Taipei', flag: '🇹🇼' },
      { label: 'HKG', zone: 'Asia/Hong_Kong', flag: '🇭🇰' },
      { label: 'BEI', zone: 'Asia/Shanghai', flag: '🇨🇳' },
      { label: 'TYO', zone: 'Asia/Tokyo', flag: '🇯🇵' },
    ],

    sourceColors: {
      'Reuters': '#ff8000', 'AP': '#ff2222', 'BBC': '#bb1919', 'NYT': '#333',
      'Al Jazeera': '#d4a843', 'CNN': '#cc0000', 'Fox News': '#003366', 'WSJ': '#0274b6',
      'Taipei Times': '#ffd500', 'Focus Taiwan': '#2a7fff', 'SCMP': '#7a1fa2',
      'Global Times': '#d40000', 'CNA': '#c8102e', 'Kyodo': '#333388',
      'Breaking Def': '#cc0000', 'Mil Times': '#8b0000', 'War on Rocks': '#2e4057',
      'DoD': '#003366', 'Google News': '#4285f4',
    },

    navyOrder: ['PLA Navy', 'ROC Navy', 'US Navy', 'Japan Navy'],
    maritimeRegions: ['Taiwan Strait', 'East China Sea', 'South China Sea', 'Philippine Sea'],

    countryColors: {
      'Taiwan': '#00d4ff', 'China': '#ff6666', 'Japan': '#ff88cc', 'Philippines': '#ffcc33',
      'Vietnam': '#dd4455', 'South Korea': '#ff4477',
    },

    regionBoxes: [
      { name: 'Taiwan Strait', latMin: 21.5, latMax: 26.5, lonMin: 118, lonMax: 122 },
      { name: 'Taiwan', latMin: 21.8, latMax: 25.4, lonMin: 119.2, lonMax: 122.1 },
      { name: 'Fujian Coast', latMin: 23.5, latMax: 27.5, lonMin: 116.5, lonMax: 120.5 },
      { name: 'East China Sea', latMin: 24, latMax: 32, lonMin: 122, lonMax: 128 },
      { name: 'South China Sea', latMin: 8, latMax: 22, lonMin: 108, lonMax: 120 },
    ],
    defaultRegion: 'Taiwan Strait',

    alertSystemName: 'Taiwan Civil Defense',
    alertStatusTitle: 'TAIWAN DEFENSE STATUS',
    hasDroneTracker: false,
  },

  server: {
    strikeQueries: [
      'Taiwan+OR+PLA+OR+Chinese+OR+Beijing+military+drill+OR+aircraft+OR+warships+OR+missiles',
      'Taiwan+Strait+OR+Taipei+OR+Kinmen+OR+Matsu+PLA+OR+Chinese+military+OR+incursion+OR+blockade',
    ],
    countryAttribution: [
      { match: ['taiwan', 'taipei', 'kaohsiung', 'taichung', 'tainan', 'kinmen', 'matsu', 'penghu', 'tsmc'], country: 'Taiwan' },
      { match: ['china', 'chinese', 'beijing', 'pla', 'xiamen', 'fuzhou', 'quanzhou', 'shanghai', 'shenzhen', 'fujian', 'peoples liberation'], country: 'China' },
      { match: ['japan', 'okinawa', 'senkaku'], country: 'Japan' },
    ],
    defaultCountry: 'Taiwan Strait',

    conflictQueries: [
      'China Taiwan military tension strait PLA drill aircraft carrier incursion',
      'Taiwan Strait PLA OR Chinese aircraft OR warships OR missiles OR military exercise OR blockade OR invasion',
    ],
    conflictLocations: [
      { match: ['taipei'], location: 'Taipei, Taiwan' },
      { match: ['new taipei'], location: 'New Taipei, Taiwan' },
      { match: ['taoyuan'], location: 'Taoyuan, Taiwan' },
      { match: ['hsinchu'], location: 'Hsinchu, Taiwan' },
      { match: ['taichung'], location: 'Taichung, Taiwan' },
      { match: ['tainan'], location: 'Tainan, Taiwan' },
      { match: ['kaohsiung'], location: 'Kaohsiung, Taiwan' },
      { match: ['keelung'], location: 'Keelung, Taiwan' },
      { match: ['hualien'], location: 'Hualien, Taiwan' },
      { match: ['penghu'], location: 'Penghu, Taiwan' },
      { match: ['kinmen'], location: 'Kinmen, Taiwan' },
      { match: ['matsu'], location: 'Matsu, Taiwan' },
      { match: ['tsmc'], location: 'TSMC (Kaohsiung), Taiwan' },
      { match: ['taiwan'], location: 'Taiwan' },
      { match: ['xiamen'], location: 'Xiamen, China' },
      { match: ['fuzhou'], location: 'Fuzhou, China' },
      { match: ['quanzhou'], location: 'Quanzhou, China' },
      { match: ['shantou'], location: 'Shantou, China' },
      { match: ['shanghai'], location: 'Shanghai, China' },
      { match: ['shenzhen'], location: 'Shenzhen, China' },
      { match: ['beijing'], location: 'Beijing, China' },
      { match: ['fujian'], location: 'Fujian, China' },
      { match: ['china'], location: 'China' },
      { match: ['taiwan strait'], location: 'Taiwan Strait' },
      { match: ['strait'], location: 'Taiwan Strait' },
      { match: ['east china sea'], location: 'East China Sea' },
      { match: ['south china sea'], location: 'South China Sea' },
      { match: ['philippine sea'], location: 'Philippine Sea' },
      { match: ['okinawa'], location: 'Okinawa, Japan' },
      { match: ['senkaku', 'islands'], location: 'Senkaku / Diaoyu Islands' },
      { match: ['japan'], location: 'Japan' },
    ],

    countryQueries: [
      { country: 'Taiwan', flag: '🇹🇼', query: 'Taiwan+PLA+OR+Chinese+OR+aircraft+OR+warships+OR+military+OR+drill+OR+incursion+OR+blockade' },
      { country: 'China', flag: '🇨🇳', query: 'China+Taiwan+OR+PLA+OR+East+China+Sea+OR+South+China+Sea+OR+military+OR+aircraft+OR+drill' },
      { country: 'Japan', flag: '🇯🇵', query: 'Japan+Taiwan+OR+China+OR+Senkaku+OR+East+China+Sea+OR+PLA+OR+scramble+OR+Okinawa' },
      { country: 'Philippines', flag: '🇵🇭', query: 'Philippines+South+China+Sea+OR+China+OR+Scarborough+OR+Second+Thomas+Shoal+OR+military' },
      { country: 'Vietnam', flag: '🇻🇳', query: 'Vietnam+South+China+Sea+OR+China+OR+reef+OR+drilling+OR+military' },
      { country: 'South Korea', flag: '🇰🇷', query: 'South+Korea+China+OR+Yellow+Sea+OR+military+OR+airspace' },
    ],

    polymarketKeywords: /taiwan|taipei|tsmc|formosa|kinmen|matsu|penghu|strait|china.*(?:invad|blockade|war|military|missile|attack|invasion)|pla|fujian|dongfeng|renmin|liaoning|shandong|zhejiang|invasion.*taiwan|blockade.*taiwan|war.*taiwan|missile.*taiwan|xi\s?jinping/i,
    polymarketExclude: /nba|nfl|mlb|nhl|fifa|world.?cup|premier.?league|champions.?league|super.?bowl|oscar|grammy|emmy|election.*governor|mayor|warriors|lakers|celtics|yankees|dodgers|iran|israel|gaza|hezbollah|hamas|houthi|russia|ukraine|north.?korea|tariff|crypto|bitcoin|ethereum|solana/i,

    firesBBox: { latMin: 18, latMax: 30, lonMin: 112, lonMax: 126 },

    flightsCenter: { lat: 24, lon: 121, dist: 1500 },
    flightsBBox: { latMin: 18, latMax: 32, lonMin: 112, lonMax: 128 },

    newsFeeds: [
      // Taiwan outlets — inherently on-topic, bypass the filter
      { url: 'https://www.taipeitimes.com/rss.xml', name: 'Taipei Times', unfiltered: true },
      { url: 'https://focustaiwan.tw/rss/all', name: 'Focus Taiwan', unfiltered: true },
      { url: 'https://www.scmp.com/rss/91/feed', name: 'SCMP', unfiltered: true },
      // General wires + section feeds — keyword-filtered
      { url: 'https://feeds.bbci.co.uk/news/world/asia/china/rss.xml', name: 'BBC' },
      { url: 'https://rss.nytimes.com/services/xml/rss/nyt/AsiaPacific.xml', name: 'NYT' },
      { url: 'https://www.aljazeera.com/xml/rss/all.xml', name: 'Al Jazeera' },
      { url: 'https://feeds.reuters.com/Reuters/worldNews', name: 'Reuters' },
      { url: 'https://moxie.foxnews.com/google-publisher/world.xml', name: 'Fox News' },
      { url: 'https://feeds.content.dowjones.io/public/rss/RSSWorldNews', name: 'WSJ' },
      // Google News searches are strait-scoped queries — bypass the filter
      { url: 'https://news.google.com/rss/search?q=Taiwan+Strait+PLA+China+military&hl=en-US&gl=US&ceid=US:en', name: 'Google News', unfiltered: true },
      { url: 'https://news.google.com/rss/search?q=China+Taiwan+invasion+OR+blockade+OR+military+drill&hl=en-US&gl=US&ceid=US:en', name: 'Google News', unfiltered: true },
      { url: 'https://news.google.com/rss/search?q=PLA+Taiwan+aircraft+OR+warships+OR+missiles&hl=en-US&gl=US&ceid=US:en', name: 'Google News', unfiltered: true },
      { url: 'https://breakingdefense.com/feed/', name: 'Breaking Def' },
      { url: 'https://www.militarytimes.com/arc/outboundfeeds/rss/?outputType=xml', name: 'Mil Times' },
      { url: 'https://warontherocks.com/feed/', name: 'War on Rocks' },
      { url: 'https://www.defense.gov/DesktopModules/ArticleCS/RSS.ashx?ContentType=1&Site=945&max=10', name: 'DoD' },
    ],
    // Require a Taiwan/China geography or actor term so generic war words
    // don't pull in Iran/Israel or Russia/Ukraine coverage.
    newsRelevanceKeywords: /taiwan|taipei|kaohsiung|taichung|tainan|hsinchu|taoyuan|kinmen|matsu|penghu|tsmc|china|chinese|beijing|pla|peoples\s?liberation|fujian|strait|east\s?china\s?sea|south\s?china\s?sea|philippine\s?sea|senkaku|diaoyu|invasion|blockade|incursion|encircle|unification|reunification|dongfeng|renmin|liaoning|shandong|zhejiang|carrier.*(?:taiwan|china)|missile.*(?:taiwan|china)|coast\s?guard|jmsdf|izumo|exercise.*(?:taiwan|china)|drill.*(?:taiwan|china)/i,

    telegramChannels: [
      // OSINT agregadores internacionales (verificar actividad del resto)
      { name: 'OSINTdefender', label: 'OSINT Defender', color: '#00aaff' },
      { name: 'war_monitor', label: 'War Monitor', color: '#00aaff' },
      { name: 'navalnewscom', label: 'Naval News', color: '#3366ff' },
      { name: 'seawaves_mag', label: 'SeaWaves', color: '#0099cc' },
      { name: 'globaltimes', label: 'Global Times', color: '#d40000' },
    ],

    ships: [
      // PLAN
      { name: 'Liaoning', hull: 'CV-16', type: 'Aircraft Carrier', class: 'Type 001', navy: 'PLA Navy', lat: 30.50, lon: 124.00, status: 'Active', region: 'East China Sea', group: 'PLAN North Sea Fleet' },
      { name: 'Shandong', hull: 'CV-17', type: 'Aircraft Carrier', class: 'Type 002', navy: 'PLA Navy', lat: 19.00, lon: 110.00, status: 'Active', region: 'South China Sea', group: 'PLAN South Sea Fleet' },
      { name: 'Fujian', hull: 'CV-18', type: 'Aircraft Carrier', class: 'Type 003', navy: 'PLA Navy', lat: 31.50, lon: 122.00, status: 'Trials / Fitting Out', region: 'East China Sea', group: 'PLAN Jiangnan' },
      { name: 'Nanchang', hull: 'DDG-101', type: 'Destroyer', class: 'Type 055', navy: 'PLA Navy', lat: 28.00, lon: 123.50, status: 'Active', region: 'East China Sea', group: 'PLAN North Sea Fleet' },
      { name: 'Lhasa', hull: 'DDG-102', type: 'Destroyer', class: 'Type 055', navy: 'PLA Navy', lat: 18.50, lon: 112.00, status: 'Active', region: 'South China Sea', group: 'PLAN South Sea Fleet' },
      { name: 'Xiamen', hull: 'DDG-154', type: 'Destroyer', class: 'Type 052D', navy: 'PLA Navy', lat: 24.20, lon: 119.60, status: 'Strait Patrol', region: 'Taiwan Strait', group: 'PLAN East Sea Fleet' },
      { name: 'Jinan', hull: 'DDG-152', type: 'Destroyer', class: 'Type 052C', navy: 'PLA Navy', lat: 26.50, lon: 122.50, status: 'Active', region: 'East China Sea', group: 'PLAN East Sea Fleet' },
      { name: 'Huanggang', hull: 'FFG-577', type: 'Frigate', class: 'Type 054A', navy: 'PLA Navy', lat: 25.00, lon: 120.00, status: 'Strait Patrol', region: 'Taiwan Strait', group: 'PLAN East Sea Fleet' },
      // ROC Navy
      { name: 'Tso Ying', hull: 'DDG-1801', type: 'Destroyer', class: 'Kee Lung-class', navy: 'ROC Navy', lat: 22.50, lon: 120.30, status: 'Homeport Kaohsiung', region: 'Taiwan Strait', group: 'ROC 168 Flotilla' },
      { name: 'Chi Kuang', hull: 'FFG-1105', type: 'Frigate', class: 'Cheng Kung-class', navy: 'ROC Navy', lat: 24.50, lon: 120.00, status: 'Strait Patrol', region: 'Taiwan Strait', group: 'ROC 146 Flotilla' },
      { name: 'Kang Ding', hull: 'FFG-1202', type: 'Frigate', class: 'Kang Ding-class', navy: 'ROC Navy', lat: 25.20, lon: 121.40, status: 'Active', region: 'East China Sea', group: 'ROC 168 Flotilla' },
      { name: 'Yun Feng', hull: 'FFG-1108', type: 'Frigate', class: 'Cheng Kung-class', navy: 'ROC Navy', lat: 24.00, lon: 120.50, status: 'Strait Patrol', region: 'Taiwan Strait', group: 'ROC 146 Flotilla' },
      // US / Allies
      { name: 'USS Ronald Reagan', hull: 'CVN-76', type: 'Aircraft Carrier', class: 'Nimitz-class', navy: 'US Navy', lat: 24.00, lon: 124.00, status: 'Deployed', region: 'Philippine Sea', group: 'US 7th Fleet' },
      { name: 'USS McCampbell', hull: 'DDG-85', type: 'Destroyer', class: 'Arleigh Burke-class', navy: 'US Navy', lat: 27.50, lon: 123.50, status: 'Transit', region: 'East China Sea', group: 'US 7th Fleet' },
      { name: 'JS Izumo', hull: 'DDH-183', type: 'Helicopter Destroyer', class: 'Izumo-class', navy: 'Japan Navy', lat: 31.00, lon: 124.00, status: 'Active', region: 'East China Sea', group: 'JMSDF Fleet Escort Force' },
      { name: 'JS Kongo', hull: 'DDG-173', type: 'Destroyer', class: 'Kongo-class', navy: 'Japan Navy', lat: 28.50, lon: 125.00, status: 'Active', region: 'East China Sea', group: 'JMSDF Fleet Escort Force' },
    ],
    shipRegions: ['Taiwan Strait', 'East China Sea', 'South China Sea', 'Philippine Sea'],

    notamLocations: ['RCTP', 'RCSS', 'RCKH', 'ZSAM', 'ZSFZ', 'ZSSS', 'ZBAA', 'ZGSZ', 'ZGGG'],
    acledCountries: ['China', 'Taiwan'],
  },
};
