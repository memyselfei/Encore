/* r1026：年代媒介写实门禁——MV / 流媒体 / 脏标按真实行业时间线开放，玩家、对手、本地乐坛共用同一套规则。
 * 跑法：node scripts/quicktest-run.mjs r1026test
 */
import {
  streamingAvailable, mvAvailableTiers, clampMvTier, mvBlocker, explicitAllowedLevels, normalizeExplicitLevel,
  STREAMING_FROM_YEAR, MV_CLIP_FROM_YEAR, MV_STANDARD_FROM_YEAR, MTV_MV_FROM_YEAR, LYRIC_VIDEO_FROM_YEAR,
  EXPLICIT_STICKER_FROM_YEAR, EXPLICIT_STANDARD_YEAR,
} from '../src/game/mediaera';

let fails = 0, oks = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (cond) oks++; else fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`);
};

/* 1) 流媒体：2013 前不存在音频/视频流媒体结算。 */
for (const y of [1958, 1975, 1985, 2000, 2012]) {
  check(`${y} 不可上架流媒体`, streamingAvailable(y) === false, { year: y });
}
for (const y of [2013, 2018, 2026]) {
  check(`${y} 可上架流媒体`, streamingAvailable(y) === true, { year: y });
}
check('流媒体锚点 = 2013', STREAMING_FROM_YEAR === 2013);

/* 2) MV 档位：1965 前无 MV；1965–1974 仅 1 档；1975–1980 1–2 档；1981 MTV 后 1–4 档全开放。 */
check('1964 及以前无 MV 档位', mvAvailableTiers(1958).length === 0 && mvAvailableTiers(1964).length === 0);
check('1965–1974 仅 1 档 DIY 宣传短片', mvAvailableTiers(1965).join() === '1' && mvAvailableTiers(1974).join() === '1');
check('1975–1980 1–2 档标准 promo clip', mvAvailableTiers(1975).join() === '1,2' && mvAvailableTiers(1980).join() === '1,2');
check('1981+ 1–4 档全开放', mvAvailableTiers(1981).join() === '1,2,3,4' && mvAvailableTiers(2000).join() === '1,2,3,4');
check('MV 锚点：1965 / 1975 / 1981', MV_CLIP_FROM_YEAR === 1965 && MV_STANDARD_FROM_YEAR === 1975 && MTV_MV_FROM_YEAR === 1981);

/* 3) 档位裁剪：超出当年上限的档位被压到允许的最高档；无 MV 年代返回 null。 */
check('1965 选 4 档 → 压到 1 档', clampMvTier(1965, 4) === 1);
check('1975 选 4 档 → 压到 2 档', clampMvTier(1975, 4) === 2);
check('1981 选 4 档 → 保留 4 档', clampMvTier(1981, 4) === 4);
check('1958 不可拍 MV → null', clampMvTier(1958, 3) === null);
check('1965 档位取整兜底为 1', clampMvTier(1965, 0) === 1);

/* 4) 拦截原因：歌词版先导 2005 前不存在；1965 前正式 MV 被拦截。 */
check('2004 歌词版先导被拦截', mvBlocker(2004, 'lyric') !== null);
check('2005 歌词版先导放行', mvBlocker(2005, 'lyric') === null);
check('1960 正式 MV 被拦截', mvBlocker(1960, 'official') !== null);
check('1965 正式 MV 放行', mvBlocker(1965, 'official') === null);
check('歌词版锚点 = 2005', LYRIC_VIDEO_FROM_YEAR === 2005);

/* 5) 脏标：1985 前一律 clean；1985–1989 仅 clean/explicit；1990+ 开放双版本。 */
check('1980 仅洁净版', explicitAllowedLevels(1980).join() === 'clean');
check('1987 洁净/脏标单版本（无双版本）', explicitAllowedLevels(1987).join() === 'clean,explicit');
check('1990 三档全开放', explicitAllowedLevels(1990).join() === 'clean,explicit,both');
check('脏标锚点：1985 / 1990', EXPLICIT_STICKER_FROM_YEAR === 1985 && EXPLICIT_STANDARD_YEAR === 1990);

/* 6) 归一化：被年代门禁排除的级别回落 clean；合规级别保留。 */
check('1980 explicit → clean', normalizeExplicitLevel('explicit', 1980) === 'clean');
check('1987 both → clean（双版本不在允许集）', normalizeExplicitLevel('both', 1987) === 'clean');
check('1990 explicit 保留', normalizeExplicitLevel('explicit', 1990) === 'explicit');
check('2026 both 保留', normalizeExplicitLevel('both', 2026) === 'both');
check('缺省 → clean', normalizeExplicitLevel(undefined, 2000) === 'clean');

console.log(`\n==== r1026 年代媒介门禁结果：${oks} PASS / ${fails} FAIL ====`);
if (fails > 0) process.exit(1);
