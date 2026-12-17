# -*- coding: utf-8 -*-
"""Generate original instrumental soundtrack (34 genres x 2 tracks, 44.1kHz stereo WAV) + SFX for 金曲年代 ENCORE.
Pure numpy additive synthesis + algorithmic composition. Deterministic per track seed."""
import os, sys, math, json, wave, time, random
import numpy as np
from multiprocessing import Pool

SR = 44100
TWO_PI = 2.0 * math.pi
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

args = sys.argv[1:]
TEST = '--test' in args
# 每首配乐时长随机化（r35）：不固定为同一长度；仅在 TEST 或显式设置 ENCORE_AUDIO_DUR 时使用统一时长
_ENV_DUR = os.environ.get('ENCORE_AUDIO_DUR')
DUR = float(_ENV_DUR) if _ENV_DUR is not None else (12 if TEST else 160)  # fallback default
TRACK_DURATION_MIN = 115   # 1:55
TRACK_DURATION_MAX = 195   # 3:15
def assign_track_durations(metas):
    """为每首歌分配独立随机时长（秒，整数）：确定性随机洗牌，68 首互不相同，每次重生成结果一致。"""
    if _ENV_DUR is not None:
        for m in metas: m['dur'] = float(_ENV_DUR)
        return
    if TEST:
        for m in metas: m['dur'] = 12.0
        return
    pool = list(range(TRACK_DURATION_MIN, TRACK_DURATION_MAX + 1))
    random.Random(20261217).shuffle(pool)
    for i, m in enumerate(metas):
        m['dur'] = float(pool[i % len(pool)])
BGM_DIR = os.path.join(ROOT, 'test_audio', 'bgm') if TEST else os.path.join(ROOT, 'public', 'audio', 'bgm')
SFX_DIR = os.path.join(ROOT, 'test_audio', 'sfx') if TEST else os.path.join(ROOT, 'public', 'audio', 'sfx')
MANIFEST_TS = os.path.join(ROOT, 'test_audio', 'test_manifest.ts') if TEST else os.path.join(ROOT, 'src', 'audioManifest.ts')

GENRES = [
    ('pop', '流行 Pop'), ('rock', '摇滚 Rock'), ('soul', '灵魂乐 Soul'), ('country', '乡村 Country'), ('folk', '民谣 Folk'),
    ('jazz', '爵士 Jazz'), ('disco', '迪斯科 Disco'), ('funk', '放克 Funk'), ('punk', '朋克 Punk'), ('metal', '金属 Metal'),
    ('hiphop', '嘻哈 Hip-Hop'), ('rnb', '节奏布鲁斯 R&B'), ('edm', '电子舞曲 EDM'), ('synthpop', '合成器流行 Synth-Pop'),
    ('grunge', '垃圾摇滚 Grunge'), ('reggae', '雷鬼 Reggae'), ('latin', '拉丁 Latin'), ('blues', '布鲁斯 Blues'),
    ('gospel', '福音 Gospel'), ('classical', '古典 Classical'), ('swing', '摇摆大乐队 Swing'), ('rockabilly', '洛卡比里 Rockabilly'),
    ('altrock', '另类摇滚 Alt Rock'), ('indie', '独立 Indie'), ('emo', '情绪摇滚 Emo'), ('bluegrass', '蓝草 Bluegrass'),
    ('americana', '美式民谣 Americana'), ('smoothjazz', '顺畅爵士 Smooth Jazz'), ('house', '浩室 House'), ('kpop', 'K-Pop'),
    ('jpop', 'J-Pop'), ('reggaeton', '雷鬼顿 Reggaeton'), ('citypop', '城市流行 City Pop'), ('trap', '陷阱说唱 Trap'),
]

SCALES = {
    'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10],
    'mixolydian': [0, 2, 4, 5, 7, 9, 10], 'phrygian': [0, 1, 3, 5, 7, 8, 10], 'harmonic': [0, 2, 3, 5, 7, 8, 11],
}

# ---------------------------------------------------------------------------------------------
# Style definitions: 34 genres. bpms/scales/progs chosen per variant.
# ---------------------------------------------------------------------------------------------
STYLES = {
    'pop': dict(bpms=[108, 122], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4], [0, 2, 3, 4]], drums='pop', bass='pop8', comp='piano', comp_rh='strum8', pad='strings', lead='synth', lead_gain=0.9, swing=0.0),
    'rock': dict(bpms=[122, 138], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [0, 3, 4, 0], [0, 5, 3, 4]], drums='rock', bass='rock8', comp='power', comp_rh='strum8', pad='strings', lead='gtr', lead_gain=0.95, swing=0.0, drive=0.45),
    'soul': dict(bpms=[92, 106], scales=['major', 'dorian'], progs=[[0, 3, 4, 0], [0, 1, 3, 4], [5, 3, 0, 4]], drums='soul', bass='funk', comp='epiano', comp_rh='sync', pad='strings', lead='brass', lead_gain=0.85, swing=0.08, seventh=True),
    'country': dict(bpms=[104, 122], scales=['major', 'mixolydian'], progs=[[0, 3, 0, 4], [0, 5, 3, 4], [0, 0, 3, 4]], drums='country', bass='two', comp='strum', comp_rh='strum8', pad='strings', lead='twang', lead_gain=0.95, swing=0.06),
    'folk': dict(bpms=[88, 102], scales=['major', 'mixolydian'], progs=[[0, 3, 0, 4], [0, 5, 3, 0], [0, 3, 5, 4]], drums='folk', bass='two', comp='strum', comp_rh='travis', pad='strings', lead='flute', lead_gain=0.85, swing=0.0),
    'jazz': dict(bpms=[126, 146], scales=['major', 'dorian'], progs=[[1, 4, 0, 0], [1, 4, 0, 5], [0, 5, 1, 4]], drums='jazz', bass='walk', comp='piano', comp_rh='jazz', pad='strings', lead='sax', lead_gain=0.9, swing=0.22, seventh=True),
    'disco': dict(bpms=[116, 124], scales=['major', 'dorian'], progs=[[0, 4, 5, 3], [0, 3, 4, 0], [5, 3, 0, 4]], drums='disco', bass='disco', comp='pluck', comp_rh='chuck', pad='strings', lead='brass', lead_gain=0.85, swing=0.0, seventh=True),
    'funk': dict(bpms=[98, 110], scales=['dorian', 'mixolydian'], progs=[[0, 0, 3, 3], [0, 3, 0, 4], [0, 1, 0, 3]], drums='funk', bass='funk', comp='clav', comp_rh='funk', pad='strings', lead='brass', lead_gain=0.8, swing=0.1, seventh=True),
    'punk': dict(bpms=[158, 176], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [0, 3, 4, 0]], drums='punk', bass='rock8', comp='power', comp_rh='strum16', pad='strings', lead='gtr', lead_gain=0.9, swing=0.0, drive=0.5, sections=dict(no_bridge=True)),
    'metal': dict(bpms=[132, 148], scales=['minor', 'phrygian', 'harmonic'], progs=[[0, 5, 2, 6], [0, 0, 5, 6], [0, 3, 5, 4]], drums='metal', bass='drive16', comp='power', comp_rh='gallop', pad='none', lead='shred', lead_gain=0.9, swing=0.0, drive=0.75, sections=dict(no_bridge=True)),
    'hiphop': dict(bpms=[86, 96], scales=['minor', 'dorian'], progs=[[0, 0, 5, 3], [0, 3, 5, 4], [0, 5, 2, 6]], drums='boombap', bass='sub808', comp='epiano', comp_rh='boom', pad='vinyl', lead='flute', lead_gain=0.55, swing=0.14, seventh=True),
    'rnb': dict(bpms=[84, 98], scales=['minor', 'dorian'], progs=[[0, 3, 5, 4], [0, 5, 2, 6], [1, 4, 0, 0]], drums='rnb', bass='rnb', comp='epiano', comp_rh='smooth', pad='vox', lead='vox', lead_gain=0.75, swing=0.06, seventh=True),
    'edm': dict(bpms=[124, 132], scales=['minor', 'major'], progs=[[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4]], drums='edm', bass='sub', comp='stabs', comp_rh='offbeat', pad='saw', lead='saw_lead', lead_gain=0.9, swing=0.0),
    'synthpop': dict(bpms=[112, 124], scales=['minor', 'major'], progs=[[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4]], drums='synthpop', bass='synth8', comp='arp', comp_rh='arp8', pad='saw', lead='synth', lead_gain=0.85, swing=0.0),
    'grunge': dict(bpms=[102, 118], scales=['minor', 'dorian'], progs=[[0, 5, 3, 4], [0, 3, 5, 4], [0, 0, 5, 3]], drums='grunge', bass='rock8', comp='power', comp_rh='strum8', pad='strings', lead='gtr', lead_gain=0.85, swing=0.0, drive=0.6),
    'reggae': dict(bpms=[70, 86], scales=['minor', 'major'], progs=[[0, 3, 0, 4], [0, 5, 3, 4], [0, 0, 3, 3]], drums='reggae', bass='reggae', comp='skank', comp_rh='offbeat', pad='organ', lead='melodica', lead_gain=0.75, swing=0.12),
    'latin': dict(bpms=[98, 116], scales=['minor', 'major'], progs=[[0, 3, 4, 0], [0, 5, 3, 4], [0, 4, 5, 3]], drums='latin', bass='latin', comp='montuno', comp_rh='funk', pad='strings', lead='brass', lead_gain=0.85, swing=0.04),
    'blues': dict(bpms=[82, 100], scales=['bluesfix'], progs=[[0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4]], drums='blues', bass='walk', comp='piano', comp_rh='jazz', pad='organ', lead='harmonica', lead_gain=0.85, swing=0.2, seventh=True, blues=True),
    'gospel': dict(bpms=[86, 102], scales=['major', 'mixolydian'], progs=[[0, 3, 0, 4], [0, 1, 3, 4], [0, 5, 1, 4]], drums='gospel', bass='walk', comp='organ', comp_rh='gospel', pad='choir', lead='vox', lead_gain=0.8, swing=0.12, seventh=True),
    'classical': dict(bpms=[80, 96], scales=['minor', 'major'], progs=[[0, 5, 3, 4], [0, 3, 4, 0], [0, 4, 5, 3]], drums='none', bass='none', comp='arp_classic', comp_rh='arp16', pad='strings', lead='oboe', lead_gain=0.8, swing=0.0, sections=dict(no_bridge=True)),
    'swing': dict(bpms=[144, 168], scales=['major', 'mixolydian'], progs=[[1, 4, 0, 0], [0, 5, 1, 4], [0, 0, 3, 4]], drums='swing', bass='walk', comp='piano', comp_rh='jazz', pad='strings', lead='trumpet', lead_gain=0.9, swing=0.24, seventh=True),
    'rockabilly': dict(bpms=[140, 160], scales=['major', 'mixolydian'], progs=[[0, 0, 3, 4], [0, 3, 0, 4], [0, 4, 0, 3]], drums='rockabilly', bass='slap', comp='strum', comp_rh='strum8', pad='strings', lead='twang', lead_gain=0.95, swing=0.16, echo=0.25),
    'altrock': dict(bpms=[118, 134], scales=['minor', 'major'], progs=[[0, 5, 2, 6], [0, 3, 5, 4], [0, 4, 5, 3]], drums='rock', bass='rock8', comp='power', comp_rh='strum8', pad='strings', lead='gtr', lead_gain=0.9, swing=0.0, drive=0.4),
    'indie': dict(bpms=[104, 120], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [0, 5, 3, 4], [5, 3, 0, 4]], drums='indie', bass='pop8', comp='pluck', comp_rh='strum8', pad='strings', lead='twang', lead_gain=0.85, swing=0.02),
    'emo': dict(bpms=[136, 154], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [5, 3, 0, 4], [0, 3, 4, 0]], drums='rock', bass='drive8', comp='arp', comp_rh='arp8', pad='strings', lead='gtr', lead_gain=0.9, swing=0.0, drive=0.3),
    'bluegrass': dict(bpms=[122, 140], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [0, 3, 0, 4], [5, 3, 0, 4]], drums='bluegrass', bass='two', comp='strum', comp_rh='strum8', pad='strings', lead='banjo', lead_gain=0.85, swing=0.0),
    'americana': dict(bpms=[90, 106], scales=['major', 'mixolydian'], progs=[[0, 3, 0, 4], [0, 3, 5, 4], [0, 5, 3, 4]], drums='americana', bass='two', comp='strum', comp_rh='strum8', pad='organ', lead='twang', lead_gain=0.85, swing=0.04, echo=0.16),
    'smoothjazz': dict(bpms=[92, 106], scales=['major', 'mixolydian'], progs=[[1, 4, 0, 0], [1, 4, 0, 5], [0, 5, 1, 4]], drums='smoothjazz', bass='rnb', comp='epiano', comp_rh='smooth', pad='strings', lead='sax', lead_gain=0.85, swing=0.05, seventh=True),
    'house': dict(bpms=[120, 126], scales=['minor', 'dorian'], progs=[[0, 3, 5, 4], [0, 5, 2, 6], [0, 3, 0, 4]], drums='house', bass='house', comp='stabs', comp_rh='offbeat', pad='saw', lead='saw_lead', lead_gain=0.8, swing=0.0, seventh=True),
    'kpop': dict(bpms=[112, 126], scales=['minor', 'major'], progs=[[0, 5, 2, 6], [0, 3, 5, 4], [5, 3, 0, 4]], drums='kpop', bass='synth8', comp='arp', comp_rh='arp8', pad='saw', lead='synth', lead_gain=0.9, swing=0.0),
    'jpop': dict(bpms=[126, 146], scales=['major', 'mixolydian'], progs=[[0, 4, 5, 3], [5, 3, 0, 4], [0, 3, 4, 5]], drums='kpop', bass='pop8', comp='strum', comp_rh='strum8', pad='saw', lead='synth', lead_gain=0.9, swing=0.0),
    'reggaeton': dict(bpms=[88, 98], scales=['minor', 'harmonic'], progs=[[0, 5, 2, 6], [0, 3, 5, 4], [0, 0, 5, 3]], drums='reggaeton', bass='sub', comp='stabs', comp_rh='offbeat', pad='saw', lead='synth', lead_gain=0.85, swing=0.0, seventh=False),
    'citypop': dict(bpms=[104, 116], scales=['major', 'dorian'], progs=[[0, 4, 5, 3], [5, 3, 0, 4], [0, 3, 4, 0]], drums='synthpop', bass='disco', comp='epiano', comp_rh='sync', pad='saw', lead='synth', lead_gain=0.9, swing=0.04, seventh=True),
    'trap': dict(bpms=[132, 146], scales=['minor', 'harmonic'], progs=[[0, 0, 5, 5], [0, 3, 5, 4], [0, 5, 2, 6]], drums='trap', bass='sub808', comp='bell', comp_rh='trap', pad='saw', lead='bell', lead_gain=0.8, swing=0.0),
}

TITLE_WORDS = {
    'pop': [['Neon', 'Golden', 'Summer', 'Electric', 'Midnight', 'Candy', 'Starlight', 'Sunset'], ['Heartbeat', 'Kiss', 'Dreams', 'Dance', 'Avenue', 'Romance', 'Firework', 'Melody']],
    'rock': [['Thunder', 'Highway', 'Broken', 'Wild', 'Crimson', 'Rebel', 'Iron', 'Smoke'], ['Engine', 'Riders', 'Anthem', 'Hearts', 'Skyline', 'Wolves', 'Guitars', 'Horizon']],
    'soul': [['Velvet', 'Warm', 'Sweet', 'Golden', 'Southern', 'Midnight', 'River', 'Honey'], ['Soul', 'Whispers', 'Arms', 'Sunday', 'Letter', 'Groove', 'Promise', 'Feeling']],
    'country': [['Dusty', 'Backroad', 'Whiskey', 'Lonestar', 'Porch', 'Truck', 'Meadow', 'Wildflower'], ['Rodeo', 'Moon', 'Song', 'Rivers', 'Home', 'Boots', 'Fence', 'Sunrise']],
    'folk': [['Paper', 'Amber', 'Quiet', 'Woodland', 'Cedar', 'Wandering', 'Morning', 'Silver'], ['Lanterns', 'Birds', 'Story', 'Harbor', 'Meadow', 'Bones', 'Kites', 'Tides']],
    'jazz': [['Blue', 'Smoky', 'Velvet', 'After', 'Starlight', 'Cafe', 'Lush', 'Satin'], ['Note', 'Moon', 'Alley', 'Hours', 'Swing', 'Affair', 'Rhapsody', 'Nocturne']],
    'disco': [['Mirror', 'Shining', 'Boogie', 'Starlight', 'Dancing', 'Neon', 'Glitter', 'Saturday'], ['Ball', 'Nights', 'Paradise', 'Fever', 'Groove', 'Fantasy', 'Hearts', 'Floor']],
    'funk': [['Super', 'Rubber', 'Funky', 'Downhome', 'Electric', 'Jelly', 'Slick', 'Cosmic'], ['Socks', 'Band', 'Doctor', 'Groove', 'Slide', 'Machine', 'Strut', 'Pocket']],
    'punk': [['Noise', 'Riot', 'Broken', 'Cheap', 'Fast', 'Bored', 'Molotov', 'Static'], ['Complaint', 'Youth', 'Weekend', 'Anthem', 'Teeth', 'Radio', 'Suburb', 'Kids']],
    'metal': [['Iron', 'Black', 'Burning', 'Crimson', 'Steel', 'Frozen', 'Abyssal', 'Warhammer'], ['Throne', 'Legion', 'Sky', 'Titan', 'Storm', 'Eclipse', 'Chaos', 'Requiem']],
    'hiphop': [['Concrete', 'Midnight', 'Golden', 'Corner', 'Fresh', 'Uptown', 'Street', 'Hustle'], ['Chronicles', 'Cypher', 'Flow', 'Blocks', 'Renaissance', 'Sneakers', 'Rhymes', 'Payday']],
    'rnb': [['Silk', 'Slow', 'Honey', 'After', 'Velvet', 'Midnight', 'Tender', 'Liquid'], ['Sheets', 'Motion', 'Kisses', 'Bedroom', 'Vibes', 'Phonecall', 'Love', 'Whisper']],
    'edm': [['Infinite', 'Neon', 'Electric', 'Skyline', 'Supernova', 'Laser', 'Cosmic', 'Voltage'], ['Drop', 'Universe', 'Pulse', 'Festival', 'Rave', 'Horizon', 'Gravity', 'Wave']],
    'synthpop': [['Retro', 'Neon', 'Digital', 'Chrome', 'Midnight', 'Crystal', 'Turbo', 'Video'], ['Romance', 'Arcade', 'Dreams', 'Future', 'Lights', 'Heart', 'Love', 'Dancer']],
    'grunge': [['Rusty', 'Faded', 'Black', 'Hollow', 'Muddy', 'Bleeding', 'Fuzzy', 'Stale'], ['Jeans', 'Sunday', 'Mirror', 'Ghost', 'Noise', 'Candles', 'Yard', 'Rain']],
    'reggae': [['Island', 'Sunny', 'Kingston', 'Easy', 'Roots', 'Rasta', 'Ocean', 'Irie'], ['Riddim', 'Dub', 'Vibes', 'Rockers', 'Skank', 'Sound', 'Reggae', 'Skies']],
    'latin': [['Bailando', 'Fuego', 'Corazon', 'Tropical', 'Sabor', 'Noche', 'Ritmo', 'Sol'], ['Caliente', 'Verano', 'Fiesta', 'Amor', 'Playera', 'Cielo', 'Palmera', 'Tierra']],
    'blues': [['Mississippi', 'Blue', 'Whiskey', 'Crossroad', 'Lowdown', 'Delta', 'Smoky', 'Broken'], ['Moan', 'Train', 'Woman', 'Shuffle', 'Moon', 'Guitar', 'Blues', 'Highway']],
    'gospel': [['Hallelujah', 'Amazing', 'Sunday', 'Golden', 'Rising', 'Heaven', 'Blessed', 'Morning'], ['Grace', 'Choir', 'Praise', 'River', 'Glory', 'Savior', 'Joy', 'Mountain']],
    'classical': [['Moonlight', 'Autumn', 'Swan', 'Winter', 'Forest', 'Spring', 'Nocturne', 'Cathedral'], ['Sonata', 'Waltz', 'Etude', 'Prelude', 'Serenade', 'Rhapsody', 'Aria', 'Suite']],
    'swing': [['Jump', 'Jive', 'Cotton', 'Savoy', 'Swing', 'In the', 'Big', 'Satin'], ['Night', 'Club', 'Special', 'Mood', 'Stomp', 'Ball', 'Train', 'Serenade']],
    'rockabilly': [['Crazy', 'Pink', 'Dixie', 'Wildcat', 'Blue', 'Route', 'Rockin', 'Hound'], ['Cadillac', 'Legs', 'Moon', 'Rebel', 'Boogie', '66', 'Rocket', 'Shoes']],
    'altrock': [['Disconnected', 'Silver', 'Broken', 'Static', 'Midnight', 'Empty', 'Paper', 'Fading'], ['Satellites', 'Youth', 'Machines', 'Antenna', 'Nerves', 'Echoes', 'Halo', 'Glass']],
    'indie': [['Peach', 'Little', 'Velvet', 'Sunroom', 'Tangerine', 'Paper', 'Honey', 'Lazy'], ['Sweater', 'Cinema', 'Picnic', 'Daydream', 'Letters', 'Sunday', 'Heart', 'Garden']],
    'emo': [['Midwest', 'Broken', 'Polaroid', 'Faded', 'Basement', 'December', 'Paper', 'Cursive'], ['Letters', 'Parking Lot', 'Long Drive', 'Polaroids', 'Skies', 'Prom', 'Nostalgia', 'Winter']],
    'bluegrass': [['Creekside', 'Banjo', 'Mountain', 'Moonshine', 'Carolina', 'Highland', 'Dusty', 'Hickory'], ['Morning', 'Reel', 'Dew', 'Breakdown', 'Holler', 'Picker', 'Trail', 'Song']],
    'americana': [['Heartland', 'Dusty', 'Copper', 'Old', 'Wide', 'Riverbend', 'Backporch', 'Amber'], ['Miles', 'Maps', 'Highway', 'Stories', 'Fiddle', 'Towns', 'Horizon', 'Flannel']],
    'smoothjazz': [['Evening', 'Silk', 'Ocean', 'Velvet', 'Sunday', 'Golden', 'Breezy', 'Candlelight'], ['Boulevard', 'Whisper', 'Cruise', 'Skyline', 'Lounge', 'Horizon', 'Rain', 'Escape']],
    'house': [['Deep', 'Liquid', 'Warehouse', 'Midnight', 'Jackin', 'Glitter', 'Basement', 'Soulful'], ['Groove', 'House', 'Sessions', 'Feeling', 'Rhythm', 'Floor', 'Vibes', 'Anthem']],
    'kpop': [['Neon', 'Cherry', 'Turbo', 'Starlight', 'Electric', 'Fancy', 'Lucky', 'Butterfly'], ['Bomb', 'Heart', 'Girl', 'Signal', 'Love', 'City', 'Dream', 'Dance']],
    'jpop': [['Sakura', 'Summer', 'Neon', 'Kirakira', 'Starlight', 'Sunny', 'Happy', 'Tokyo'], ['Love', 'Breeze', 'Days', 'Melody', 'Heart', 'Parade', 'Sunday', 'Story']],
    'reggaeton': [['Perreo', 'Caliente', 'Bailando', 'Fuego', 'Tropical', 'Noche', 'Sol', 'Mami'], ['Flow', 'Party', 'Corazon', 'Rumba', 'Gata', 'Verano', 'Calle', 'Ritmo']],
    'citypop': [['Plastic', 'Summer', 'Neon', 'Harbor', 'Midnight', 'Ocean', 'Sunday', 'Telephone'], ['Love', 'Breeze', 'Drive', 'Boulevard', 'Romance', 'Sunset', 'Cruise', 'Waves']],
    'trap': [['Dark', 'Phantom', 'Neon', 'Midnight', 'Toxic', 'Frozen', 'Viper', 'Ghost'], ['Nights', 'Flex', 'Venom', 'Bounce', 'Shadows', 'Drip', 'Mode', 'Zone']],
}

# ---------------------------------------------------------------------------------------------
# Synth primitives
# ---------------------------------------------------------------------------------------------
def fit_oct(m, lo, hi):
    while m < lo: m += 12
    while m > hi: m -= 12
    return m

def midi_freq(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))

def harm_specs(kind, bright=1.0, K=14):
    if kind == 'saw': return [(k, (bright ** (k - 1)) / (k ** 1.15)) for k in range(1, K + 1)]
    if kind == 'square': return [(k, (bright ** ((k - 1) // 2)) / k) for k in range(1, K * 2, 2)]
    if kind == 'tri': return [(k, (1 if ((k - 1) // 2) % 2 == 0 else -1) / (k ** 2)) for k in range(1, K * 2, 2)]
    if kind == 'organ': return [(1, 1.0), (2, 0.55), (3, 0.35), (4, 0.3), (6, 0.16), (8, 0.12)]
    if kind == 'brass': return [(k, (0.95 ** (k - 1)) / (k ** 0.95)) for k in range(1, 11)]
    if kind == 'soft': return [(1, 1.0), (2, 0.32), (3, 0.12), (4, 0.05)]
    return [(1, 1.0), (2, 0.3), (3, 0.12)]

def adsr(n, a=0.008, d=0.12, s=0.75, r=0.12, sr=SR):
    e = np.ones(n, dtype=np.float32) * s
    an = min(n, max(1, int(a * sr)))
    dn = min(n - an, max(1, int(d * sr)))
    rn = min(n, max(1, int(r * sr)))
    if an > 0: e[:an] = np.linspace(0.0, 1.0, an, endpoint=False, dtype=np.float32)
    if dn > 0: e[an:an + dn] = np.linspace(1.0, s, dn, endpoint=False, dtype=np.float32)
    if rn > 0:
        st = n - rn
        e[st:] = e[st] * np.linspace(1.0, 0.0, rn, dtype=np.float32)
    return e

def osc_add(freq, dur, specs, vib=0.0, vib_rate=5.2, phase=0.0, detune=0.0):
    n = max(16, int(dur * SR))
    t = np.arange(n, dtype=np.float32) / SR
    f = freq * (2.0 ** (detune / 1200.0))
    ph = TWO_PI * f * t + phase
    if vib: ph = ph + vib * np.sin(TWO_PI * vib_rate * t)
    out = np.zeros(n, dtype=np.float32)
    for k, amp in specs:
        if f * k > SR * 0.45: break
        out += (amp * np.sin(k * ph)).astype(np.float32)
    return out

def inst_note(inst, midi, dur, vel=1.0):
    f = midi_freq(midi)
    n = max(16, int(dur * SR))
    if inst == 'piano':
        specs = [(k, (0.95 ** (k - 1)) / (k ** 1.25)) for k in range(1, 11)]
        w = osc_add(f, dur, specs)
        t = np.arange(w.size, dtype=np.float32) / SR
        dec = np.exp(-t * (2.6 + (midi - 48) * 0.04)) * 0.75 + 0.25 * np.exp(-t * 0.8)
        w *= dec * adsr(w.size, 0.003, 0.05, 0.95, 0.10)
        # hammer transient
        w[:min(w.size, 220)] += 0.12 * np.random.default_rng(midi).standard_normal(min(w.size, 220)).astype(np.float32).cumsum() * 0.02
    elif inst == 'epiano':
        w = osc_add(f, dur, [(1, 1.36), (2, 0.42), (3, 0.16), (4, 0.08), (7, 0.18), (11, 0.06)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= (0.55 + 0.45 * np.exp(-t * 4.5)) * adsr(w.size, 0.006, 0.25, 0.7, 0.15)
    elif inst == 'organ':
        w = osc_add(f, dur, harm_specs('organ'), vib=0.014, vib_rate=6.0)
        w *= adsr(w.size, 0.02, 0.05, 0.92, 0.09)
    elif inst == 'pluck':
        specs = [(k, (0.93 ** (k - 1)) / (k ** 1.55)) for k in range(1, 13)]
        w = osc_add(f, dur, specs)
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 3.2) * adsr(w.size, 0.003, 0.03, 0.9, 0.06)
    elif inst == 'twang':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.5), (3, 0.32), (4, 0.2), (5, 0.13), (6, 0.09), (8, 0.05)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 3.6) * adsr(w.size, 0.002, 0.04, 0.85, 0.08)
    elif inst == 'gtr':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.6), (3, 0.42), (4, 0.3), (5, 0.2), (6, 0.14), (7, 0.1), (9, 0.06)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 2.2) * adsr(w.size, 0.004, 0.05, 0.8, 0.07)
        w = np.tanh(w * (1.5 + vel))
    elif inst == 'power':
        w = (osc_add(f, dur, [(k, 1.0 / (k ** 0.9)) for k in range(1, 13)]) + 0.8 * osc_add(f * 1.4983, dur, [(k, 1.0 / (k ** 1.0)) for k in range(1, 11)]) + 0.5 * osc_add(f * 2, dur, [(k, 1.0 / (k ** 1.1)) for k in range(1, 9)]))
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 1.1) * adsr(w.size, 0.004, 0.06, 0.85, 0.06)
        w = np.tanh(w * 1.8)
    elif inst == 'shred':
        w = osc_add(f, dur, [(k, 1.0 / (k ** 0.75)) for k in range(1, 16)], vib=0.02, vib_rate=6.2)
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= adsr(w.size, 0.004, 0.06, 0.8, 0.05)
        w = np.tanh(w * 1.6)
    elif inst == 'bass_synth':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.5), (3, 0.3), (4, 0.16), (5, 0.1), (6, 0.06)])
        w = w * 0.72 + osc_add(f, dur, [(1, 0.7)]) * 0.5
        w *= adsr(w.size, 0.006, 0.08, 0.8, 0.06)
    elif inst == 'bass_drive':
        w = osc_add(f, dur, [(k, 1.0 / (k ** 1.05)) for k in range(1, 10)])
        w *= adsr(w.size, 0.004, 0.05, 0.85, 0.05)
        w = np.tanh(w * 1.3)
    elif inst == 'bass_funk':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.55), (3, 0.35), (4, 0.2), (5, 0.12)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= (0.55 + 0.45 * np.exp(-t * 7.0)) * adsr(w.size, 0.003, 0.06, 0.8, 0.04)
    elif inst == 'bass_upright':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.42), (3, 0.16), (4, 0.07)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 2.0) * adsr(w.size, 0.004, 0.05, 0.85, 0.05)
    elif inst == 'bass_808':
        n2 = max(16, int(dur * SR)); t = np.arange(n2, dtype=np.float32) / SR
        glide = 1.0 + 1.4 * np.exp(-t * 26.0)
        ph = TWO_PI * np.cumsum(f * glide) / SR
        w = (np.sin(ph) * 1.0 + 0.25 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph)).astype(np.float32)
        w *= (np.exp(-t * (2.4 / max(0.25, dur) + 1.0)) * 0.85 + 0.15) * adsr(n2, 0.004, 0.08, 0.9, 0.1)
        w = np.tanh(w * 1.7)
    elif inst == 'strings':
        specs = [(k, (0.9 ** (k - 1)) / (k ** 1.35)) for k in range(1, 11)]
        w = osc_add(f, dur, specs, vib=0.012, vib_rate=5.0) * 0.6 + osc_add(f, dur, specs, vib=0.012, vib_rate=5.0, detune=9.0) * 0.55 + osc_add(f, dur, specs, detune=-8.0) * 0.5
        w *= adsr(w.size, 0.10, 0.15, 0.86, 0.16)
    elif inst == 'pad':
        specs = [(k, (0.88 ** (k - 1)) / (k ** 1.45)) for k in range(1, 11)]
        w = osc_add(f, dur, specs, detune=7.0) * 0.55 + osc_add(f, dur, specs, detune=-7.0) * 0.55 + osc_add(f, dur, [(1, 0.5), (2, 0.2)], vib=0.01) * 0.4
        w *= adsr(w.size, 0.25, 0.2, 0.9, 0.3)
    elif inst == 'saw':
        specs = [(k, (0.92 ** (k - 1)) / (k ** 1.2)) for k in range(1, 13)]
        w = osc_add(f, dur, specs, detune=6.0) * 0.55 + osc_add(f, dur, specs, detune=-6.0) * 0.55
        w *= adsr(w.size, 0.03, 0.12, 0.85, 0.14)
    elif inst == 'synth':
        w = osc_add(f, dur, harm_specs('saw', 0.95, 12), vib=0.014, vib_rate=5.6) * 0.6 + osc_add(f, dur, harm_specs('square', 0.8, 8), vib=0.014, vib_rate=5.6, detune=7.0) * 0.42
        w *= adsr(w.size, 0.012, 0.12, 0.8, 0.1)
    elif inst == 'saw_lead':
        specs = [(k, (0.94 ** (k - 1)) / (k ** 1.05)) for k in range(1, 14)]
        w = osc_add(f, dur, specs, detune=8.0) * 0.55 + osc_add(f, dur, specs, detune=-8.0) * 0.55 + osc_add(f * 0.5, dur, [(1, 0.5), (2, 0.2)]) * 0.35
        w *= adsr(w.size, 0.01, 0.14, 0.82, 0.1)
    elif inst == 'brass':
        w = osc_add(f, dur, harm_specs('brass'), vib=0.012, vib_rate=5.3)
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= adsr(w.size, 0.028, 0.09, 0.82, 0.08)
    elif inst == 'trumpet':
        w = osc_add(f, dur, [(k, (0.96 ** (k - 1)) / (k ** 0.9)) for k in range(1, 11)], vib=0.02, vib_rate=5.8)
        w *= adsr(w.size, 0.02, 0.07, 0.82, 0.06)
    elif inst == 'sax':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.62), (3, 0.4), (4, 0.22), (5, 0.14), (6, 0.08), (8, 0.05)], vib=0.024, vib_rate=5.0)
        w = w * 0.7 + osc_add(f * 2, dur, [(1, 0.12)], vib=0.02) * 0.3 if False else w
        w *= adsr(w.size, 0.03, 0.08, 0.82, 0.08)
    elif inst == 'flute':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.26), (3, 0.07)], vib=0.022, vib_rate=5.2)
        rng = np.random.default_rng(7)
        br = rng.standard_normal(w.size).astype(np.float32) * 0.025 * np.exp(-np.arange(w.size, dtype=np.float32) / (SR * 0.05))
        w = w + br
        w *= adsr(w.size, 0.035, 0.08, 0.85, 0.09)
    elif inst == 'oboe':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.5), (3, 0.36), (4, 0.2), (5, 0.1)], vib=0.02, vib_rate=5.4)
        w *= adsr(w.size, 0.04, 0.09, 0.86, 0.1)
    elif inst == 'harmonica':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.55), (3, 0.5), (4, 0.28), (5, 0.22), (6, 0.12)], vib=0.02, vib_rate=5.6)
        w *= adsr(w.size, 0.025, 0.08, 0.82, 0.07)
    elif inst == 'melodica':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.4), (3, 0.28), (4, 0.12), (5, 0.06)], vib=0.016, vib_rate=5.4)
        w *= adsr(w.size, 0.02, 0.07, 0.82, 0.08)
    elif inst == 'vox':
        # formant-ish vocal pad: harmonics shaped around formants
        kk = 1
        specs = []
        for k in range(1, 30):
            fr = f * k
            if fr > SR * 0.42: break
            a = 0.0
            for (fc, bw, g) in ((650.0, 180.0, 1.0), (1150.0, 220.0, 0.65), (2600.0, 380.0, 0.28)):
                a += g * math.exp(-((fr - fc) / bw) ** 2)
            specs.append((k, a / (k ** 0.5) + 0.05 / k))
        if not specs: specs = [(1, 1.0)]
        w = osc_add(f, dur, specs, vib=0.02, vib_rate=5.4) * 0.8 + osc_add(f, dur, [(1, 0.5), (2, 0.2)], vib=0.02, vib_rate=5.2, detune=8.0) * 0.25
        w = np.tanh(w * 1.2)
        w *= adsr(w.size, 0.09, 0.14, 0.84, 0.14)
    elif inst == 'choir':
        specs = [(k, (0.9 ** (k - 1)) / (k ** 1.5)) for k in range(1, 10)]
        w = osc_add(f, dur, specs, vib=0.02, vib_rate=4.8, detune=6.0) * 0.5 + osc_add(f, dur, specs, vib=0.02, vib_rate=5.1, detune=-7.0) * 0.5 + osc_add(f, dur, [(1, 0.45), (2, 0.2)], vib=0.018) * 0.3
        w *= adsr(w.size, 0.16, 0.18, 0.88, 0.2)
    elif inst == 'arp_synth':
        w = osc_add(f, dur, harm_specs('square', 0.82, 8), detune=4.0) * 0.5 + osc_add(f, dur, harm_specs('saw', 0.7, 8), detune=-4.0) * 0.4
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= (0.35 + 0.65 * np.exp(-t * 9.0)) * adsr(w.size, 0.004, 0.06, 0.75, 0.06)
    elif inst == 'clav':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.6), (3, 0.48), (4, 0.36), (5, 0.28), (6, 0.2), (7, 0.14), (8, 0.1)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 8.5) * adsr(w.size, 0.002, 0.03, 0.85, 0.04)
    elif inst == 'bell':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.42), (3, 0.18), (4.2, 0.22), (5.4, 0.12), (7.7, 0.06)], vib=0.008, vib_rate=4.6)
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 2.7) * adsr(w.size, 0.003, 0.05, 0.85, 0.1)
    elif inst == 'banjo':
        w = osc_add(f, dur, [(1, 1.0), (2, 0.55), (3, 0.42), (4, 0.3), (5, 0.24), (6, 0.16), (7, 0.12), (9, 0.07)])
        t = np.arange(w.size, dtype=np.float32) / SR
        w *= np.exp(-t * 7.0) * adsr(w.size, 0.002, 0.03, 0.85, 0.04)
    else:
        w = osc_add(f, dur, [(1, 1.0), (2, 0.3), (3, 0.1)]) * adsr(w.size, 0.01, 0.08, 0.8, 0.08)
    if not np.all(np.isfinite(w)):
        w = np.nan_to_num(w, copy=False)
    return (w * (0.55 + 0.45 * vel)).astype(np.float32)

# ---- Drums (cached per process) ----
_DRUM_CACHE = {}
def _fft_filter(x, hp=0.0, lp=0.0):
    n = x.size
    sp = np.fft.rfft(x)
    fr = np.fft.rfftfreq(n, 1.0 / SR)
    if hp > 0: sp[fr < hp] *= 0.02
    if lp > 0: sp[fr > lp] *= 0.05
    return np.fft.irfft(sp, n).astype(np.float32)

def drum(kind, vel=1.0, rng=None):
    key = (kind, round(vel, 2))
    hit = _DRUM_CACHE.get(key)
    if hit is not None:
        return hit
    r = rng or np.random.default_rng(abs(hash(kind)) % 99991 + 11)
    if kind == 'kick':
        n = int(0.36 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 44 + 110 * np.exp(-t * 32.0)
        ph = TWO_PI * np.cumsum(f) / SR
        w = np.sin(ph) + 0.35 * np.sin(2 * ph)
        w *= np.exp(-t * 11.0)
        click = r.standard_normal(220).astype(np.float32) * np.linspace(1, 0, 220, dtype=np.float32) ** 2 * 0.35
        w[:220] += click
        w = np.tanh(w * 1.5)
    elif kind == 'kick_edm':
        n = int(0.45 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 48 + 140 * np.exp(-t * 28.0)
        ph = TWO_PI * np.cumsum(f) / SR
        w = np.sin(ph) * np.exp(-t * 7.5)
        w = np.tanh(w * 2.2)
    elif kind == 'kick_808':
        n = int(0.75 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 40 + 90 * np.exp(-t * 38.0)
        ph = TWO_PI * np.cumsum(f) / SR
        w = (np.sin(ph) + 0.3 * np.sin(2 * ph)) * (np.exp(-t * 4.5) * 0.9 + 0.1)
        w = np.tanh(w * 2.4)
    elif kind == 'snare':
        n = int(0.24 * SR); t = np.arange(n, dtype=np.float32) / SR
        tone = np.sin(TWO_PI * (185 + 60 * np.exp(-t * 40)) * t) * np.exp(-t * 26) * 0.55
        nz = _fft_filter(r.standard_normal(n).astype(np.float32), hp=1400, lp=9000) * np.exp(-t * 20)
        w = tone + nz * 0.9
        w = np.tanh(w * 1.3)
    elif kind == 'clap':
        n = int(0.28 * SR); t = np.arange(n, dtype=np.float32) / SR
        nz = _fft_filter(r.standard_normal(n).astype(np.float32), hp=900, lp=5500)
        env = np.zeros(n, dtype=np.float32)
        for st in (0.0, 0.012, 0.026, 0.045):
            i0 = int(st * SR); seg = np.exp(-np.arange(n - i0, dtype=np.float32) / SR * 55.0) * (1.0 if st == 0.045 else 0.55)
            env[i0:] = np.maximum(env[i0:], seg)
        w = nz * env * 1.3
        w = np.tanh(w * 1.2)
    elif kind == 'hat':
        n = int(0.055 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = _fft_filter(r.standard_normal(n).astype(np.float32), hp=7000) * np.exp(-t * 95.0)
    elif kind == 'openhat':
        n = int(0.26 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = _fft_filter(r.standard_normal(n).astype(np.float32), hp=6500) * np.exp(-t * 17.0)
    elif kind == 'ride':
        n = int(0.55 * SR); t = np.arange(n, dtype=np.float32) / SR
        nz = _fft_filter(r.standard_normal(n).astype(np.float32), hp=5200) * np.exp(-t * 7.0) * 0.55
        met = (np.sin(TWO_PI * 3120 * t) + 0.6 * np.sin(TWO_PI * 4410 * t) + 0.4 * np.sin(TWO_PI * 5830 * t)) * np.exp(-t * 9.0) * 0.22
        w = nz + met
    elif kind == 'crash':
        n = int(1.6 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = _fft_filter(r.standard_normal(n).astype(np.float32), hp=4800) * np.exp(-t * 3.0) * 0.7
    elif kind == 'shaker':
        n = int(0.075 * SR); t = np.arange(n, dtype=np.float32) / SR
        nz = _fft_filter(r.standard_normal(n).astype(np.float32), hp=4500, lp=11000)
        env = np.minimum(1.0, t / 0.02) * np.exp(-t * 42.0)
        w = nz * env * 0.8
    elif kind == 'tambourine':
        n = int(0.12 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = _fft_filter(r.standard_normal(n).astype(np.float32), hp=6000) * np.exp(-t * 28.0) * 0.8
    elif kind == 'tom':
        n = int(0.34 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 78 + 80 * np.exp(-t * 22.0)
        w = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t * 10.0)
    elif kind == 'tom_hi':
        n = int(0.26 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 118 + 90 * np.exp(-t * 24.0)
        w = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t * 12.0)
    elif kind == 'conga':
        n = int(0.24 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 190 + 70 * np.exp(-t * 30.0)
        w = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t * 16.0) + _fft_filter(r.standard_normal(n).astype(np.float32), hp=1500) * np.exp(-t * 60.0) * 0.15
    elif kind == 'conga_lo':
        n = int(0.3 * SR); t = np.arange(n, dtype=np.float32) / SR
        f = 130 + 55 * np.exp(-t * 26.0)
        w = np.sin(TWO_PI * np.cumsum(f) / SR) * np.exp(-t * 13.0)
    elif kind == 'rim':
        n = int(0.08 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = (np.sin(TWO_PI * 1750 * t) + 0.5 * np.sin(TWO_PI * 2600 * t)) * np.exp(-t * 80.0)
    elif kind == 'cowbell':
        n = int(0.2 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = (np.sign(np.sin(TWO_PI * 560 * t)) + np.sign(np.sin(TWO_PI * 845 * t))) * np.exp(-t * 22.0) * 0.35
        w = _fft_filter(w.astype(np.float32), hp=300, lp=6500)
    elif kind == 'brush':
        n = int(0.16 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = _fft_filter(r.standard_normal(n).astype(np.float32), hp=1700, lp=7500) * np.minimum(1.0, t / 0.03) * np.exp(-t * 16.0) * 0.6
    elif kind == 'snare_808':
        n = int(0.2 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = (np.sin(TWO_PI * 210 * t) * np.exp(-t * 30.0) * 0.4 + _fft_filter(r.standard_normal(n).astype(np.float32), hp=1800) * np.exp(-t * 32.0) * 0.6)
    elif kind == 'impact':
        n = int(1.4 * SR); t = np.arange(n, dtype=np.float32) / SR
        w = np.sin(TWO_PI * np.cumsum(38 + 60 * np.exp(-t * 12.0)) / SR) * np.exp(-t * 3.2) + _fft_filter(r.standard_normal(n).astype(np.float32), hp=500, lp=4000) * np.exp(-t * 6.0) * 0.25
    else:
        n = int(0.1 * SR); w = r.standard_normal(n).astype(np.float32) * np.exp(-np.arange(n) / SR * 40)
    w = (w * (0.5 + 0.5 * vel)).astype(np.float32)
    _DRUM_CACHE[key] = w
    return w

# ---------------------------------------------------------------------------------------------
# Composition helpers
# ---------------------------------------------------------------------------------------------
class Track:
    def __init__(self, dur=DUR):
        self.n = int(dur * SR)
        self.L = np.zeros(self.n, dtype=np.float32)
        self.R = np.zeros(self.n, dtype=np.float32)
        self._cache = {}
        self.rng = np.random.default_rng(12345)
    def note(self, t, inst, midi, dur, gain=1.0, pan=0.0, vel=1.0, echo=0.0, echo_delay=0.25):
        key = (inst, int(round(midi)), int(round(dur * 1000)))
        w = self._cache.get(key)
        if w is None:
            w = inst_note(inst, midi, max(0.04, round(dur * 1000) / 1000.0), 1.0 if inst not in ('strings', 'pad', 'choir', 'saw', 'vox') else 1.0)
            if len(self._cache) < 420: self._cache[key] = w
        wv = w * (gain * (0.55 + 0.45 * vel)) if False else w * gain
        p = max(-1.0, min(1.0, pan))
        gl = math.sqrt((1.0 - p) * 0.5); gr = math.sqrt((1.0 + p) * 0.5)
        self._place(wv, gl, gr, t)
        if echo > 0:
            for k in range(1, 3):
                self._place(wv * (echo ** k), gr, gl if k % 2 == 1 else gr, t + echo_delay * k)
    def _place(self, w, gl, gr, t):
        i0 = int(t * SR)
        if i0 >= self.n: return
        if i0 < 0:
            w = w[-i0:]; i0 = 0
        m = min(w.size, self.n - i0)
        if m <= 0: return
        seg = w[:m]
        self.L[i0:i0 + m] += seg * gl
        self.R[i0:i0 + m] += seg * gr
    def hit(self, t, kind, gain=1.0, pan=0.0, vel=1.0):
        w = drum(kind, vel, self.rng)
        wv = w * gain
        p = max(-1.0, min(1.0, pan))
        gl = math.sqrt((1.0 - p) * 0.5); gr = math.sqrt((1.0 + p) * 0.5)
        self._place(wv, gl, gr, t)
    def write(self, path):
        L = self.L; R = self.R
        n = self.n
        # master fades
        fi = int(0.25 * SR); fo = int(2.4 * SR)
        L[:fi] *= np.linspace(0, 1, fi, dtype=np.float32); R[:fi] *= np.linspace(0, 1, fi, dtype=np.float32)
        L[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32) ** 1.3; R[-fo:] *= np.linspace(1, 0, fo, dtype=np.float32) ** 1.3
        L -= L.mean(); R -= R.mean()
        peak = float(max(np.abs(L).max(), np.abs(R).max(), 1e-9))
        g = 0.92 / peak if peak > 0.92 else 1.0
        L *= g; R *= g
        if peak * g > 0.9:
            L = np.tanh(L * 1.08) * 0.94; R = np.tanh(R * 1.08) * 0.94
        stereo = np.empty((n, 2), dtype=np.int16)
        stereo[:, 0] = np.clip(L * 32767.0, -32768, 32767).astype(np.int16)
        stereo[:, 1] = np.clip(R * 32767.0, -32768, 32767).astype(np.int16)
        with wave.open(path, 'wb') as wf:
            wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
            wf.writeframes(stereo.tobytes())

def scale_for(style):
    sc = style.get('scales', ['major'])[0]
    if sc == 'bluesfix':
        return [0, 3, 4, 5, 7, 9, 10]  # dominant-ish mixolydian/blues hybrid
    return SCALES.get(sc, SCALES['major'])

def deg_semi(scale, deg):
    return scale[deg % 7] + 12 * (deg // 7)

def chord_tones(scale, deg, seventh=False):
    n = 4 if seventh else 3
    return [deg_semi(scale, deg + 2 * i) for i in range(n)]

# Rhythmic patterns (start_step, length_steps) in 16 steps / bar
COMP_PATTERNS = {
    'whole': [(0, 16)],
    'half': [(0, 8), (8, 8)],
    'strum8': [(0, 2), (2, 2), (4, 2), (6, 2), (8, 2), (10, 2), (12, 2), (14, 2)],
    'strum16': [(i, 1) for i in range(0, 16, 2)] + [(i, 1) for i in range(2, 16, 4)],
    'travis': [(0, 2), (2, 1), (4, 2), (6, 1), (8, 2), (10, 1), (12, 2), (14, 1)],
    'offbeat': [(2, 2), (6, 2), (10, 2), (14, 2)],
    'chuck': [(2, 1), (6, 1), (10, 1), (14, 1)],
    'sync': [(0, 2), (3, 2), (6, 1), (8, 2), (11, 2), (14, 1)],
    'funk': [(0, 1), (2, 1), (3, 2), (6, 2), (8, 1), (10, 1), (11, 2), (14, 2)],
    'jazz': [(2, 2), (6, 2), (10, 2), (13, 2)],
    'gospel': [(0, 2), (2, 1), (4, 2), (8, 2), (10, 1), (12, 2), (14, 2)],
    'smooth': [(0, 4), (6, 2), (10, 4), (14, 2)],
    'boom': [(0, 4), (6, 2), (10, 4), (13, 2)],
    'trap': [(0, 8), (8, 4), (12, 2)],
    'gallop': [(0, 1), (1, 1), (2, 1), (4, 1), (5, 1), (6, 1), (8, 1), (9, 1), (10, 1), (12, 1), (13, 1), (14, 1)],
}

LEAD_RHYTHMS = [
    [(0, 2), (2, 2), (4, 4), (8, 2), (10, 2), (12, 4)],
    [(0, 3), (3, 1), (4, 4), (8, 4), (12, 4)],
    [(0, 4), (4, 2), (6, 2), (8, 4), (12, 4)],
    [(0, 1), (1, 1), (2, 2), (4, 4), (8, 2), (10, 2), (12, 4)],
    [(0, 6), (6, 2), (8, 4), (12, 2), (14, 2)],
    [(2, 2), (4, 2), (6, 2), (8, 4), (12, 4)],
    [(0, 2), (2, 1), (3, 1), (4, 4), (8, 2), (10, 2), (12, 1), (13, 1), (14, 2)],
    [(0, 8), (8, 2), (10, 2), (12, 4)],
]

def compass(t: Track, style, scale, tonic, bar_i, bar_sec, step_sec, prog, deg, seventh, section, rng, transpose=0):
    """Comping / chord layer for one bar."""
    t0 = bar_i * bar_sec
    swing = style.get('swing', 0.0)
    def st_pos(s):
        sw = swing * step_sec * 0.9 if (s % 2 == 1) else 0.0
        if swing >= 0.18 and (s % 4 == 2): sw = swing * step_sec * 0.9
        return t0 + s * step_sec + sw
    tones = chord_tones(scale, deg, seventh)
    comp = style.get('comp', 'piano')
    rh_name = style.get('comp_rh', 'strum8')
    rh = COMP_PATTERNS.get(rh_name, COMP_PATTERNS['strum8'])
    # ----- arpeggio-based comps
    if comp in ('arp', 'arp_classic', 'montuno'):
        inst = {'arp': 'arp_synth', 'arp_classic': 'piano', 'montuno': 'pluck'}[comp]
        steps = 16 if rh_name in ('arp16', 'strum16') else 8
        seq = []
        if comp == 'montuno':
            # syncopated chord-tone pattern typical of latin piano
            idxs = [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2]
            for i, s in enumerate(range(0, 16, 2)):
                if s in (0, 4, 6, 8, 12, 14):
                    tones_hit = [tones[0], tones[1], tones[2], tones[2], tones[1], tones[2]]
                    seq.append((s, tones_hit[i % 6], 1.6))
        elif comp == 'arp_classic':
            for i, s in enumerate(range(0, 16, 1)):
                if section == 'intro' and s % 2 == 1: continue
                seq.append((s, tones[(i * 2) % len(tones)] + (12 if (i // len(tones)) % 2 == 1 else 0), 1.3))
        else:
            order = [tones[0], tones[1], tones[2], tones[0] + 12, tones[2], tones[1], tones[3] if len(tones) > 3 else tones[2], tones[1]]
            step_list = range(0, 16, 2) if steps == 8 else range(0, 16, 1)
            for i, s in enumerate(step_list):
                if steps == 8 and s % 2 == 1: continue
                note = order[(i + bar_i) % len(order)]
                seq.append((s, note, 1.5 if steps == 8 else 1.1))
        for i, (s, semi, ln) in enumerate(seq):
            midi = fit_oct(tonic + semi + 12 + transpose, 55, 86)
            dur = max(step_sec * ln, 0.12)
            gain = 0.34 if comp == 'arp_classic' else (0.36 if comp == 'arp' else 0.32)
            if section == 'intro': gain *= 0.85
            t.note(st_pos(s), inst, midi, min(dur, bar_sec * 0.9), gain=gain, pan=(-0.22 if i % 2 == 0 else 0.22), vel=0.75 + 0.2 * rng.random())
        return
    # ----- chord-hit based comps
    inst_map = {'piano': 'piano', 'epiano': 'epiano', 'organ': 'organ', 'pluck': 'pluck', 'clav': 'clav', 'skank': 'pluck',
                'strum': 'twang', 'power': 'power', 'stabs': 'saw', 'bell': 'bell'}
    inst = inst_map.get(comp, 'piano')
    gain_map = {'piano': 0.30, 'epiano': 0.33, 'organ': 0.25, 'pluck': 0.30, 'clav': 0.28, 'skank': 0.35, 'strum': 0.27,
                'power': 0.27, 'stabs': 0.24, 'bell': 0.26}
    g = gain_map.get(comp, 0.3)
    if comp == 'skank':
        rh = [(6, 1), (10, 1), (14, 1)]  # reggae offbeat skank (beats 2 & 4 + off)
        rh = [(2, 2), (6, 2), (10, 2), (14, 2)]
        if section == 'intro': rh = [(6, 2), (14, 2)]
    if comp == 'stabs':
        rh = [(2, 1), (6, 1), (10, 2), (14, 1)] if section in ('chorus', 'final', 'bridge') else [(6, 2), (14, 2)]
    if comp == 'bell' and rh_name == 'trap':
        # dark bell arpeggio melody loop (also acts as comp)
        motifs = [[(0, 4), (4, 2), (6, 2), (10, 4)], [(0, 2), (2, 2), (6, 4), (12, 2), (14, 2)], [(0, 6), (8, 2), (10, 2), (12, 4)]]
        motif = motifs[bar_i % len(motifs)]
        degs = [0, 2, 1, 2, 0, 3, 2, 1]
        for i, (s, ln) in enumerate(motif):
            semi = deg_semi(scale, deg + degs[(bar_i + i) % len(degs)])
            midi = fit_oct(tonic + semi + 24 + transpose, 72, 96)
            t.note(st_pos(s), 'bell', midi, max(step_sec * ln * 0.9, 0.25), gain=0.26, pan=(-0.2 if i % 2 else 0.2), vel=0.8, echo=0.22, echo_delay=step_sec * 3)
        return
    for hit_i, (s, ln) in enumerate(rh):
        vel = 0.72 + 0.25 * ((hit_i % 4 == 0) * 1.0 + rng.random() * 0.3)
        dur = max(step_sec * ln * (0.92 if comp not in ('organ', 'pluck', 'epiano', 'piano', 'bell') else 1.4), 0.1)
        if comp in ('organ', 'pluck', 'clav', 'epiano', 'piano', 'bell'):
            dur = max(dur, step_sec * 1.8) if rh_name not in ('jazz', 'sync', 'funk', 'gospel', 'boom') else dur
        for j, semi in enumerate(tones):
            midi = fit_oct(tonic + semi + 12 + transpose + (12 if (comp == 'power' and j == 2) else 0), 48, 84)
            t.note(st_pos(s), inst, midi, min(dur, bar_sec * 0.95), gain=g * (1.0 if j == 0 else 0.82),
                   pan=(-0.25 + 0.16 * j if comp != 'power' else -0.3 + 0.22 * j), vel=vel,
                   echo=(style.get('comp_echo', 0.18) if comp in ('epiano', 'pluck', 'bell') else 0.0), echo_delay=step_sec * 3)

BASS_PATTERNS = {
    'pop8': [(0, 2, 0), (2, 2, 0), (4, 2, 0), (6, 2, 7), (8, 2, 0), (10, 2, 0), (12, 2, 7), (14, 2, 12)],
    'rock8': [(0, 2, 0), (2, 2, 0), (4, 2, 0), (6, 2, 0), (8, 2, 0), (10, 2, 0), (12, 2, 7), (14, 2, 7)],
    'drive8': [(i * 2, 2, 0 if i % 4 else 12) for i in range(8)],
    'drive16': [(i, 1, 0 if i % 4 != 2 else 0) for i in range(16)],
    'disco': [(0, 2, 0), (2, 2, 12), (4, 2, 0), (6, 2, 12), (8, 2, 7), (10, 2, 12), (12, 2, 0), (14, 2, 12)],
    'funk': [(0, 1, 0), (1, 1, 0), (3, 1, 12), (4, 1, 0), (6, 1, 7), (7, 1, 0), (8, 1, 0), (10, 1, 12), (11, 1, 0), (12, 1, 0), (14, 1, 7), (15, 1, 12)],
    'house': [(2, 2, 0), (6, 2, 0), (10, 2, 0), (14, 2, 7)],
    'synth8': [(0, 1, 0), (1, 1, 0), (2, 1, 12), (4, 1, 0), (5, 1, 0), (6, 1, 12), (8, 1, 0), (9, 1, 0), (10, 1, 12), (12, 1, 7), (13, 1, 7), (14, 1, 12)],
    'reggae': [(0, 3, 0), (4, 3, 0), (8, 2, 7), (10, 2, 0), (12, 3, 7), (15, 1, 12)],
    'rnb': [(0, 3, 0), (4, 2, 0), (7, 1, 7), (8, 3, 0), (12, 2, 12), (14, 2, 7)],
    'latin': [(0, 2, 0), (2, 2, 0), (4, 2, 7), (6, 2, 0), (8, 2, 0), (10, 2, 7), (12, 2, 0), (14, 2, 12)],
    'slap': [(0, 2, 0), (2, 2, 12), (4, 2, 7), (6, 2, 12), (8, 2, 0), (10, 2, 12), (12, 2, 7), (14, 2, 12)],
}
BASS_INST = {
    'pop8': 'bass_synth', 'rock8': 'bass_drive', 'drive8': 'bass_drive', 'drive16': 'bass_drive', 'disco': 'bass_funk',
    'funk': 'bass_funk', 'house': 'bass_synth', 'synth8': 'bass_synth', 'reggae': 'bass_upright', 'rnb': 'bass_synth',
    'latin': 'bass_upright', 'slap': 'bass_upright', 'walk': 'bass_upright', 'two': 'bass_upright', 'sub': 'bass_synth',
    'sub808': 'bass_808', 'stabs': 'bass_synth',
}

def bass_bar(t: Track, style, scale, tonic, bar_i, bar_sec, step_sec, prog, deg, section, rng, transpose=0):
    bstyle = style.get('bass', 'pop8')
    if bstyle == 'none': return
    t0 = bar_i * bar_sec
    swing = style.get('swing', 0.0)
    def st_pos(s):
        return t0 + s * step_sec + (swing * step_sec * 0.9 if s % 2 == 1 else 0.0)
    root_semi = deg_semi(scale, deg)
    next_deg = prog[(bar_i + 1) % len(prog)]
    next_root_semi = deg_semi(scale, next_deg)
    def bmidi(semi, shift=0):
        return fit_oct(tonic - 12 + semi + shift + transpose, 31, 52)
    if bstyle == 'walk':
        third = deg_semi(scale, deg + 2) - root_semi
        fifth = deg_semi(scale, deg + 4) - root_semi
        approach = ((next_root_semi - root_semi) + 12) % 12
        if approach == 0: approach = 12
        notes = [root_semi, root_semi + third, root_semi + fifth, root_semi + approach if (bar_i % 2 == 0) else root_semi + fifth - 2]
        for i, semi in enumerate(notes):
            t.note(st_pos(i * 4), 'bass_upright', bmidi(semi), step_sec * 3.4, gain=0.42, pan=0.0, vel=0.8)
        return
    if bstyle == 'two':
        for s, ln, off in [(0, 4, 0), (8, 4, 7), (12, 2, 0), (14, 2, 7)]:
            t.note(st_pos(s), 'bass_upright', bmidi(root_semi + off), step_sec * ln * 0.92, gain=0.42, vel=0.82)
        return
    if bstyle in ('sub808', 'sub'):
        # 808 / sustained sub patterns
        if bstyle == 'sub808':
            pats = [[(0, 6, 0), (7, 3, 0), (10, 4, 0)], [(0, 4, 0), (4, 4, 0), (10, 4, 7)], [(0, 8, 0), (8, 3, 0), (12, 4, 12)]]
            pat = pats[bar_i % len(pats)]
            for s, ln, off in pat:
                t.note(st_pos(s), 'bass_808', bmidi(root_semi + off), step_sec * ln * 1.25, gain=0.5, vel=0.9)
        else:
            # four-on-floor sub or pulsing roots
            if style.get('drums') in ('edm', 'house', 'kpop', 'synthpop'):
                for s in (0, 4, 8, 12):
                    t.note(st_pos(s), 'bass_synth', bmidi(root_semi), step_sec * 3.0, gain=0.42, vel=0.9)
                for s in (2, 6, 10, 14):
                    t.note(st_pos(s), 'bass_synth', bmidi(root_semi + 12), step_sec * 1.6, gain=0.24, vel=0.8)
            else:
                for s in range(0, 16, 2):
                    t.note(st_pos(s), 'bass_synth', bmidi(root_semi + (12 if s in (6, 14) else 0)), step_sec * 1.9, gain=0.4, vel=0.82)
        return
    pat = BASS_PATTERNS.get(bstyle, BASS_PATTERNS['pop8'])
    inst = BASS_INST.get(bstyle, 'bass_synth')
    if section == 'intro':
        pat = pat[:max(2, len(pat) // 2)]
    for s, ln, off in pat:
        # occasional passing tone to next chord at bar end
        semi = root_semi + off
        if s >= 14 and style.get('passing_bass', 0) > 0 and rng.random() < style.get('passing_bass', 0):
            semi = next_root_semi - 2
        t.note(st_pos(s), inst, bmidi(semi), step_sec * ln * 0.92, gain=0.42 if inst != 'bass_808' else 0.5, vel=0.82 + 0.12 * rng.random())

# ---------------- Drums per style ----------------
def drum_pattern(style_name, section, bar_i, bar_sec, step_sec, t: Track, style, rng, transpose=0):
    t0 = bar_i * bar_sec
    def P(s):
        sw = style.get('swing', 0.0)
        return t0 + s * step_sec + (sw * step_sec * 0.9 if (style_name not in ('jazz', 'swing', 'blues') and s % 2 == 1) else 0.0)
    if style_name == 'none':
        return
    chorus = section in ('chorus', 'final')
    intro = section == 'intro'
    outro = section == 'outro'
    bridge = section == 'bridge'
    # helper loops
    def hits(kind, steps, gain=0.5, pan=0.0, vel=0.85):
        for s in steps:
            if isinstance(s, tuple): s, v = s
            else: v = vel
            t.hit(P(s), kind, gain=gain, pan=pan, vel=v)
    if style_name == 'pop':
        hits('kick', [0, 8] + ([10] if bar_i % 2 == 1 else []), 0.72)
        hits('snare', [4, 12], 0.5)
        hits('hat', [(s, 0.6 if s % 4 else 0.85) for s in range(0, 16, 2)], 0.28, pan=0.18)
        if chorus:
            hits('clap', [4, 12], 0.32, pan=-0.1)
            hits('openhat', [14], 0.22, pan=0.2)
        if intro:
            hits('kick', [], 0)
        if bar_i % 8 == 7:
            for i, s in enumerate(range(10, 16)):
                t.hit(P(s), 'tom_hi' if i % 2 else 'tom', 0.4, pan=0.25 - i * 0.1, vel=0.7 + i * 0.05)
    elif style_name in ('rock', 'altrock', 'indie', 'grunge', 'emo'):
        if style_name == 'grunge' and not chorus:
            hits('kick', [0, 6, 10], 0.68); hits('snare', [8], 0.55); hits('hat', [0, 2, 4, 6, 8, 10, 12, 14], 0.3, pan=0.2)
        else:
            hits('kick', [0, 6, 8] if bar_i % 2 == 0 else [0, 8, 11], 0.7)
            hits('snare', [4, 12], 0.52)
            hits('hat', [(s, 0.85 if s % 4 == 0 else 0.6) for s in range(0, 16, 2)], 0.3, pan=0.2)
        if chorus: hits('crash', [0] if bar_i % 4 == 0 else [], 0.3, pan=-0.25); hits('openhat', [14], 0.2, pan=0.2)
        if intro: hits('snare', [], 0)
        if bar_i % 8 == 7:
            for i, s in enumerate(range(8, 16)):
                t.hit(P(s), ['snare', 'snare', 'tom_hi', 'tom_hi', 'tom', 'tom', 'tom', 'tom'][i], 0.46, pan=0.3 - i * 0.08, vel=0.72)
    elif style_name == 'punk':
        hits('kick', [0, 4, 8, 12], 0.68)
        hits('snare', [4, 12], 0.52)
        hits('hat', [(s, 0.8 if s % 2 == 0 else 0.55) for s in range(0, 16)], 0.22, pan=0.2)
        if bar_i % 4 == 0: hits('crash', [0], 0.28, pan=-0.2)
    elif style_name == 'metal':
        hits('kick', list(range(0, 16, 2)) + [1, 3, 5, 7, 9, 11, 13, 15], 0.55)
        hits('snare', [4, 12, (15, 0.5)], 0.46)
        hits('ride', list(range(0, 16, 2)), 0.13, pan=0.2)
        if bar_i % 4 == 0: hits('crash', [0], 0.3, pan=-0.25)
        if bar_i % 8 == 7:
            for s in range(8, 16):
                t.hit(P(s), 'tom', 0.42, pan=0.25 - (s - 8) * 0.06, vel=0.8)
    elif style_name == 'disco':
        hits('kick', [0, 4, 8, 12], 0.76)
        hits('openhat', [2, 6, 10, 14], 0.28, pan=0.24)
        hits('snare', [4, 12], 0.42)
        hits('clap', [4, 12], 0.32, pan=-0.15)
        hits('hat', [(s, 0.6 if s % 4 == 2 else 0.4) for s in range(1, 16, 2)], 0.18, pan=0.15)
        if chorus: hits('tambourine', [2, 6, 10, 14], 0.24, pan=-0.25)
        if bar_i % 8 == 7: hits('conga', [11, 13, 15], 0.34, pan=0.3)
    elif style_name == 'funk':
        hits('kick', [0, 3, 6, 10], 0.7)
        hits('snare', [4, 12, (15, 0.5)], 0.52)
        hits('hat', [(s, 0.8 if s % 4 == 0 else 0.55) for s in range(0, 16)], 0.22, pan=0.18)
        hits('clap', [12], 0.26, pan=-0.12)
        hits('conga', [2, 7, 9, 14], 0.3, pan=0.32)
        if chorus: hits('cowbell', [2, 6, 10, 14], 0.2, pan=-0.2)
    elif style_name == 'soul':
        hits('kick', [0, 5, 8, 11], 0.7)
        hits('snare', [4, 12], 0.5)
        hits('hat', [(s, 0.8 if s % 4 == 0 else 0.55) for s in range(0, 16, 2)], 0.26, pan=0.2)
        if chorus: hits('tambourine', [0, 2, 4, 6, 8, 10, 12, 14], 0.2, pan=-0.22); hits('clap', [4, 12], 0.25)
        if bar_i % 8 == 7: hits('snare', [13, 14, 15], 0.42)
    elif style_name == 'country':
        hits('kick', [0, 4, 8, 12], 0.62)
        hits('brush', [(s, 0.6 if s % 4 == 0 else 0.75) for s in range(0, 16, 2)], 0.34, pan=0.15)
        hits('snare', [4, 12], 0.34)
        hits('hat', range(0, 16, 2), 0.2, pan=0.2)
        if chorus: hits('tambourine', [2, 6, 10, 14], 0.22, pan=-0.22)
    elif style_name == 'folk':
        hits('kick', [0, 8] if not intro else [], 0.5)
        hits('brush', [4, 12] if not intro else [4, 12], 0.3, pan=0.1)
        if chorus: hits('shaker', range(0, 16, 2), 0.24, pan=0.2)
    elif style_name == 'bluegrass':
        hits('kick', [0, 8], 0.5)
        hits('brush', [(s, 0.5 if s % 4 else 0.8) for s in range(0, 16, 2)], 0.3, pan=0.12)
        hits('snare', [4, 12], 0.28)
    elif style_name == 'americana':
        hits('kick', [0, 8], 0.56)
        hits('snare', [4, 12], 0.4)
        hits('brush', list(range(0, 16, 2)), 0.26, pan=0.15)
        if chorus: hits('tambourine', [2, 6, 10, 14], 0.2, pan=-0.2)
    elif style_name == 'rockabilly':
        hits('kick', [0, 4, 8, 12], 0.58)
        hits('snare', [(s, 0.5 if s % 4 else 0.8) for s in range(0, 16, 2)], 0.34)
        hits('brush', range(0, 16, 2), 0.24, pan=0.18)
    elif style_name == 'reggae':
        hits('kick', [8], 0.7)
        hits('snare', [8], 0.3)
        hits('rim', [4, 12], 0.42, pan=0.15)
        hits('hat', [0, 2, 4, 6, 10, 12, 14], 0.24, pan=0.2)
        hits('shaker', range(0, 16, 2), 0.2, pan=-0.22)
        if chorus: hits('conga', [3, 11, 15], 0.3, pan=0.3)
    elif style_name == 'latin':
        hits('kick', [0, 6, 8, 12] if bar_i % 2 == 0 else [0, 4, 8, 10], 0.62)
        hits('snare', [4, 12], 0.36)
        hits('clave', [0, 6, 12, 14] if False else [], 0)
        hits('cowbell', [0, 3, 6, 8, 11, 14], 0.22, pan=0.22)
        hits('conga', [2, 5, 7, 10, 13, 15], 0.34, pan=-0.24)
        hits('conga_lo', [0, 4, 8, 12], 0.3, pan=0.24)
        hits('shaker', range(0, 16, 2), 0.2, pan=0.15)
    elif style_name == 'blues':
        hits('kick', [0, 4, 8, 12], 0.6)
        hits('snare', [(s, 0.55 if s in (4, 12) else 0.4) for s in range(0, 16, 2)], 0.36)
        hits('hat', range(1, 16, 2), 0.2, pan=0.18)
    elif style_name == 'gospel':
        hits('kick', [0, 4, 8, 12], 0.64)
        hits('snare', [4, 12, (14, 0.5)], 0.46)
        hits('hat', range(0, 16, 2), 0.24, pan=0.2)
        hits('tambourine', range(0, 16, 2), 0.22, pan=-0.24)
        if chorus: hits('clap', [4, 12], 0.32, pan=-0.1)
    elif style_name in ('jazz', 'swing'):
        # swing ride pattern with triplet-ish skip
        for s in range(0, 16, 4):
            t.hit(P(s), 'ride', gain=0.2, pan=0.2, vel=0.82)
            s2 = s + 2.6 if style_name == 'swing' else s + 2
            t.hit(P(s2), 'ride', gain=0.12, pan=0.2, vel=0.65)
            if s2 % 1 == 0.6: pass
        hits('hat', [4, 12], 0.18, pan=-0.15)
        hits('kick', [0] if bar_i % 2 == 0 else [], 0.45)
        if bar_i % 8 == 7: hits('snare', [12, 13, 14, 15], 0.34)
    elif style_name == 'smoothjazz':
        hits('kick', [0, 6, 8], 0.58)
        hits('rim', [4, 12], 0.36, pan=0.15)
        hits('hat', range(0, 16, 2), 0.24, pan=0.2)
        hits('shaker', range(1, 16, 2), 0.16, pan=-0.22)
        if chorus: hits('clap', [12], 0.2, pan=-0.1)
    elif style_name == 'edm':
        hits('kick_edm', [0, 4, 8, 12], 0.78)
        hits('clap', [4, 12], 0.42)
        if not bridge:
            hits('openhat', [2, 6, 10, 14], 0.28, pan=0.22)
        hits('hat', [(s, 0.55 if s % 2 else 0.4) for s in range(0, 16)], 0.18, pan=-0.18)
        if intro:
            hits('impact', [0] if bar_i % 4 == 0 else [], 0.3)
        if bar_i % 8 == 7 and chorus:
            hits('snare', range(8, 16), 0.34)
    elif style_name == 'house':
        hits('kick_edm', [0, 4, 8, 12], 0.76)
        hits('openhat', [2, 6, 10, 14], 0.28, pan=0.22)
        hits('clap', [4, 12], 0.42)
        hits('shaker', range(0, 16, 1), 0.14, pan=-0.2)
        if chorus: hits('tambourine', [2, 6, 10, 14], 0.18, pan=0.2)
    elif style_name in ('synthpop', 'citypop', 'kpop', 'jpop'):
        if style_name in ('kpop', 'synthpop'):
            hits('kick_edm', [0, 4, 8, 12] if style_name == 'kpop' else [0, 8, 10], 0.72)
        else:
            hits('kick', [0, 8] if bar_i % 2 == 0 else [0, 7, 8, 10], 0.66)
        hits('snare', [4, 12], 0.46)
        hits('clap', [4, 12], 0.34, pan=-0.12)
        hits('hat', [(s, 0.75 if s % 4 == 0 else 0.5) for s in range(0, 16, 1 if style_name in ('kpop', 'jpop') else 2)], 0.2, pan=0.2)
        if chorus: hits('tambourine', [2, 6, 10, 14], 0.2, pan=-0.2); hits('crash', [0] if bar_i % 4 == 0 else [], 0.26, pan=-0.25)
        if bar_i % 8 == 7:
            for i, s in enumerate(range(12, 16)):
                t.hit(P(s), 'tom_hi' if i % 2 else 'tom', 0.42, pan=0.22 - i * 0.1, vel=0.75)
    elif style_name == 'boombap':
        hits('kick', [0, 3, 10] if bar_i % 2 == 0 else [0, 7, 10], 0.72)
        hits('snare', [4, 12], 0.56)
        hits('hat', [(s, 0.8 if s % 4 == 0 else 0.58) for s in range(0, 16, 2)], 0.26, pan=0.2)
        if bar_i % 8 == 7: hits('snare', [14, 15], 0.4)
    elif style_name == 'trap':
        hits('kick_808', [0, 7, 10] if bar_i % 2 == 0 else [0, 4, 11], 0.7)
        hits('snare_808', [4, 12], 0.45)
        hits('clap', [4, 12], 0.3, pan=-0.1)
        # rolling hats
        for s in range(0, 16):
            t.hit(P(s), 'hat', gain=0.2 if s % 4 else 0.27, pan=0.2, vel=0.6 + (0.25 if s % 4 == 0 else 0))
        if bar_i % 4 == 3:
            for k in range(6):
                t.hit(P(14 + k / 8.0), 'hat', gain=0.22, pan=0.15, vel=0.7)
        if chorus: hits('openhat', [2, 6, 10, 14], 0.2, pan=-0.2)
    elif style_name == 'rnb':
        hits('kick', [0, 7, 10] if bar_i % 2 == 0 else [0, 6, 11], 0.64)
        hits('rim', [4, 12], 0.36, pan=0.12)
        hits('snare', [4, 12], 0.3)
        hits('hat', [(s, 0.7 if s % 4 == 0 else 0.45) for s in range(0, 16, 2)], 0.2, pan=0.2)
        hits('shaker', range(1, 16, 2), 0.14, pan=-0.2)
    elif style_name == 'reggaeton':
        hits('kick', [0, 4, 8, 12], 0.72)
        hits('snare', [3, 6, 11, 14], 0.46)
        hits('clap', [3, 6, 11, 14], 0.24, pan=-0.12)
        hits('hat', [(s, 0.6 if s % 4 == 0 else 0.4) for s in range(0, 16, 2)], 0.18, pan=0.2)
        hits('conga', [2, 7, 10, 15], 0.24, pan=0.28)
    elif style_name == 'classical':
        return
    if intro and style_name not in ('folk', 'classical'):
        pass

# ---------------- Lead melody ----------------
def lead_bar(t: Track, style, scale, tonic, bar_i, bar_sec, step_sec, prog, deg, section, rng, transpose, motif_cache, contour):
    lead_inst = style.get('lead', 'synth')
    if lead_inst == 'none': return
    t0 = bar_i * bar_sec
    swing = style.get('swing', 0.0)
    def st_pos(s):
        return t0 + s * step_sec + (swing * step_sec * 0.9 if s % 2 == 1 else 0.0)
    # Which bars get melody
    if section == 'intro':
        if bar_i % 4 < 2: return
    if section == 'outro':
        if bar_i % 4 < 1: return
    gain_map = {'synth': 0.36, 'saw_lead': 0.34, 'gtr': 0.36, 'shred': 0.34, 'twang': 0.36, 'flute': 0.32, 'sax': 0.34,
                'brass': 0.33, 'trumpet': 0.34, 'vox': 0.36, 'strings': 0.3, 'piano': 0.36, 'harmonica': 0.32, 'melodica': 0.34,
                'oboe': 0.33, 'banjo': 0.32, 'bell': 0.3}
    lead_inst = {'saw_lead': 'saw_lead', 'synth': 'synth', 'gtr': 'gtr', 'shred': 'shred', 'twang': 'twang', 'flute': 'flute',
                 'sax': 'sax', 'brass': 'brass', 'trumpet': 'trumpet', 'vox': 'vox', 'strings': 'strings', 'piano': 'piano',
                 'harmonica': 'harmonica', 'melodica': 'melodica', 'oboe': 'oboe', 'banjo': 'banjo', 'bell': 'bell'}.get(lead_inst, 'synth')
    g = gain_map.get(lead_inst, 0.34) * style.get('lead_gain', 0.85)
    echo = style.get('echo', 0.22 if lead_inst in ('twang', 'bell', 'synth', 'flute', 'melodica', 'sax') else 0.0)
    # pick rhythm from motif cache per 4-bar phrase
    phrase = bar_i // 4
    key = (phrase, section)
    if key not in motif_cache:
        motif_cache[key] = dict(rh=rng.choice(LEAD_RHYTHMS), seed=rng.randint(0, 999999), rhythm_bar=rng.randint(0, 3))
    m = motif_cache[key]
    if section in ('verse', 'bridge') and (bar_i % 4 in (0, 3)) and rng.random() < 0.35:
        return
    rr = random.Random(m['seed'] * 131 + (bar_i % 4) * 17 + deg * 7)
    rh = m['rh'] if (bar_i % 4 != m['rhythm_bar'] or section in ('verse', 'bridge')) else LEAD_RHYTHMS[(LEAD_RHYTHMS.index(m['rh']) + 2) % len(LEAD_RHYTHMS)]
    tones = chord_tones(scale, deg, style.get('seventh', False) and section in ('chorus', 'bridge', 'final'))
    # scale degree melody: start near chord tone then move stepwise
    prev = contour[0]
    if prev is None:
        prev = fit_oct(tonic + 12 + tones[1] + transpose, 62, 84)
    if 'prev' not in m: m['prev'] = prev
    cur = m['prev']
    out_notes = []
    for i, (s, ln) in enumerate(rh):
        if rr.random() < (0.18 if section in ('verse', 'bridge') else 0.06): continue
        # choose target: chord tone on strong steps, passing tones otherwise
        if s in (0, 4, 8, 12) or rr.random() < 0.35:
            target_pc = (tonic + tones[rr.randrange(len(tones))]) % 12
        else:
            sc = [x + tonic for x in scale]
            target_pc = (tonic + deg_semi(scale, deg + rr.choice([-1, 1, 2, 3])) ) % 12
        # find nearest pitch from cur with target_pc within +/-7 semitones, keep range
        cand = None
        for step in list(range(-7, 8)):
            if (cur + step) % 12 == target_pc % 12:
                p = cur + step
                if 58 <= p <= 88:
                    cand = p; break
        if cand is None:
            cand = cur
        # limit large leaps
        if abs(cand - cur) > 8: cand = cur + (4 if cand > cur else -4)
        cur = fit_oct(cand, 58, 88)
        dur = max(step_sec * ln * (0.88 if lead_inst not in ('strings', 'vox', 'synth', 'saw_lead', 'flute', 'oboe', 'harmonica', 'trumpet', 'sax', 'brass') else 0.96), 0.1)
        out_notes.append((s, cur, dur, ln))
        prev = cur
    m['prev'] = cur
    contour[0] = cur
    # singability: if too few notes in verse fill one long note
    if not out_notes and section in ('chorus', 'final'):
        out_notes.append((0, fit_oct(tonic + tones[0] + 12 + transpose, 62, 84), step_sec * 8, 8))
    # harmony layer for final chorus / chorus (simple diatonic third/fifth)
    for (s, midi, dur, ln) in out_notes:
        t.note(st_pos(s), lead_inst, midi, min(dur, bar_sec * 0.95), gain=g, pan=-0.05, vel=0.86, echo=echo, echo_delay=step_sec * 3)
        if section == 'final' and lead_inst in ('synth', 'vox', 'saw_lead', 'brass', 'strings', 'piano'):
            t.note(st_pos(s), lead_inst, midi + (scale[2] if (midi + scale[2]) % 12 in [(tonic + scale[k]) % 12 for k in range(7)] else 3), min(dur, bar_sec * 0.95), gain=g * 0.55, pan=0.28, vel=0.78, echo=echo * 0.6, echo_delay=step_sec * 3)

def pad_bar(t: Track, style, scale, tonic, bar_i, bar_sec, step_sec, deg, section, transpose, pad_inst):
    inst = pad_inst
    if inst == 'none': return
    if section == 'bridge' and inst == 'saw':
        inst = 'strings'
    dur = bar_sec * 0.99
    tones = chord_tones(scale, deg, True)
    if inst == 'vinyl':
        # subtle vinyl crackle bed only, handled separately; pad = soft epiano chord long
        inst = 'epiano'
    t0 = bar_i * bar_sec
    gain = {'strings': 0.2, 'saw': 0.18, 'pad': 0.2, 'organ': 0.16, 'vox': 0.18, 'choir': 0.22, 'none': 0, 'epiano': 0.18}.get(inst, 0.18)
    if section == 'intro': gain *= 1.05
    if inst == 'vox' and section in ('chorus', 'final'):
        gain *= 0.75
    for j, semi in enumerate(tones[:4]):
        midi = fit_oct(tonic + semi + 12 + transpose, 48, 78)
        t.note(t0, inst, midi, dur, gain=gain * (0.9 if j == 0 else 0.72), pan=-0.45 + 0.3 * j, vel=0.8)

def section_of(bar, total, style, variant=0):
    f = bar / max(1, total)
    no_bridge = style.get('sections', {}).get('no_bridge', False)
    if f < 0.055: return 'intro'
    if f < 0.24: return 'verse'
    if f < 0.42: return 'chorus'
    if f < 0.56: return 'verse'
    if f < 0.74: return 'chorus'
    if not no_bridge and f < 0.84: return 'bridge'
    if f < 0.965: return 'final'
    return 'outro'

def make_meta():
    metas = []
    for gi, (gid, gname) in enumerate(GENRES):
        st = STYLES[gid]
        for v in range(2):
            seed = 1000 + gi * 97 + v * 31
            rng = random.Random(seed)
            bpm = st['bpms'][v % len(st['bpms'])]
            sc = st['scales'][v % len(st['scales'])]
            prog = st['progs'][v % len(st['progs'])]
            transpose = rng.choice([0, 2, 3, 5, 7, 9, 10])  # semitone shift, keeps tonic around 48+transpose
            w1 = TITLE_WORDS[gid][0]; w2 = TITLE_WORDS[gid][1]
            title = f"{w1[(v * 3 + gi) % len(w1)]} {w2[(v * 2 + 1) % len(w2)]}"
            metas.append(dict(id=f'{gid}-{v+1}', genre=gid, genreName=gname, variant=v, seed=seed, bpm=bpm, scale=sc, prog=prog, transpose=transpose, title=title, file=f'audio/bgm/{gid}-{v+1}.wav'))
    return metas

def render_track(meta):
    global _DRUM_CACHE
    _DRUM_CACHE = {}
    dur_sec = float(meta.get('dur', DUR))
    gid = meta['genre']; style = STYLES[gid]
    rng = random.Random(meta['seed'])
    scale = scale_for(dict(style, scales=[meta['scale'] if meta['scale'] != 'bluesfix' else 'bluesfix']))
    if meta['scale'] == 'bluesfix': scale = [0, 3, 4, 5, 7, 9, 10]
    tonic = 48; transpose = meta['transpose']
    bpm = meta['bpm']; beat = 60.0 / bpm; bar_sec = 4 * beat; step_sec = bar_sec / 16.0
    total_bars = int(math.ceil((dur_sec - 0.2) / bar_sec))
    prog = meta['prog']
    t = Track(dur_sec)
    pad_inst = style.get('pad', 'strings')
    contour = [None]
    motif_cache = {}
    # special bed: vinyl crackle for hiphop / lo-fi / boom bap
    nrng = np.random.default_rng(meta['seed'] + 7)
    def bed_noise(kind):
        n = t.n
        if kind == 'vinyl':
            ns = nrng.standard_normal(n).astype(np.float32)
            cr = nrng.random(n) < 0.0007
            idx = np.where(cr)[0]
            k = np.exp(-np.arange(600, dtype=np.float32) / 120.0)
            for j in idx[:220]:
                m = min(500, n - j); t._place(k[:m] * 0.22, 0.7, 0.7, j / SR)
            hi = _fft_filter(ns[:min(n, SR * 2)], hp=2500) * 0.006
            t._place(np.tile(hi, 110)[:n] * 0.6, 0.7, 0.7, 0)
    if pad_inst == 'vinyl': bed_noise('vinyl')
    for bar_i in range(total_bars):
        sec = section_of(bar_i, total_bars, style, meta['variant'])
        deg = prog[bar_i % len(prog)]
        # variation: bridge uses relative chord substitution
        if sec == 'bridge' and not style.get('sections', {}).get('no_bridge') and pad_inst != 'none':
            deg = prog[(bar_i + 2) % len(prog)] if bar_i % 2 == 0 else prog[bar_i % len(prog)]
        try:
            drum_pattern(style.get('drums', 'pop'), sec, bar_i, bar_sec, step_sec, t, style, rng, transpose)
            bass_bar(t, style, scale, tonic, bar_i, bar_sec, step_sec, prog, deg, sec, rng, transpose)
            compass(t, style, scale, tonic, bar_i, bar_sec, step_sec, prog, deg, style.get('seventh', False) and sec in ('chorus', 'bridge', 'final'), sec, rng, transpose)
            pad_bar(t, style, scale, tonic, bar_i, bar_sec, step_sec, deg, sec, transpose, pad_inst)
            lead_bar(t, style, scale, tonic, bar_i, bar_sec, step_sec, prog, deg, sec, rng, transpose, motif_cache, contour)
        except Exception as e:
            print('bar error', gid, bar_i, e, flush=True)
            raise
    out_path = os.path.join(BGM_DIR, os.path.basename(meta['file']))
    if TEST: out_path = os.path.join(BGM_DIR, os.path.basename(meta['file']))
    t.write(out_path)
    return meta['id'], os.path.getsize(out_path)

# ---------------------------------------------------------------------------------------------
# SFX generation
# ---------------------------------------------------------------------------------------------
def write_wav(path, data, sr=SR, stereo=True):
    data = np.asarray(data, dtype=np.float32)
    if data.ndim == 1:
        L = data; R = data
    else:
        L = data[0]; R = data[1]
    peak = float(max(np.abs(L).max(), np.abs(R).max(), 1e-9))
    if peak > 0.86:
        L = np.tanh(L / peak * 1.4) * 0.86; R = np.tanh(R / peak * 1.4) * 0.86
    st = np.empty((L.size, 2), dtype=np.int16)
    st[:, 0] = np.clip(L * 32767, -32768, 32767).astype(np.int16)
    st[:, 1] = np.clip(R * 32767, -32768, 32767).astype(np.int16)
    with wave.open(path, 'wb') as wf:
        wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(sr); wf.writeframes(st.tobytes())

def tone(freq, dur, kind='sine', decay=4.0, amp=1.0, attack=0.005, vib=0.0, vib_rate=5.2):
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    ph = TWO_PI * freq * t + (vib * np.sin(TWO_PI * vib_rate * t) if vib else 0)
    if kind == 'sine': w = np.sin(ph)
    elif kind == 'tri': w = sum(((-1) ** i) * np.sin((2 * i + 1) * ph) / ((2 * i + 1) ** 2) for i in range(5)) * 0.8
    elif kind == 'saw': w = sum(np.sin(k * ph) / k for k in range(1, 10)) * 0.6
    elif kind == 'square': w = sum(np.sin(k * ph) / k for k in range(1, 16, 2)) * 0.7
    else: w = np.sin(ph)
    env = np.exp(-t * decay) * np.minimum(1.0, t / max(1e-4, attack))
    return (w * env * amp).astype(np.float32)

def noise_burst(dur, env_decay=20.0, hp=0.0, lp=0.0, amp=1.0, attack=0.002, rng=None):
    r = rng or np.random.default_rng(42)
    n = int(dur * SR); t = np.arange(n, dtype=np.float32) / SR
    nz = r.standard_normal(n).astype(np.float32)
    if hp or lp: nz = _fft_filter(nz, hp=hp, lp=lp)
    env = np.exp(-t * env_decay) * np.minimum(1.0, t / max(1e-4, attack))
    return (nz * env * amp).astype(np.float32)

def seq_mix(dur, events):
    """events: list of (start_sec, array)"""
    n = int(dur * SR); out = np.zeros(n, dtype=np.float32)
    for st, arr in events:
        i0 = int(st * SR)
        if i0 >= n: continue
        m = min(arr.size, n - i0)
        if m > 0: out[i0:i0 + m] += arr[:m]
    return out

def make_sfx(outdir):
    os.makedirs(outdir, exist_ok=True)
    r = np.random.default_rng(2026)
    def save(name, data, dur=None):
        write_wav(os.path.join(outdir, name + '.wav'), data)
    # short UI
    save('click', tone(1150, 0.07, 'sine', 70, 0.5) + noise_burst(0.04, 90, 2000, 8000, 0.25, rng=r)[:int(0.07 * SR)] if False else seq_mix(0.07, [(0, tone(1180, 0.07, 'sine', 75, 0.6)), (0, noise_burst(0.03, 110, 1800, 7000, 0.22, rng=r))]))
    save('hover', seq_mix(0.06, [(0, tone(1750, 0.06, 'sine', 95, 0.32)), (0, noise_burst(0.02, 140, 3000, 9000, 0.08, rng=r))]))
    save('pop', seq_mix(0.14, [(0, tone(520, 0.06, 'sine', 45, 0.55, attack=0.002)), (0.035, tone(880, 0.1, 'sine', 42, 0.5, attack=0.002))]))
    save('confirm', seq_mix(0.36, [(0, tone(659.3, 0.22, 'sine', 10, 0.5)), (0.09, tone(880, 0.26, 'sine', 9, 0.52)), (0.09, tone(1318.5, 0.24, 'sine', 12, 0.18))]))
    save('cancel', seq_mix(0.26, [(0, tone(520, 0.12, 'tri', 18, 0.5)), (0.09, tone(349.2, 0.17, 'tri', 14, 0.45))]))
    save('error', seq_mix(0.3, [(0, tone(196, 0.14, 'square', 12, 0.32)), (0.13, tone(164.8, 0.17, 'square', 11, 0.3))]))
    save('bell', seq_mix(1.4, [(0, tone(1318.5, 1.4, 'sine', 3.2, 0.42)), (0, tone(2637, 1.2, 'sine', 5, 0.16)), (0, tone(1975.5, 1.0, 'sine', 6, 0.1))]))
    save('chime', seq_mix(1.8, [(i * 0.14, tone(f, 1.2, 'sine', 4, 0.3)) for i, f in enumerate([1046.5, 1318.5, 1568, 1975.5, 2349.3, 2637])]))
    save('notify', seq_mix(0.7, [(0, tone(880, 0.4, 'sine', 7, 0.4)), (0.11, tone(1174.7, 0.5, 'sine', 6, 0.42)), (0.11, tone(2349.3, 0.4, 'sine', 10, 0.12))]))
    save('coin', seq_mix(0.35, [(0, tone(987.8, 0.12, 'square', 28, 0.22)), (0.06, tone(1318.5, 0.28, 'square', 16, 0.24)), (0.06, tone(2637, 0.22, 'sine', 18, 0.12))]))
    cash_ev = [(0, noise_burst(0.05, 90, 2500, 9000, 0.35, rng=r)), (0.02, tone(1318.5, 0.3, 'sine', 12, 0.34)), (0.09, tone(1760, 0.3, 'sine', 11, 0.3)), (0.16, tone(2637, 0.4, 'sine', 8, 0.26)), (0.16, tone(3520, 0.3, 'sine', 12, 0.12))]
    save('cash', seq_mix(0.62, cash_ev))
    save('whoosh', seq_mix(0.6, [(0, noise_burst(0.6, 0.5, 400, 5000, 0.7, attack=0.22, rng=r) * np.linspace(0.2, 1, int(0.6 * SR), dtype=np.float32))]))
    save('swoosh_short', seq_mix(0.28, [(0, noise_burst(0.28, 3, 600, 6000, 0.55, attack=0.08, rng=r))]))
    save('paper', seq_mix(0.35, [(0, noise_burst(0.12, 12, 1400, 8000, 0.3, attack=0.03, rng=r)), (0.08, noise_burst(0.16, 10, 1800, 7000, 0.26, attack=0.02, rng=r)), (0.2, noise_burst(0.1, 18, 1200, 6000, 0.18, attack=0.01, rng=r))]))
    save('typewriter', seq_mix(0.32, [(i * 0.055, noise_burst(0.04, 110, 1600, 7000, 0.42, rng=r)) for i in range(4)] + [(0.02, tone(900, 0.03, 'sine', 90, 0.15))]))
    save('camera', seq_mix(0.3, [(0, noise_burst(0.03, 120, 1500, 8000, 0.5, rng=r)), (0.03, tone(1400, 0.04, 'sine', 90, 0.2)), (0.12, noise_burst(0.05, 70, 1000, 5000, 0.38, rng=r)), (0.12, tone(300, 0.04, 'sine', 80, 0.2))]))
    save('tape_insert', seq_mix(0.4, [(0, noise_burst(0.04, 100, 800, 4000, 0.4, rng=r)), (0.04, tone(120, 0.12, 'tri', 26, 0.4)), (0.18, noise_burst(0.05, 70, 1000, 5000, 0.3, rng=r)), (0.18, tone(90, 0.15, 'sine', 22, 0.35))]))
    save('disc_spin', seq_mix(0.9, [(0, noise_burst(0.9, 0.2, 900, 6500, 0.3, attack=0.15, rng=r)), (0.05, tone(160, 0.6, 'tri', 4, 0.12, vib=1.2, vib_rate=10))]))
    save('contract_sign', seq_mix(0.7, [(0, noise_burst(0.28, 7, 2600, 9000, 0.22, attack=0.04, rng=r)), (0.32, noise_burst(0.05, 65, 300, 2500, 0.5, rng=r)), (0.32, tone(95, 0.3, 'sine', 13, 0.5)), (0.42, tone(1975.5, 0.25, 'sine', 14, 0.16))]))
    save('week_tick', seq_mix(0.34, [(0, tone(1800, 0.05, 'sine', 110, 0.34)), (0.09, tone(1400, 0.06, 'sine', 85, 0.3)), (0.02, noise_burst(0.3, 3, 300, 4000, 0.12, attack=0.1, rng=r))]))
    # fanfares & jingles
    fan = [(0, tone(523.3, 0.18, 'saw', 6, 0.35)), (0.14, tone(659.3, 0.18, 'saw', 6, 0.35)), (0.28, tone(784, 0.2, 'saw', 6, 0.36)), (0.44, tone(1046.5, 0.75, 'saw', 3, 0.4)), (0.44, tone(784, 0.75, 'saw', 3, 0.24)), (0.44, tone(1318.5, 0.75, 'sine', 3, 0.2)), (0.44, drum('crash', 0.8, r)[:int(1.2 * SR)] * 0.45)]
    save('fanfare', seq_mix(1.5, fan))
    n1 = [(0, tone(392, 0.16, 'saw', 6, 0.34)), (0.14, tone(523.3, 0.16, 'saw', 6, 0.34)), (0.28, tone(659.3, 0.16, 'saw', 6, 0.35)), (0.42, tone(784, 0.16, 'saw', 6, 0.36)), (0.56, tone(1046.5, 1.25, 'saw', 2.2, 0.42)), (0.56, tone(1318.5, 1.25, 'saw', 2.2, 0.3)), (0.56, tone(1568, 1.25, 'sine', 2.4, 0.24)), (0.56, tone(523.3, 1.25, 'saw', 2.4, 0.28)), (0.56, drum('kick', 0.9, r)[:int(0.5 * SR)] * 0.5), (0.56, np.tile(drum('crash', 0.9, r)[:int(2.0 * SR)], 1) * 0.5)]
    save('no1_fanfare', seq_mix(2.6, n1))
    # drumroll, drum_fill, record scratch, boom, impact, tape_stop, boing, levelup, unlock, buzz
    dr = []
    for i in range(56):
        v = 0.25 + 0.75 * (i / 55.0)
        dr.append((i * (1.25 / 56), drum('snare', v, r) * (0.25 + 0.35 * v)))
    dr.append((1.25, drum('crash', 0.9, r)[:int(1.2 * SR)] * 0.5))
    save('drumroll', seq_mix(2.2, dr))
    save('drum_fill', seq_mix(0.95, [(i * 0.085, drum(['snare', 'snare', 'tom_hi', 'tom_hi', 'tom', 'tom', 'tom', 'tom'][i % 8], 0.85, r) * 0.55) for i in range(9)] + [(0.85, drum('crash', 0.7, r)[:int(0.6 * SR)] * 0.35)]))
    n = int(0.4 * SR); tt = np.arange(n, dtype=np.float32) / SR
    scr = np.sin(TWO_PI * (220 + 900 * np.exp(-tt * 6) * np.sin(TWO_PI * 18 * tt)) * tt) * np.exp(-tt * 9) * 0.4 + noise_burst(0.4, 8, 800, 6000, 0.25, rng=r)
    save('record_scratch', scr.astype(np.float32))
    save('boom', seq_mix(1.3, [(0, drum('impact', 0.95, r) * 0.9), (0, tone(52, 1.0, 'sine', 3.2, 0.5))]))
    save('impact', seq_mix(0.9, [(0, drum('impact', 0.9, r)[:int(0.9 * SR)] * 0.85), (0, tone(70, 0.7, 'sine', 4, 0.45))]))
    save('unlock', seq_mix(0.75, [(0, tone(523.3, 0.14, 'sine', 10, 0.4)), (0.08, tone(659.3, 0.14, 'sine', 10, 0.4)), (0.16, tone(784, 0.14, 'sine', 10, 0.42)), (0.24, tone(1046.5, 0.45, 'sine', 6, 0.45)), (0.24, tone(1568, 0.4, 'sine', 8, 0.16))]))
    save('levelup', seq_mix(1.1, [(0, tone(523.3, 0.12, 'square', 12, 0.26)), (0.09, tone(659.3, 0.12, 'square', 12, 0.26)), (0.18, tone(784, 0.12, 'square', 12, 0.27)), (0.27, tone(1046.5, 0.6, 'square', 5, 0.28)), (0.27, tone(1318.5, 0.6, 'sine', 6, 0.22)), (0.27, tone(2093, 0.5, 'sine', 8, 0.12))]))
    save('buzz', seq_mix(0.4, [(0, tone(110, 0.38, 'square', 2.5, 0.28))]))
    save('boing', seq_mix(0.5, [(0, (np.sin(TWO_PI * (180 + 140 * np.exp(-np.arange(int(0.5 * SR), dtype=np.float32) / SR * 4) * np.sin(TWO_PI * 9 * np.arange(int(0.5 * SR), dtype=np.float32) / SR)) * np.arange(int(0.5 * SR), dtype=np.float32) / SR) * np.exp(-np.arange(int(0.5 * SR), dtype=np.float32) / SR * 6) * 0.45).astype(np.float32))]))
    # tape_stop pitch-down
    n = int(0.7 * SR); tt = np.arange(n, dtype=np.float32) / SR
    ph = TWO_PI * np.cumsum(330 * np.exp(-tt * 2.6)) / SR
    save('tape_stop', (np.sin(ph) * np.exp(-tt * 3.6) * 0.45 + noise_burst(0.7, 4, 500, 5000, 0.16, rng=r)).astype(np.float32))
    # ambience / crowd / crackle
    def crowd(dur, cheer=False):
        n = int(dur * SR); tt = np.arange(n, dtype=np.float32) / SR
        nz = r.standard_normal(n).astype(np.float32)
        mid = _fft_filter(nz, hp=250, lp=3200)
        # slow random swell via low-freq noise envelope
        lf = np.interp(np.linspace(0, 1, 40), np.linspace(0, 1, 40), r.uniform(0.55, 1.0, 40)).astype(np.float32)
        env = np.interp(np.arange(n), np.linspace(0, n - 1, 40), lf) * np.minimum(1.0, tt / 0.25) * np.minimum(1.0, (dur - tt) / (dur * 0.35))
        base = mid * env * 0.5
        # clap-ish texture
        clap = _fft_filter(r.standard_normal(n).astype(np.float32), hp=900, lp=4500)
        mod = (np.sin(TWO_PI * 3.1 * tt) * 0.5 + 0.5) ** 3 * np.minimum(1.0, tt / 0.4) * np.minimum(1.0, (dur - tt) / 1.2)
        w = base + clap * mod * (0.34 if cheer else 0.18)
        if cheer:
            for f in (620, 880, 1240):
                w += tone(f, dur, 'sine', 0.8, 0.03, attack=0.5, vib=2.0, vib_rate=0.8)[:n] if int(dur * SR) <= int(dur * SR) else 0
        return w.astype(np.float32)
    save('crowd_cheer', np.stack([crowd(5.0, True), crowd(5.0, True) * 0.96]))
    save('crowd_ambience', np.stack([crowd(6.0, False), crowd(6.0, False) * 0.97]) * 0.8)
    save('applause', np.stack([crowd(4.2, False), crowd(4.2, False) * 0.98]))
    # vinyl crackle loop (2.6s)
    n = int(2.6 * SR); w = r.standard_normal(n).astype(np.float32) * 0.012
    w = _fft_filter(w, hp=1200, lp=7000) * 0.7
    k = np.exp(-np.arange(450, dtype=np.float32) / 90.0)
    for j in r.integers(0, n - 500, size=70):
        w[j:j + 450] += k * r.uniform(-0.5, 0.5)
    save('vinyl_crackle', w.astype(np.float32))
    # radio static (1.8s)
    n = int(1.8 * SR); tt = np.arange(n, dtype=np.float32) / SR
    st = _fft_filter(r.standard_normal(n).astype(np.float32), hp=600, lp=6500) * (0.4 + 0.6 * np.abs(np.sin(TWO_PI * 1.4 * tt + 0.5 * np.sin(TWO_PI * 0.7 * tt)))) * 0.55
    save('radio_static', st.astype(np.float32))
    save('radio_jingle', seq_mix(1.4, [(0, tone(784, 0.16, 'square', 9, 0.24)), (0.12, tone(987.8, 0.16, 'square', 9, 0.24)), (0.24, tone(1174.7, 0.18, 'square', 9, 0.25)), (0.4, tone(1568, 0.8, 'square', 4, 0.26)), (0.4, tone(1046.5, 0.8, 'sine', 4, 0.22)), (0.4, tone(2093, 0.6, 'sine', 6, 0.12)), (0, drum('kick', 0.8, r)[:int(0.3 * SR)] * 0.4)]))
    # news / radio typing
    save('news', seq_mix(0.8, [(0, tone(660, 0.12, 'sine', 12, 0.34)), (0.08, noise_burst(0.05, 80, 1500, 6000, 0.3, rng=r)), (0.2, tone(880, 0.3, 'sine', 8, 0.36)), (0.3, drum('kick', 0.6, r)[:int(0.3 * SR)] * 0.35)]))
    # phone / success / fail? add a few more
    save('heartbeat', seq_mix(0.9, [(0, tone(70, 0.16, 'sine', 16, 0.55)), (0.22, tone(60, 0.2, 'sine', 12, 0.48)), (0.5, tone(70, 0.16, 'sine', 16, 0.5)), (0.72, tone(60, 0.2, 'sine', 12, 0.42))]))
    print('SFX written:', len(os.listdir(outdir)), 'files', flush=True)

def main():
    os.makedirs(BGM_DIR, exist_ok=True)
    os.makedirs(SFX_DIR, exist_ok=True)
    if '--sfx-only' not in args:
        metas = make_meta()
        assign_track_durations(metas)
        if TEST and '--all-tracks' not in args:
            metas = metas[:2]
        t0 = time.time()
        # write manifest TS
        if not TEST:
          with open(MANIFEST_TS, 'w', encoding='utf-8', newline='\n') as f:
            f.write('/* 自动生成：原创配乐曲目表（34 曲风 × 2 首，public/audio/bgm/*.wav） */\nexport interface BgmTrack { id: string; genre: string; genreName: string; title: string; file: string; duration: number; bpm: number; }\nexport const BGM_TRACKS: BgmTrack[] = ')
            f.write(json.dumps([{k: m[k] for k in ('id', 'genre', 'genreName', 'title', 'bpm')} | {'file': m['file'], 'duration': int(round(m['dur']))} for m in metas], ensure_ascii=False, indent=1))
            f.write(';\n')
        nproc = 8 if len(metas) > 8 else min(4, len(metas))
        if False:
            pass
        else:
            with Pool(nproc) as pool:
                done = 0
                for res in pool.imap_unordered(render_track, metas):
                    done += 1
                    if done % 6 == 0 or done == len(metas):
                        print(f'BGM {done}/{len(metas)} done ({res[0]} {res[1]//1048576}MB) elapsed {time.time()-t0:.0f}s', flush=True)
    if '--bgm-only' not in args:
        make_sfx(SFX_DIR)
    print('DONE', flush=True)

if __name__ == '__main__':
    main()
