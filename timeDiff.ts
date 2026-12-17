export interface TimeBreakdown {
  Years: number;
  Months: number;
  Days: number;
  Hours: number;
  Minutes: number;
  Seconds: number;
}

export function computeTimeDiff(start: Date, now: Date): TimeBreakdown {
  if (Number.isNaN(start.getTime()) || now < start) {
    return { Years: 0, Months: 0, Days: 0, Hours: 0, Minutes: 0, Seconds: 0 };
  }

  let y = now.getFullYear() - start.getFullYear();
  let m = now.getMonth() - start.getMonth();
  let anchor = new Date(start);
  anchor.setFullYear(start.getFullYear() + y);
  anchor.setMonth(start.getMonth() + m);

  if (anchor > now) {
    m -= 1;
    anchor = new Date(start);
    anchor.setFullYear(start.getFullYear() + y);
    anchor.setMonth(start.getMonth() + m);
  }
  if (m < 0) {
    y -= 1;
    m += 12;
  }

  let s = Math.floor((now.getTime() - anchor.getTime()) / 1000);
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const mi = Math.floor(s / 60);
  s -= mi * 60;

  return { Years: y, Months: m, Days: d, Hours: h, Minutes: mi, Seconds: s };
}

export function computeTotalDays(start: Date, now: Date): number {
  if (Number.isNaN(start.getTime()) || now < start) return 0;
  return Math.max(0, Math.floor((now.getTime() - start.getTime()) / 86400000));
}
