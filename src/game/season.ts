/* 节日季 / 圣诞周系数（第 44–52 周为节日季，第 52 周为圣诞周；年初 1–3 周回落） */

export function holidaySeasonStrengthFor(week: number): number {
  if (week >= 44 && week <= 52) {
    const points: [number, number][] = [[44, 0.05], [45, 0.12], [46, 0.22], [47, 0.38], [48, 0.55], [49, 0.72], [50, 0.88], [51, 1.0], [52, 1.0]];
    for (let i = 0; i < points.length - 1; i++) {
      const [w0, v0] = points[i];
      const [w1, v1] = points[i + 1];
      if (week >= w0 && week <= w1) return v0 + (v1 - v0) * ((week - w0) / (w1 - w0));
    }
  }
  if (week === 1) return 0.12;
  if (week === 740) return 0;
  if (week === 2) return 0.05;
  return 0;
}

export function isHolidaySeason(week: number): boolean {
  return week >= 45 || week <= 1;
}

export function isChristmasWeek(week: number): boolean {
  return week >= 51;
}
