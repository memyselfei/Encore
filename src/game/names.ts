/* 姓名、歌名、专辑名的程序化生成 */
import { Rng } from './rng';
import { RADIO_FORMATS, availableRadioProfiles } from './radioformats';
import { GenreId } from './types';

export type NameLang = 'en' | 'zh';

const MALE = [
  'Avery', 'Caleb', 'Damon', 'Elias', 'Felix', 'Gideon', 'Harlan', 'Isaac', 'Jonah', 'Lucas', 'Miles', 'Nathan',
  'Owen', 'Preston', 'Quincy', 'Reid', 'Silas', 'Theo', 'Victor', 'Wesley', 'Xavier', 'Zane', 'Adrian', 'Beckett',
  'Curtis', 'Desmond', 'Elliot', 'Franklin', 'Graham', 'Hugo', 'Ivan', 'Jasper', 'Kenneth', 'Leon', 'Marcus', 'Neil',
  'Oscar', 'Percy', 'Raymond', 'Samuel', 'Tobias', 'Vincent', 'Warren', 'Amos', 'Bennett', 'Cliff', 'Dean', 'Eddie',
  'Floyd', 'Gene', 'Howard', 'Jack', 'Keith', 'Larry', 'Marty', 'Nolan', 'Randy', 'Scott', 'Terry', 'Walter', 'Abel', 'Rory',
];

const FEMALE = [
  'Adeline', 'Ava', 'Beatrice', 'Camille', 'Clara', 'Dahlia', 'Diana', 'Eliza', 'Evelyn', 'Faye', 'Georgia', 'Gloria',
  'Hazel', 'Iris', 'Josephine', 'June', 'Lila', 'Loretta', 'Lucille', 'Mabel', 'Marjorie', 'Mia', 'Nadia', 'Naomi',
  'Nina', 'Odette', 'Olive', 'Priscilla', 'Ramona', 'Rosalie', 'Ruby', 'Sabrina', 'Simone', 'Stella', 'Sylvia', 'Tessa',
  'Vera', 'Vivian', 'Wanda', 'Zoe', 'Bonnie', 'Carla', 'Della', 'Estelle', 'Gwen', 'Hattie', 'Ivy', 'Jolene', 'Kendra',
  'Leona', 'Mona', 'Peggy', 'Rita', 'Sadie', 'Tina', 'Valerie', 'Willa', 'Anita', 'Beverly', 'Claudia', 'Denise', 'Erica',
  'Farrah', 'Gina', 'Heather', 'Jackie', 'Kim', 'Lisa', 'Mandy', 'Nicole', 'Pam', 'Renee', 'Sonia', 'Tanya', 'Vanessa',
];

const SURNAMES = [
  'Abbott', 'Barlow', 'Calloway', 'Dalton', 'Everett', 'Fairchild', 'Galloway', 'Harlow', 'Ingram', 'Jamison', 'Keller',
  'Langley', 'Mercer', 'Nash', 'Oakley', 'Prescott', 'Quinn', 'Radcliffe', 'Sinclair', 'Thorne', 'Underwood', 'Vance',
  'Whitaker', 'Yates', 'Ashford', 'Boone', 'Chambers', 'Dawson', 'Ellery', 'Fletcher', 'Granger', 'Holloway', 'Kendrick',
  'Lockwood', 'Monroe', 'North', 'Pritchard', 'Ryder', 'Sutton', 'Trent', 'Vickers', 'Winslow', 'York', 'Bentley',
  'Chase', 'Duvall', 'Emerson', 'Fontaine', 'Gibson', 'Harmon', 'Iverson', 'Keaton', 'Lennox', 'Marlowe', 'Paxton',
  'Quaid', 'Ripley', 'Sterling', 'Tate', 'Vaughn', 'Ward', 'Wilder', 'Hollis', 'Merritt', 'Sorrell', 'Beaumont',
];

const ZH_SURNAMES = ['林', '苏', '陈', '周', '许', '沈', '顾', '江', '陆', '唐', '宋', '叶', '程', '白', '夏', '温', '秦', '方', '乔', '洛', '黎', '纪', '盛', '闻', '裴', '梁', '钟', '何', '余', '傅'];
const ZH_GIVEN = ['晚星', '念', '屿', '野', '知夏', '予安', '清和', '星野', '听澜', '映雪', '南乔', '一诺', '子衿', '云舒', '时雨', '书瑶', '明轩', '嘉树', '景行', '思齐', '亦辰', '若溪', '北辰', '可欣', '安然', '寻', '澜', '茉', '晴朗', '朝朝', '暮暮', '青柠', '舟', '声', '歌', '遥', '肆', '燃', '澈', '未眠'];

const BAND_ADJ = ['Velvet', 'Neon', 'Paper', 'Midnight', 'Electric', 'Crimson', 'Silver', 'Lunar', 'Copper', 'Static', 'Golden', 'Rebel', 'Cosmic', 'Bitter', 'Hollow', 'Wild', 'Painted', 'Radio', 'Tangerine', 'Satin', 'Marble', 'Feral', 'Lucid', 'Poisoned', 'Glittering', 'Wicked', 'Amber', 'Obsidian', 'Chrome', 'Velour', 'Lucky', 'Distant', 'Sapphire', 'Fever', 'Modern', 'Pale', 'Restless', 'Rusty', 'Savage', 'Tender'];
const BAND_NOUNS = ['Hours', 'Saints', 'Wolves', 'Runners', 'Owls', 'Tides', 'Kites', 'Kids', 'Hearts', 'Bloom', 'Cinema', 'Youth', 'Avenue', 'Motel', 'Poets', 'Rodeo', 'Sweets', 'Crown', 'Meridian', 'Pines', 'Ghosts', 'Signals', 'Lanterns', 'Tigers', 'Angels', 'Mirage', 'Parade', 'Hotel', 'Orchestra', 'Choir', 'Cassette', 'Revolver', 'Holiday', 'Dreamers', 'Runaways', 'Lovers', 'Tragedies', 'Pilots', 'Divers', 'Machines', 'Limousines', 'Bastards', 'Valentines', 'Thieves', 'Prophets', 'Bicycles', 'Explorers'];

const ZH_BAND_A = ['夜航', '霓虹', '南风', '野火', '白昼', '午夜', '橘子', '太空', '银河', '失重', '海岸线', '仙人掌', '琥珀', '纸飞机', '无线电', '热带', '荒原', '玻璃', '落日', '孤岛', '红色', '蓝色', '金色', '潮湿', '浪漫', '热浪', '春潮', '北纬', '东经', '零点'];
const ZH_BAND_B = ['乐队', '计划', '飞船', '俱乐部', '电台', '旅馆', '商店', '合唱团', '旅行社', '观察站', '放映厅', '俱乐部', '信号', '花园', '动物园', '冲浪板', '电影院', '唱片行', '大饭店', '气象站', '游击队', '诗社', '游乐场', '便利店'];

const ZH_WORDS_A = ['夜', '晚', '心', '星', '遗', '童', '银', '失', '温', '荒', '季', '旅', '霓', '海', '时', '清', '梦', '南', '北', '少', '夏', '秋', '冬', '春', '微', '余', '回', '沙', '绿', '浪', '秘', '心', '你', '再', '自', '浪', '孤', '热', '初', '后', '晴', '雨', '永', '瞬', '烟', '月', '黎', '黄', '花', '风', '山', '雾', '白', '红', '蓝', '玻', '海', '晴', '空', '飞', '行', '迷', '幻', '无', '有', '如', '若', '不', '未', '小', '大', '好', '最', '很', '太', '假', '真', '甜', '苦', '疯', '野', '光', '声', '色', '味', '感', '觉', '线', '面', '点', '圈', '岛', '河', '湖', '港', '街', '路', '桥', '站', '城', '镇', '村', '家', '房', '店', '馆', '厅', '院', '园', '场', '所', '界', '边', '角', '端', '头', '尾', '前', '后', '里', '外', '上', '下', '中', '间'];
const ZH_WORDS_B = ['色', '风', '动', '河', '憾', '话', '河', '重', '柔', '野', '节', '途', '虹', '岸', '差', '醒', '中', '方', '灵', '年', '日', '恋', '眠', '潮', '光', '温', '响', '漠', '洲', '漫', '密', '事', '好', '见', '由', '漫', '独', '烈', '恋', '来', '天', '天', '远', '间', '火', '光', '明', '昏', '开', '吹', '谷', '霭', '昼', '夜', '色', '璃', '浪', '夜', '空', '翔', '星', '路', '想', '限', '名', '约', '知', '来', '眠', '梦', '城', '唱', '爱', '远', '酷', '实', '蜜', '咖啡', '狂', '兽', '亮', '音', '彩', '道', '情', '引', '隔', '离', '聚', '会', '圈', '屿', '湾', '畔', '港', '道', '口', '头', '台', '楼', '窗', '门', '灯', '酒', '茶', '糖', '盐', '雨', '雪', '云', '雾', '星', '月', '阳', '晨', '夕', '夜'];

const TITLE_ADJ = ['Midnight', 'Golden', 'Electric', 'Broken', 'Sweet', 'Lonely', 'Burning', 'Silent', 'Velvet', 'Neon', 'Wild', 'Endless', 'Fading', 'Crystalline', 'Bittersweet', 'Restless', 'Paper', 'Silver', 'Hollow', 'Bleeding', 'Dancing', 'Pretty', 'Lazy', 'Heavy', 'Tender', 'Reckless', 'Blue', 'Scarlet', 'Pale', 'Fever', 'Liquid', 'Satin', 'Cosmic', 'Slow', 'Modern', 'Radio', 'Summer', 'Winter', 'Last', 'First', 'Little', 'Big', 'Strange', 'Perfect', 'Dangerous', 'Beautiful', 'Cheap', 'Holy', 'Guilty', 'Naked', 'Parallel', 'Magnetic', 'Chemical', 'Digital', 'Plastic', 'Bourbon', 'Cherry', 'Savage', 'Tiny', 'Distant', 'Foolish', 'Lucky', 'Heavenly', 'Crimson', 'Hazy', 'Smooth', 'Shiny', 'Dirty', 'Pretty', 'Uptown', 'Downtown', 'Late Night', 'Slow Motion', 'Technicolor', 'Supernatural', 'Disco', 'Electric', 'Turbo', 'Cosmic', 'Funky', 'Velvet', 'Lonely', 'Summer', 'Winter', 'Paper', 'Gilded', 'Feral', 'Gentle', 'Psycho', 'Sugar', 'Sweet', 'Bitter'];
const TITLE_NOUN = ['Heart', 'Nights', 'Fire', 'Rain', 'Avenue', 'Telephone', 'Lover', 'Stranger', 'Highway', 'City', 'Dream', 'Ghost', 'Summer', 'Winter', 'Ocean', 'Skyline', 'Crown', 'Fever', 'Rhythm', 'Heartbeat', 'Kiss', 'Goodbye', 'Morning', 'Sunrise', 'Shadows', 'Rope', 'Youth', 'Paradise', 'Motel', 'Radio', 'Record', 'Cassette', 'Neon', 'Tides', 'Embers', 'Halo', 'Echo', 'Riot', 'Parade', 'Holiday', 'Miracle', 'Religion', 'Remedy', 'Poison', 'Sugar', 'Honey', 'Dynamite', 'Cigarette', 'Lipstick', 'Leather', 'Denim', 'Motorbike', 'Satellite', 'Symphony', 'Melody', 'Anthem', 'Lullaby', 'Serenade', 'Medicine', 'Memory', 'Photograph', 'Polaroid', 'Postcard', 'Boulevard', 'Diner', 'Payphone', 'Rooftop', 'Basement', 'Rollercoaster', 'Vinyl', 'Heartbreak', 'Heartache', 'Revenge', 'Karma', 'Whiplash', 'Heartthrob', 'Showstopper', 'Daydream', 'Moonlight', 'Starlight', 'Spotlight', 'Nightlife', 'Afterparty', 'Confetti', 'Champagne', 'Cinnamon', 'Strawberry', 'Peach', 'Disco', 'Boogie', 'Hustle', 'Groove', 'Shakedown', 'Body', 'Baby', 'Darling', 'Honeybee', 'Butterfly', 'Hurricane', 'Wildfire', 'Landslide', 'Earthquake', 'Supernova', 'Gravity', 'Chemistry', 'Telepathy', 'Ecstasy', 'Euphoria', 'Insomnia', 'Nostalgia', 'Vertigo', 'Limousine', 'Jetlag', 'Vacation', 'Honeymoon', 'Getaway', 'Runaway', 'Hideaway', 'Rendezvous', 'Waterfall', 'Horizon', 'Garden', 'Kingdom', 'Sanctuary', 'Playground', 'Wardrobe', 'Mirror', 'Silhouette', 'Suitcase', 'Airplane', 'Train', 'Freeway', 'Boardwalk', 'Pavement', 'Stardust', 'Moonshine', 'Daylight', 'Sunburn', 'Tattoo', 'Perfume', 'Magazine', 'Movies', 'Curtain', 'Theater', 'Opera', 'Rhapsody', 'Ballad', 'Lullaby', 'Firework', 'Firefly', 'Sundress', 'Blue Jeans', 'Cowboy', 'Angel', 'Devil', 'Sinner', 'Saint', 'Outlaw', 'Renegade', 'Runaway'];
const TITLE_VERB = ['Dance', 'Run', 'Drive', 'Kiss', 'Hold', 'Love', 'Lose', 'Fight', 'Shout', 'Cry', 'Fly', 'Fall', 'Burn', 'Shine', 'Break', 'Chase', 'Call', 'Wait', 'Stay', 'Go', 'Take', 'Give', 'Want', 'Need', 'Feel', 'Touch', 'Dream', 'Sing', 'Play', 'Ride', 'Walk', 'Talk', 'Taste', 'Spin', 'Shake', 'Move', 'Groove', 'Roll', 'Bounce', 'Sway', 'Fade', 'Escape', 'Survive', 'Remember', 'Forget', 'Forgive', 'Believe', 'Pretend', 'Wonder', 'Wander', 'Whisper', 'Scream', 'Spark', 'Crash', 'Crawl', 'Climb', 'Sink', 'Swim', 'Shine', 'Glow', 'Melt', 'Float', 'Drift', 'Swing', 'Slide', 'Jump', 'Breathe', 'Smile', 'Tease', 'Promise', 'Follow', 'Leave', 'Return', 'Haunt', 'Heal', 'Steal'];

const PLURAL: Record<string, string> = {
  Heart: 'Hearts', Nights: 'Nights', Dream: 'Dreams', Ghost: 'Ghosts', Kiss: 'Kisses', Stranger: 'Strangers', Lover: 'Lovers',
  Memory: 'Memories', Melody: 'Melodies', City: 'Cities', Fire: 'Fires', Flame: 'Flames', Song: 'Songs', Star: 'Stars',
  Eyes: 'Eyes', Angel: 'Angels', Devil: 'Devils', Sinner: 'Sinners', Saint: 'Saints', Outlaw: 'Outlaws', Cowboy: 'Cowboys',
  Boy: 'Boys', Girl: 'Girls', Child: 'Children', Woman: 'Women', Man: 'Men', Fool: 'Fools', Hero: 'Heroes', Villain: 'Villains',
  Rumor: 'Rumors', Secret: 'Secrets', Letter: 'Letters', Word: 'Words', Promise: 'Promises', Lie: 'Lies', Kisses: 'Kisses',
};

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function pluralize(noun: string): string {
  return PLURAL[noun] ?? `${noun}s`;
}

const GENRE_TITLE_WORDS: Partial<Record<GenreId, { adj: string[]; noun: string[] }>> = {
  country: { adj: ['Dusty', 'Backroad', 'Whiskey', 'Lonestar', 'Bootleg', 'Porchlight', 'Truckbed', 'Muddy', 'Small Town', 'Rodeo'], noun: ['Truck', 'Whiskey', 'Dirt Road', 'Boots', 'Porch', 'River', 'Tailgate', 'Rodeo', 'Front Porch', 'Pickup', 'Bonfire', 'Tractor', 'Moonshine', 'Church Pew'] },
  hiphop: { adj: ['Big', 'Rich', 'Ghetto', 'Golden', 'Late Night', 'Uptown', 'No Cap', 'Hot', 'Savage', 'Flex'], noun: ['Energy', 'Hustle', 'Flex', 'Chain', 'Benz', 'Crib', 'Block', 'Crew', 'Flow', 'Bandz', 'Drip', 'Hustle', 'Money', 'Mode', 'Squad', 'Bounce', 'Grind', 'Cypher', 'Bars'] },
  metal: { adj: ['Eternal', 'Blackened', 'Frozen', 'Infernal', 'Shattered', 'Forgotten', 'Bloodstained', 'Obsidian', 'Serrated', 'Thundering'], noun: ['Abyss', 'Throne', 'Requiem', 'Armageddon', 'Necropolis', 'Titan', 'Wrath', 'Obelisk', 'Cathedral', 'Legion', 'Storm', 'Crown', 'Hellfire', 'Valkyrie', 'Dominion'] },
  punk: { adj: ['Suburban', 'Broke', 'Riot', 'Snotty', 'Bored', 'Fast', 'Dead End', 'No Future', 'Static', 'Cheap'], noun: ['Riot', 'Kids', 'Anthem', 'Youth', 'Chaos', 'Rebel', 'Noise', 'Punk', 'Racket', 'Uprising', 'Clash'] },
  edm: { adj: ['Neon', 'Midnight', 'Infinite', 'Electric', 'Laser', 'Hyper', 'Afterhours', 'Cosmic', 'Turbo', 'Starlit'], noun: ['Rave', 'Pulse', 'Drop', 'Rush', 'Horizon', 'Waves', 'Circuit', 'Bloom', 'Skyline', 'Firefly', 'Festival', 'Vibrations', 'Illusion', 'Frequency'] },
  jazz: { adj: ['Blue', 'Smoky', 'Velvet', 'Late', 'Mellow', 'After Hours', 'Moonlit', 'Sweet', 'Cool', 'Drifting'], noun: ['Blue', 'Moon', 'Avenue', 'Nocturne', 'Cocktail', 'Bebop', 'Swing', 'Ballad', 'Lounge', 'Serenade', 'Whispers', 'Rendezvous', 'Rhapsody'] },
  soul: { adj: ['Sweet', 'Soulful', 'Velvet', 'Warm', 'Golden', 'Tender', 'Lovin\'', 'Funky', 'Honey', 'Southern'], noun: ['Soul', 'Feeling', 'Groove', 'Love', 'Heart', 'Good Thing', 'Good Lovin\'', 'Gospel', 'Sunday', 'Embrace', 'Kiss', 'Ride'] },
  disco: { adj: ['Boogie', 'Night Fever', 'Funky', 'Shiny', 'Mirrorball', 'Dancing', 'Disco', 'Satin', 'Glitter', 'Hot'], noun: ['Boogie', 'Fever', 'Night', 'Groove', 'Floor', 'Queen', 'Hustle', 'Funk', 'Paradise', 'Lights', 'Mirage', 'Lady'] },
  rnb: { adj: ['Smooth', 'Silky', 'Slow', 'Velvet', 'Nasty', 'Sweet', 'Midnight', 'Sensual', 'Pretty', 'Late Night'], noun: ['Whisper', 'Touch', 'Body', 'Love', 'Kiss', 'Vibe', 'Pillowtalk', 'Motion', 'Sugar', 'Cravings', 'Fantasy', 'Silhouette', 'Temptation'] },
};

function pickGenreWord(rng: Rng, list: string[], genre?: GenreId, key?: 'adj' | 'noun'): string {
  const gw = genre ? GENRE_TITLE_WORDS[genre] : undefined;
  if (gw && key && rng.chance(0.42)) {
    const arr = gw[key];
    if (arr && arr.length) return rng.pick(arr);
  }
  return rng.pick(list);
}

function genEnglishSongTitle(rng: Rng, genre?: GenreId): string {
  const A = () => pickGenreWord(rng, TITLE_ADJ, genre, 'adj');
  const N = () => pickGenreWord(rng, TITLE_NOUN, genre, 'noun');
  const V = () => rng.pick(TITLE_VERB);
  const n1 = N();
  const n2 = N();
  const a1 = A();
  const v1 = V();
  const patterns: (() => string)[] = [
    () => `${a1} ${n1}`,
    () => `Midnight ${n1}`,
    () => `${n1} in the ${n2}`,
    () => `${v1} with Me`,
    () => `${v1} Me ${a1}`,
    () => `The ${a1} ${n1}`,
    () => `Don't ${v1} ${n1}`,
    () => `I ${v1} the ${n1}`,
    () => `${n1} & ${n2}`,
    () => `${a1} ${n1} ${n2}`,
    () => `You ${v1} Me`,
    () => `${n1} of ${n2}`,
    () => `All the ${a1} ${pluralize(n1)}`,
    () => `We ${v1} ${n1}`,
    () => `Let's ${v1} the ${n1}`,
    () => `Ain't No ${n1}`,
    () => `Nothing but ${n1}`,
    () => `${v1}ing on the ${n2}`,
    () => `Saturday ${n1}`,
    () => `Summer ${n1}`,
    () => `Last ${n1}`,
    () => `Dear ${n1}`,
    () => `Hey, ${n1}`,
    () => `Goodbye, ${n1}`,
    () => `${n1} (${a1})`,
    () => `Little ${n1}`,
    () => `${a1} ${n1} Blues`,
    () => `${n1} No. 1`,
    () => `Mr. ${n1}`,
    () => `Miss ${n1}`,
    () => `${n1} Tonight`,
    () => `One More ${n1}`,
  ];
  // 修正动名词拼写
  return rng.pick(patterns)()
    .replace(/Danceing/g, 'Dancing').replace(/Shineing/g, 'Shining').replace(/Smileing/g, 'Smiling').replace(/Teaseing/g, 'Teasing')
    .replace(/Promiseing/g, 'Promising').replace(/Leaveing/g, 'Leaving').replace(/Breatheing/g, 'Breathing').replace(/Gloweing/g, 'Glowing');
}

function genChineseTitle(rng: Rng): string {
  const a = rng.pick(ZH_WORDS_A);
  const b = rng.pick(ZH_WORDS_B);
  if (a === b) return `${a}${rng.pick(['光', '色', '声', '夜', '风', '海', '梦', '歌'])}`;
  return rng.chance(0.82) ? `${a}${b}` : `${a}的${b}`;
}

export function genSongTitle(rng: Rng, opts: { used: Set<string>; lang: NameLang; genre?: GenreId }): string {
  for (let i = 0; i < 30; i++) {
    const t = opts.lang === 'zh' ? genChineseTitle(rng) : genEnglishSongTitle(rng, opts.genre);
    if (!opts.used.has(t)) {
      opts.used.add(t);
      return t;
    }
  }
  const fallback = `${opts.lang === 'zh' ? genChineseTitle(rng) : genEnglishSongTitle(rng, opts.genre)} ${opts.used.size % 97}`;
  opts.used.add(fallback);
  return fallback;
}

const ALBUM_PATTERNS_EN: ((rng: Rng) => string)[] = [
  (r) => `${r.pick(TITLE_ADJ)} ${r.pick(['Hearts', 'Nights', 'Days', 'Dreams', 'Streets', 'Lights', 'Songs', 'Stories', 'Letters', 'Portraits'])}`,
  (r) => `The ${r.pick(TITLE_NOUN)} ${r.pick(['Tapes', 'Sessions', 'Files', 'Chronicles', 'Papers', 'Recordings', 'Diaries'])}`,
  (r) => `${r.pick(TITLE_NOUN)} & ${r.pick(TITLE_NOUN)}`,
  (r) => `Songs for ${r.pick(['Dreamers', 'Lovers', 'Runaways', 'Losers', 'Believers', 'Strangers', 'the Lonely', 'the Restless'])}`,
  (r) => `A ${r.pick(TITLE_ADJ)} ${r.pick(['Kind of Love', 'New Day', 'Night to Remember', 'Place in Time', 'Way Home', 'Season'])}`,
  (r) => `${r.pick(TITLE_NOUN)} in ${r.pick(['Color', 'Motion', 'Bloom', 'Ruins', 'Reverse', 'Velvet', 'Echoes', 'Static'])}`,
  (r) => `${r.pick(TITLE_ADJ)} ${r.pick(['Mind', 'Machine', 'Soul', 'Generation', 'Heart', 'Revolution', 'Odyssey', 'Horizon', 'Motel', 'Paradise'])}`,
  (r) => `The ${r.pick(['Rise and Fall', 'Art of', 'Sound of', 'Book of', 'Ballad of', 'Edge of', 'Weight of', 'Color of'])} ${r.pick(['Falling', 'Fame', 'Letting Go', 'Neon', 'Us', 'Gravity', 'Silence', 'Tomorrow', 'Desire'])}`,
  (r) => `Portrait of a ${r.pick(['Lady', 'Lover', 'Dreamer', 'Heartbreaker', 'Runaway', 'Believer', 'Stranger', 'Giant'])}`,
  (r) => `${r.pick(TITLE_ADJ)} ${r.pick(['Ones', 'Fools', 'Dreamers', 'Hearts', 'Lovers', 'Saints', 'Rebels', 'Hours'])}`,
  (r) => `Meet the ${r.pick(['Natives', 'Dreamers', 'Machine', 'Family', 'Runaways', 'Originals', 'New Romantics'])}`,
  (r) => `No ${r.pick(['Regrets', 'Promises', 'Apologies', 'Limits', 'Filter', 'Looking Back', 'Tomorrow'])}`,
  (r) => `${r.pick(['Super', 'Silver', 'Retro', 'Future', 'Modern', 'Techno', 'Cosmic', 'Disco', 'Hyper', 'Mega'])} ${r.pick(['Nova', 'Lover', 'Dream', 'Sound', 'Youth', 'Nights', 'Sunrise', 'Motion', 'Paradise', 'Machine'])}`,
];

export function genAlbumTitle(rng: Rng, opts: { used: Set<string>; lang: NameLang; artistName: string }): string {
  for (let i = 0; i < 40; i++) {
    let t: string;
    if (opts.lang === 'zh') {
      const a = rng.pick(['夜', '晚', '星', '心', '梦', '海', '风', '时', '光', '你', '我', '他', '她', '旅', '夏', '冬', '春', '秋', '花', '雾', '云', '雨', '晴', '雪', '月', '日', '晨', '夕', '岛', '城', '街', '路']);
      const b = rng.pick(['行', '光', '色', '空', '代', '纪', '事', '歌', '集', '录', '店', '馆', '城', '海', '潮', '夜', '梦', '心', '声', '书', '诗', '信', '语', '白', '屿', '港', '线', '面', '游', '记', '者', '人', '间', '端', '处', '方', '年', '季', '日', '夜', '游', '吟', '想', '曲', '辑']);
      const c = rng.pick(['', '', '', '的', '之', '·', '与', '和']);
      t = rng.chance(0.75) ? `${a}${c}${b}` : `${a}${a === b ? '之' : ''}${b}${b === a ? '光' : ''}`;
      if (c === '·' || c === '与' || c === '和') t = `${a}${c}${b}`;
      if (rng.chance(0.2)) t = `${a}${b}${rng.pick(['录', '集', '纪', '志', '店', '手册', '电台', '来信', '情歌', '狂想'])}`;
    } else {
      if (rng.chance(0.08)) t = opts.artistName.replace(/^The /, '');
      else t = rng.pick(ALBUM_PATTERNS_EN)(rng);
    }
    if (!opts.used.has(t)) {
      opts.used.add(t);
      return t;
    }
  }
  return `${opts.lang === 'zh' ? genChineseTitle(rng) : rng.pick(TITLE_ADJ) + ' ' + rng.pick(TITLE_NOUN)} Vol. ${opts.used.size % 89}`;
}

export function genPersonName(rng: Rng, lang: NameLang, gender: 'm' | 'f' | 'any' = 'any'): string {
  if (lang === 'zh') {
    const g = gender === 'any' ? (rng.chance(0.5) ? 'm' : 'f') : gender;
    const given = rng.pick(ZH_GIVEN);
    return rng.pick(ZH_SURNAMES) + (given.length > 2 ? given : (g === 'm' && rng.chance(0.3) ? given + rng.pick(['之', '然', '舟', '川', '野']) : given));
  }
  const g = gender === 'any' ? (rng.chance(0.5) ? 'm' : 'f') : gender;
  return `${rng.pick(g === 'm' ? MALE : FEMALE)} ${rng.pick(SURNAMES)}`;
}

export function genBandName(rng: Rng, lang: NameLang): string {
  if (lang === 'zh') {
    return `${rng.pick(ZH_BAND_A)}${rng.pick(ZH_BAND_B)}`;
  }
  const patterns: (() => string)[] = [
    () => `The ${rng.pick(BAND_ADJ)} ${rng.pick(BAND_NOUNS)}`,
    () => `${rng.pick(BAND_ADJ)} ${rng.pick(BAND_NOUNS)}`,
    () => `${rng.pick(BAND_NOUNS)} of ${rng.pick(['Noise', 'Mercury', 'the Moon', 'Tomorrow', 'the West', 'Dust', 'Steel', 'Velvet'])}`,
    () => `${rng.pick(['Captain', 'Doctor', 'Sister', 'Mister', 'Lady', 'King'])} ${rng.pick(BAND_ADJ)}`,
    () => `The ${rng.pick(['Rise', 'Fall', 'Curse', 'Ballad', 'Legacy', 'Ghost', 'Return'])} of ${rng.pick(BAND_ADJ)} ${rng.pick(['Rome', 'Spring', 'the King', 'Love', 'the West', 'Oz', 'Tomorrow'])}`,
  ];
  return rng.pick(patterns)();
}

export function genArtistName(rng: Rng, lang: NameLang, trackName?: string): string {
  // 用名字池与已有艺人做去重（由调用方保证）
  if (lang === 'zh') {
    const roll = rng.next();
    if (roll < 0.68) return genPersonName(rng, 'zh', rng.chance(0.5) ? 'm' : 'f');
    return `${rng.pick(ZH_BAND_A)}${rng.pick(['乐队', '计划', '俱乐部', '合唱团', '乐团', '组合'])}`;
  }
  if (rng.chance(0.45)) return genPersonName(rng, 'en', rng.chance(0.52) ? 'f' : 'm');
  return genBandName(rng, 'en');
}

export function genStaffName(rng: Rng): string {
  const pool = ['陈可欣', '周立衡', '林思远', '许安然', '沈嘉树', '顾清和', '江雨桐', '唐一鸣', '宋知夏', '叶明轩', '程书瑶', '白景行', '夏子衿', '温以宁', '秦北辰', '方若溪', '乔亦辰', '洛云舒', '黎时雨', '纪南乔', '盛清欢', '闻朝暮', '裴星野', '梁子墨', '钟意', '何遇', '余温', '傅知遇', '苏木', '林深'];
  return rng.pick(pool);
}

export function genProducerName(rng: Rng): string {
  return rng.chance(0.5) ? genPersonName(rng, 'en', rng.chance(0.5) ? 'm' : 'f') : genPersonName(rng, 'zh', 'any');
}

const CREATOR_NAMES = ['Prankster Pete', 'Meme Queen Mia', 'The Reaction Bros', 'DJ Snacksize', 'Silly Sally', 'Captain Chaos', 'Uncle Spoof', 'Kiki Karaoke', 'The Copycat Twins', 'DJ Memelord', 'Laughing Lily', 'Sir Spoofalot', 'Dance Diva Dana', 'MC Mishap', 'The Parody Prince', 'Wacky Wendy'];
export function genCreatorName(rng: Rng): string {
  return rng.pick(CREATOR_NAMES);
}



export function genRadioStation(rng: Rng, year?: number): string {
  const call = `${rng.pick(['K', 'W', 'Z'])}${rng.int(2, 9)}${rng.pick(['Q', 'X', 'R', 'M', 'Z', 'F', 'L', 'P'])}${rng.pick(['', 'FM'])}`;
  const pool = year != null ? availableRadioProfiles(year).map((p) => p.name) : RADIO_FORMATS;
  return `${call} ${rng.pick(pool.length ? pool : RADIO_FORMATS)}`;
}

export { RADIO_FORMATS, cap };
