/* 现实巡演场馆库：按地区与规格（俱乐部/剧院/体育馆/体育场/驻场）收录现实中的知名演出场馆 */
import type { TourTier } from './types';

type VenueBook = Record<string, Record<TourTier, string[]>>;

export const VENUES: VenueBook = {
  us: {
    club: [
      '纽约·Bowery Ballroom', '纽约·Brooklyn Steel', '洛杉矶·The Troubadour', '洛杉矶·The Roxy Theatre', '西雅图·The Crocodile',
      '波特兰·Doug Fir Lounge', '旧金山·The Independent', '奥斯汀·Mohawk', '纳什维尔·Exit/In', '芝加哥·Metro',
      '底特律·Saint Andrew\'s Hall', '亚特兰大·The Masquerade', '新奥尔良·Tipitina\'s', '明尼阿波利斯·First Avenue', '费城·Union Transfer',
      '波士顿·Paradise Rock Club', '华盛顿·9:30 Club', '克利夫兰·Beachland Ballroom',
    ],
    theater: [
      '纽约·Radio City Music Hall', '纽约·Beacon Theatre', '洛杉矶·Dolby Theatre', '洛杉矶·The Wiltern', '芝加哥·Chicago Theatre',
      '波士顿·Wang Theatre', '费城·The Met Philadelphia', '华盛顿·Warner Theatre', '亚特兰大·Fox Theatre', '达拉斯·Majestic Theatre',
      '丹佛·Paramount Theatre', '西雅图·Paramount Theatre', '迈阿密·The Fillmore Miami Beach', '底特律·Fox Theatre', '匹兹堡·Benedum Center',
      '圣路易斯·The Fabulous Fox', '旧金山·The Warfield', '新奥尔良·Saenger Theatre',
    ],
    arena: [
      '纽约·Madison Square Garden', '洛杉矶·Crypto.com Arena', '洛杉矶·The Forum', '芝加哥·United Center', '波士顿·TD Garden',
      '迈阿密·Kaseya Center', '达拉斯·American Airlines Center', '亚特兰大·State Farm Arena', '费城·Wells Fargo Center', '西雅图·Climate Pledge Arena',
      '休斯敦·Toyota Center', '拉斯维加斯·T-Mobile Arena', '底特律·Little Caesars Arena', '菲尼克斯·Footprint Center', '多伦多·Scotiabank Arena',
      '旧金山·Chase Center', '丹佛·Ball Arena', '印第安纳波利斯·Gainbridge Fieldhouse',
    ],
    stadium: [
      '纽约·MetLife Stadium', '洛杉矶·SoFi Stadium', '芝加哥·Soldier Field', '波士顿·Gillette Stadium', '达拉斯·AT&T Stadium',
      '亚特兰大·Mercedes-Benz Stadium', '西雅图·Lumen Field', '迈阿密·Hard Rock Stadium', '休斯敦·NRG Stadium', '费城·Lincoln Financial Field',
      '多伦多·Rogers Centre', '丹佛·Empower Field at Mile High', '圣克拉拉·Levi\'s Stadium', '新奥尔良·Caesars Superdome', '东卢瑟福·Giants Stadium',
    ],
    residency: [
      '拉斯维加斯·The Colosseum at Caesars Palace', '拉斯维加斯·Dolby Live at Park MGM', '拉斯维加斯·The AXIS at Planet Hollywood',
      '拉斯维加斯·Encore Theater at Wynn', '拉斯维加斯·Resorts World Theatre', '拉斯维加斯·MGM Grand Garden Arena',
      '拉斯维加斯·Bakkt Theater at Planet Hollywood', '拉斯维加斯·T-Mobile Arena',
    ],
  },
  uk: {
    club: [
      '伦敦·The 100 Club', '伦敦·O2 Academy Islington', '伦敦·The Garage', '曼彻斯特·Manchester Academy 3', '利物浦·The Cavern Club',
      '格拉斯哥·King Tut\'s Wah Wah Hut', '伯明翰·O2 Institute 3', '布里斯托·Thekla', '利兹·Brudenell Social Club', '纽卡斯尔·The Cluny',
      '布莱顿·Concorde 2', '牛津·O2 Academy Oxford', '贝尔法斯特·The Limelight', '伦敦·Electric Ballroom',
    ],
    theater: [
      '伦敦·London Palladium', '伦敦·Eventim Apollo', '伦敦·Royal Festival Hall', '曼彻斯特·O2 Apollo', '伯明翰·Symphony Hall',
      '格拉斯哥·SEC Armadillo', '利物浦·Liverpool Empire', '爱丁堡·Usher Hall', '利兹·O2 Academy Leeds', '布里斯托·Bristol Beacon',
      '布莱顿·Brighton Centre', '卡迪夫·St David\'s Hall', '纽卡斯尔·O2 City Hall', '伦敦·Royal Albert Hall',
    ],
    arena: [
      '伦敦·The O2', '伦敦·OVO Arena Wembley', '曼彻斯特·AO Arena', '曼彻斯特·Co-op Live', '伯明翰·Utilita Arena',
      '格拉斯哥·OVO Hydro', '利兹·First Direct Arena', '利物浦·M&S Bank Arena', '谢菲尔德·Utilita Arena Sheffield', '纽卡斯尔·Utilita Arena Newcastle',
      '诺丁汉·Motorpoint Arena', '卡迪夫·Utilita Arena Cardiff', '贝尔法斯特·SSE Arena',
    ],
    stadium: [
      '伦敦·Wembley Stadium', '伦敦·Allianz Stadium Twickenham', '曼彻斯特·Etihad Stadium', '格拉斯哥·Hampden Park', '爱丁堡·Murrayfield Stadium',
      '伯明翰·Villa Park', '利物浦·Anfield', '卡迪夫·Principality Stadium', '都柏林·Croke Park', '桑德兰·Stadium of Light',
      '谢菲尔德·Hillsborough', '考文垂·Ricoh Arena',
    ],
    residency: [
      '伦敦·The O2 (Residency)', '伦敦·Royal Albert Hall (Residency)', '曼彻斯特·Co-op Live (Residency)', '伦敦·Eventim Apollo (Residency)',
      '伦敦·Theatre Royal Drury Lane', '黑池·Blackpool Tower Ballroom', '伦敦·Adelphi Theatre',
    ],
  },
  europe: {
    club: [
      '柏林·SO36', '柏林·Astra Kulturhaus', '巴黎·Le Trabendo', '巴黎·La Cigale', '阿姆斯特丹·Paradiso', '巴塞罗那·Razzmatazz',
      '马德里·Sala El Sol', '哥本哈根·Vega', '斯德哥尔摩·Debaser Strand', '奥斯陆·John Dee', '赫尔辛基·Tavastia', '维也纳·Chelsea',
      '苏黎世·Dynamo', '米兰·Legend Club', '布拉格·Roxy', '华沙·Proxima', '里斯本·Musicbox', '布鲁塞尔·Botanique',
    ],
    theater: [
      '巴黎·L\'Olympia', '巴黎·Le Trianon', '柏林·Admiralspalast', '阿姆斯特丹·Royal Theatre Carré', '布鲁塞尔·Ancienne Belgique',
      '巴塞罗那·Gran Teatre del Liceu', '马德里·Teatro Circo Price', '斯德哥尔摩·Cirkus', '奥斯陆·Sentrum Scene', '哥本哈根·Store Vega',
      '赫尔辛基·Finlandia-talo', '维也纳·Stadthalle', '苏黎世·Volkshaus', '米兰·Alcatraz', '布拉格·Lucerna Great Hall',
      '华沙·Palladium', '里斯本·Coliseu dos Recreios', '慕尼黑·Deutsches Theater',
    ],
    arena: [
      '巴黎·Accor Arena', '巴黎·La Défense Arena', '柏林·Mercedes-Benz Arena', '阿姆斯特丹·Ziggo Dome', '巴塞罗那·Palau Sant Jordi',
      '马德里·WiZink Center', '米兰·Mediolanum Forum', '斯德哥尔摩·Avicii Arena', '奥斯陆·Telenor Arena', '哥本哈根·Royal Arena',
      '赫尔辛基·Helsinki Halli', '维也纳·Wiener Stadthalle', '苏黎世·Hallenstadion', '布鲁塞尔·ING Arena', '慕尼黑·Olympiahalle',
      '科隆·Lanxess Arena', '布拉格·O2 Arena', '华沙·COS Torwar', '里斯本·Altice Arena',
    ],
    stadium: [
      '巴黎·Stade de France', '柏林·Olympiastadion', '慕尼黑·Allianz Arena', '阿姆斯特丹·Johan Cruijff ArenA', '巴塞罗那·Estadi Olímpic Lluís Companys',
      '马德里·Estadio Metropolitano', '斯德哥尔摩·Friends Arena', '哥本哈根·Parken Stadium', '赫尔辛基·Olympiastadion', '维也纳·Ernst-Happel-Stadion',
      '华沙·PGE Narodowy', '里斯本·Estádio da Luz', '米兰·San Siro', '布鲁塞尔·Koning Boudewijnstadion',
    ],
    residency: [
      '巴黎·Palais des Congrès', '巴黎·Casino de Paris', '柏林·Friedrichstadt-Palast', '阿姆斯特丹·AFAS Live', '维也纳·Staatsoper',
      '米兰·Teatro degli Arcimboldi', '巴塞罗那·Palau de la Música Catalana', '斯德哥尔摩·Göta Lejon',
    ],
  },
  japan: {
    club: [
      '东京·Shibuya WWW', '东京·Shibuya CLUB QUATTRO', '东京·Shibuya O-EAST', '东京·LIQUIDROOM', '大阪·Shangri-La',
      '大阪·BIGCAT', '名古屋·Apollo Base', '名古屋·CLUB QUATTRO', '京都·METRO', '福冈·BE-1', '札幌·SPiCE', '仙台·darwin',
      '神户·VARIT', '广岛·Cave-Be', '横滨·BAYJUNGLE', '那霸·Output',
    ],
    theater: [
      '东京·东京国际论坛 Hall A', '东京·NHK Hall', '东京·Bunkamura Orchard Hall', '东京·Tokyo Garden Theater', '东京·中野 Sunplaza',
      '东京·涩谷公会堂', '大阪·Festival Hall', '大阪·NHK Osaka Hall', '名古屋·Century Hall', '京都·ROHM Theatre',
      '福冈·Sun Palace', '札幌·Kanamoto Hall', '仙台·东京电子 Hall Miyagi', '横滨·Pacifico Yokohama', '神户·Kobe International House',
      '东京·日本武道馆',
    ],
    arena: [
      '东京·有明 Arena', '东京·国立代代木竞技场第一体育馆', '神户·GLION ARENA KOBE', '埼玉·埼玉超级竞技场', '横滨·横滨 Arena',
      '大阪·大阪城 Hall', '大阪·Asue Arena Osaka', '大阪·Maruzen Intec Arena', '名古屋·日本 Gaishi Hall', '名古屋·IG Arena',
      '福冈·Marine Messe 福冈', '福冈·West Japan General Exhibition Center', '札幌·北海 Kita-Yell', '神户·World Memorial Hall', '新潟·朱鹭 Messe',
      '静冈·Ecopa Arena',
    ],
    stadium: [
      '东京·东京巨蛋', '东京·国立竞技场', '大阪·京瓷巨蛋大阪', '大阪·阪神甲子园球场', '大阪·洋马长居体育场', '横滨·日产体育场',
      '埼玉·埼玉2002体育场', '名古屋·Vantelin Dome 名古屋', '名古屋·丰田体育场', '福冈·福冈 PayPay 巨蛋', '北九州·北九州 Media Dome',
      '札幌·札幌巨蛋', '札幌·大和 House Premist Dome', '新潟·Denka Big Swan', '神户·Noevir Stadium 神户', '广岛·Edion Peace Wing',
    ],
    residency: [
      '东京·东京花园剧场 (Residency)', '东京·Billboard Live TOKYO', '东京·Blue Note Tokyo', '东京·Cotton Club', '东京·EX THEATER ROPPONGI',
      '横滨·Billboard Live YOKOHAMA', '大阪·Billboard Live OSAKA', '名古屋·Blue Note NAGOYA', '东京·品川 Intercity Hall',
      '东京·Zepp DiverCity',
    ],
  },
  korea: {
    club: [
      '首尔·Rolling Hall', '首尔·Club FF', '首尔·CJ Azit', '首尔·Mu:in', '首尔·V-Hall', '首尔·Prism Hall',
      '釜山·Vinyl Underground', '大邱·Club Heavens', '光州·Speakeasy', '仁川·Gbus', '大田·Amor', '首尔·KT&G Sangsang Madang Live Hall',
    ],
    theater: [
      '首尔·Blue Square Shinhan Card Hall', '首尔·YES24 Live Hall', '首尔·Olympic Hall (奥林匹克公园)', '首尔·庆熙大学和平殿堂', '首尔·梨花女子大学大礼堂',
      '首尔·世宗文化会馆', '首尔·Chungmu Art Center', '釜山·Busan Cinema Center', '大邱·Daegu Concert House', '仁川·Incheon Culture & Arts Center',
      '光州·Gwangju Arts Center', '水原·Gyeonggi Arts Center', '大田·Daejeon Arts Center', '首尔·LG Arts Center',
    ],
    arena: [
      '首尔·KSPO Dome (体操竞技场)', '首尔·Jamsil Arena (蚕室室内体育馆)', '首尔·SK Olympic Handball Gymnasium', '首尔·高丽大学化汀体育馆', '仁川·Inspire Arena',
      '釜山·BEXCO Auditorium', '大邱·EXCO', '光州·金大中会展中心', '高阳·Goyang Gymnasium', '水原·Suwon Gymnasium',
      '首尔·奖忠体育馆', '首尔·KBS Arena', '安山·安山文化殿堂',
    ],
    stadium: [
      '首尔·首尔奥林匹克主体育场', '首尔·首尔世界杯体育场', '首尔·高尺天空巨蛋', '釜山·釜山亚运会主体育场', '仁川·仁川文鹤竞技场',
      '仁川·仁川亚运主体育场', '大邱·大邱体育场', '光州·光州世界杯体育场', '水原·水原世界杯体育场', '蔚山·蔚山文殊体育场',
      '全州·全州世界杯体育场', '高阳·高阳综合体育场', '西归浦·西归浦世界杯体育场',
    ],
    residency: [
      '首尔·Inspire Arena (Residency)', '首尔·Blue Square (Residency)', '首尔·Chungmu Art Center (Residency)', '首尔·LG Arts Center (Residency)',
      '首尔·National Theater of Korea', '釜山·BEXCO (Residency)', '济州·Jeju Arts Center', '首尔·奖忠体育馆 (Residency)',
    ],
  },
  latam: {
    club: [
      '墨西哥城·Salón Los Ángeles', '墨西哥城·Foro Indie Rocks!', '墨西哥城·Foro Bizarro', '瓜达拉哈拉·Foro Alterno', '蒙特雷·Café Iguana',
      '布宜诺斯艾利斯·Niceto Club', '布宜诺斯艾利斯·CIUDAD Cultural Konex', '圣地亚哥·Club Subterráneo', '圣地亚哥·Sala Master',
      '圣保罗·Cine Joia', '圣保罗·Sesc Pompeia', '里约·Circo Voador', '波哥大·Armando Records', '利马·La Noche de Barranco',
      '蒙得维的亚·Sala Zitarrosa',
    ],
    theater: [
      '墨西哥城·Teatro Metropólitan', '墨西哥城·Palacio de Bellas Artes', '墨西哥城·Teatro de la Ciudad Esperanza Iris', '瓜达拉哈拉·Teatro Diana', '蒙特雷·Teatro de la Ciudad',
      '布宜诺斯艾利斯·Teatro Gran Rex', '布宜诺斯艾利斯·Teatro Ópera', '圣地亚哥·Teatro Caupolicán', '圣保罗·Theatro Municipal', '圣保罗·Tom Brasil',
      '里约·Theatro Municipal', '波哥大·Teatro Jorge Eliécer Gaitán', '利马·Gran Teatro Nacional', '蒙得维的亚·Teatro Solís',
    ],
    arena: [
      '墨西哥城·Arena Ciudad de México', '墨西哥城·Palacio de los Deportes', '瓜达拉哈拉·Foro GNP', '蒙特雷·Arena Monterrey', '布宜诺斯艾利斯·Movistar Arena',
      '布宜诺斯艾利斯·Estadio Obras Sanitarias', '圣地亚哥·Movistar Arena', '圣保罗·Espaço Unimed', '圣保罗·Vibra São Paulo', '里约·Farmasi Arena',
      '波哥大·Movistar Arena', '利马·Arena 1', '蒙得维的亚·Antel Arena', '基多·Coliseo General Rumiñahui',
    ],
    stadium: [
      '墨西哥城·Estadio Azteca', '墨西哥城·Estadio Olímpico Universitario', '瓜达拉哈拉·Estadio Akron', '蒙特雷·Estadio BBVA', '布宜诺斯艾利斯·Estadio Monumental',
      '布宜诺斯艾利斯·La Bombonera', '圣地亚哥·Estadio Nacional', '圣保罗·Estádio do Morumbi', '圣保罗·Allianz Parque', '里约·Maracanã',
      '波哥大·Estadio El Campín', '利马·Estadio Nacional', '蒙得维的亚·Estadio Centenario', '基多·Estadio Rodrigo Paz',
    ],
    residency: [
      '墨西哥城·Auditorio Nacional (Residency)', '坎昆·Moon Palace Arena', '布宜诺斯艾利斯·Luna Park (Residency)', '圣保罗·Espaço Unimed (Residency)',
      '里约·Vivo Rio', '圣地亚哥·Teatro Caupolicán (Residency)', '蒙特雷·Arena Monterrey (Residency)', '波哥大·Arena Movistar (Residency)',
    ],
  },
  anz: {
    club: [
      '悉尼·Oxford Art Factory', '悉尼·The Lansdowne', '悉尼·The Metro Theatre', '墨尔本·The Corner Hotel', '墨尔本·Howler',
      '布里斯班·The Triffid', '珀斯·Amplifier Capitol', '阿德莱德·The Gov', '惠灵顿·San Fran', '奥克兰·The Tuning Fork',
      '奥克兰·Whammy Bar', '基督城·A Rolling Stone', '霍巴特·Altar', '悉尼·The Factory Theatre',
    ],
    theater: [
      '悉尼·Sydney Opera House (Concert Hall)', '悉尼·State Theatre', '悉尼·Enmore Theatre', '悉尼·The Capitol Theatre', '墨尔本·Palais Theatre',
      '墨尔本·Hamer Hall', '墨尔本·Arts Centre Melbourne', '布里斯班·QPAC Concert Hall', '珀斯·Riverside Theatre', '阿德莱德·Festival Theatre',
      '奥克兰·Kiri Te Kanawa Theatre', '奥克兰·Auckland Town Hall', '惠灵顿·Michael Fowler Centre', '基督城·Isaac Theatre Royal',
    ],
    arena: [
      '悉尼·Qudos Bank Arena', '悉尼·ICC Sydney Theatre', '墨尔本·Rod Laver Arena', '墨尔本·John Cain Arena', '布里斯班·Brisbane Entertainment Centre',
      '珀斯·RAC Arena', '阿德莱德·Adelaide Entertainment Centre', '奥克兰·Spark Arena', '惠灵顿·TSB Bank Arena', '基督城·Wolfbrook Arena',
      '纽卡斯尔·Newcastle Entertainment Centre', '堪培拉·AIS Arena',
    ],
    stadium: [
      '悉尼·Accor Stadium', '悉尼·Allianz Stadium', '悉尼·Sydney Cricket Ground', '墨尔本·Marvel Stadium', '墨尔本·Melbourne Cricket Ground',
      '布里斯班·Suncorp Stadium', '珀斯·Optus Stadium', '阿德莱德·Adelaide Oval', '奥克兰·Eden Park', '惠灵顿·Sky Stadium',
      '基督城·Apollo Projects Stadium', '吉朗·GMHBA Stadium',
    ],
    residency: [
      '悉尼·Sydney Opera House (Residency)', '悉尼·The Star Event Centre', '悉尼·ICC Sydney Theatre (Residency)', '墨尔本·Arts Centre Melbourne (Residency)',
      '墨尔本·Palais Theatre (Residency)', '布里斯班·The Tivoli', '奥克兰·Kiri Te Kanawa Theatre (Residency)', '黄金海岸·The Star Gold Coast',
    ],
  },
};

export function getVenuePool(regionId: string, tier: TourTier): string[] {
  const book = VENUES[regionId] ?? VENUES.us;
  const arr = book[tier] ?? VENUES.us[tier];
  if (arr.length === 0) return VENUES.us[tier];
  return arr;
}

export function regionVenueCount(regionId: string): number {
  const book = VENUES[regionId] ?? VENUES.us;
  return Object.values(book).reduce((t, a) => t + a.length, 0);
}
