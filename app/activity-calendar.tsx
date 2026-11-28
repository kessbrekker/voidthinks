'use client';

import { useMemo, useState } from 'react';

export const localDayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const minutesLabel = (seconds: number) => seconds < 60 ? `${seconds} sn` : `${Math.floor(seconds / 3600)} sa ${Math.floor(seconds % 3600 / 60)} dk`;
const level = (seconds: number) => seconds <= 0 ? 0 : seconds < 1500 ? 1 : seconds < 3600 ? 2 : seconds < 7200 ? 3 : 4;

export default function ActivityCalendar({ days, total, sessions }: { days: Record<string, number>; total: number; sessions: number }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [range, setRange] = useState<16 | 53>(() => typeof window !== 'undefined' && matchMedia('(max-width:700px)').matches ? 16 : 53);
  const weeks = useMemo(() => {
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const monday = new Date(today); monday.setDate(today.getDate() - (today.getDay() + 6) % 7 - (range - 1) * 7);
    return Array.from({ length: range }, (_, week) => Array.from({ length: 7 }, (_, day) => {
      const date = new Date(monday); date.setDate(monday.getDate() + week * 7 + day);
      const key = localDayKey(date);
      return { date, key, future: date > today, seconds: Math.max(0, Math.floor(days[key] || 0)) };
    }));
  }, [days, range]);
  const active = Object.values(days).filter(seconds => seconds > 0).length;
  const current = selected || localDayKey(new Date());
  const currentDate = new Date(`${current}T12:00:00`);
  const longest = Object.entries(days).reduce((best, entry) => entry[1] > best[1] ? entry : best, ['', 0] as [string, number]);

  return <div className="activity-calendar">
    <div className="activity-summary"><div><b>{Math.floor(total / 3600)}<small> sa </small>{Math.floor(total % 3600 / 60)}<small> dk</small></b><span>toplam odak</span></div><div><b>{sessions}</b><span>tamamlanan seans</span></div><div><b>{active}</b><span>çalışılan gün</span></div></div>
    <div className="activity-toolbar"><span>Her küçük adım burada bir iz bırakır.</span><div role="group" aria-label="Çalışma takvimi aralığı"><button aria-pressed={range === 16} onClick={() => setRange(16)}>16 hafta</button><button aria-pressed={range === 53} onClick={() => setRange(53)}>1 yıl</button></div></div>
    <div className="activity-scroll" tabIndex={0} aria-label="Günlük çalışma takvimi; dar ekranda yatay kaydırılabilir"><div className="activity-chart" style={{ '--weeks': range } as React.CSSProperties}>
      <div className="activity-days"><span>Pzt</span><span>Çar</span><span>Cum</span></div>
      {weeks.map((week, index) => <div className="activity-week" key={week[0].key}><span className="activity-month">{(index === 0 && week[0].date.getDate() < 22) || week.some(day => day.date.getDate() === 1) ? week.find(day => day.date.getDate() === 1)?.date.toLocaleDateString('tr-TR', { month: 'short' }) || week[0].date.toLocaleDateString('tr-TR', { month: 'short' }) : ''}</span>{week.map(day => <button key={day.key} className={`activity-cell level-${level(day.seconds)} ${current === day.key ? 'day-selected' : ''} ${day.future ? 'future' : ''}`} disabled={day.future} aria-label={`${day.date.toLocaleDateString('tr-TR', { dateStyle: 'long' })}: ${minutesLabel(day.seconds)} çalışma`} aria-pressed={current === day.key} title={`${day.date.toLocaleDateString('tr-TR', { dateStyle: 'long' })} · ${minutesLabel(day.seconds)}`} onFocus={() => setSelected(day.key)} onClick={() => setSelected(day.key)}/>)}</div>)}
    </div></div>
    <div className="activity-legend"><span>Az</span>{[0,1,2,3,4].map(value => <i key={value} className={`level-${value}`} title={['Çalışma yok','25 dakikadan az','25–59 dakika','1–2 saat','2 saat ve üzeri'][value]}/>)}<span>Çok</span></div>
    <div className="activity-selected" aria-live="polite"><span>{currentDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}</span><b>{minutesLabel(Math.floor(days[current] || 0))} <small>odak süresi</small></b></div>
    {longest[1] > 0 ? <p className="activity-note">En uzun günün: {new Date(`${longest[0]}T12:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} · {minutesLabel(Math.floor(longest[1]))}. Yalnızca gerçek çalışma sürelerin gösterilir.</p> : <p className="activity-note">İlk seansını başlattığında takvimin renklenmeye başlayacak. Kısmi seanslar da kaydedilir.</p>}
  </div>;
}
