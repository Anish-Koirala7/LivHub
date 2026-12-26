import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LineChart as ChartIcon } from 'lucide-react';
import GoalsManager from '../components/GoalsManager';
import { EmptyState, Page } from '../components/Page';
import { useApp } from '../context/AppContext';
import { CATEGORIES } from '../utils/categories';
import { parseDate, plural } from '../utils/format';

// Checked for colour-blind readers on both the light and dark card
const ADDED = '#c2742c';
const COMPLETED = '#1f977f';
const WEEKS = 12;

const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
const startOfWeek = (date) => addDays(date, -((date.getDay() + 6) % 7));
const short = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** Days in a row with something done. Today still counts as open. */
const streakOf = (counts) => {
  let day = new Date();
  if (!counts.has(dayKey(day))) day = addDays(day, -1);
  let streak = 0;
  while (counts.has(dayKey(day))) { streak++; day = addDays(day, -1); }
  return streak;
};

const Heatmap = ({ counts }) => {
  const weeks = 26;
  const first = addDays(startOfWeek(new Date()), -7 * (weeks - 1));
  const today = new Date();
  const level = (n) => (n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4);
  const shades = ['bg-gray-200 dark:bg-gray-700', 'bg-primary-200 dark:bg-primary-800', 'bg-primary-400 dark:bg-primary-600', 'bg-primary-600 dark:bg-primary-400', 'bg-primary-800 dark:bg-primary-200'];
  return (
    <div>
      <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label={`Activity over the last ${weeks} weeks`}>
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const day = addDays(first, i);
          if (day > today) return <span key={i} />;
          const count = counts.get(dayKey(day)) || 0;
          return <span key={i} title={`${short(day)}: ${count ? plural(count, 'activity').replace('activitys', 'activities') : 'nothing'}`} className={`h-3.5 rounded-[3px] ${shades[level(count)]}`} />;
        })}
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
        <span>{short(first)}</span>
        <span className="flex items-center gap-1">Less {shades.map((s) => <span key={s} className={`h-3 w-3 rounded-[3px] ${s}`} />)} More</span>
        <span>Today</span>
      </div>
    </div>
  );
};

const WeekTooltip = ({ active, payload, label }) => (active && payload?.length ? (
  <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm shadow-lift dark:border-gray-600 dark:bg-gray-800">
    <div className="mb-1 font-medium">Week of {label}</div>
    {payload.map((p) => (
      <div key={p.dataKey} className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: p.fill }} />{p.name}<span className="ml-auto pl-4 tabular-nums">{p.value}</span></div>
    ))}
  </div>
) : null);

const DashboardView = () => {
  const { version } = useApp();
  const [data, setData] = useState(null);

  useEffect(() => {
    Promise.all([window.electronAPI.getAllResources(), window.electronAPI.getActivity(), window.electronAPI.getNotes({})])
      .then(([resources, activity, notes]) => setData({ resources, counts: new Map(activity.map((a) => [a.day, a.count])), notes: notes.length }))
      .catch((error) => console.error('Error loading progress:', error));
  }, [version]);

  const weekly = useMemo(() => {
    if (!data) return [];
    const first = addDays(startOfWeek(new Date()), -7 * (WEEKS - 1));
    const weeks = Array.from({ length: WEEKS }, (_, i) => ({ week: short(addDays(first, i * 7)), added: 0, completed: 0 }));
    const put = (value, key) => {
      const date = parseDate(value);
      if (!date || date < first) return;
      const index = Math.round((startOfWeek(date) - first) / (7 * 86400000));
      if (weeks[index]) weeks[index][key]++;
    };
    data.resources.forEach((r) => { put(r.date_added, 'added'); put(r.date_completed, 'completed'); });
    return weeks;
  }, [data]);

  if (!data) return null;
  const { resources, counts } = data;
  if (!resources.length) {
    return <Page title="Progress"><EmptyState icon={ChartIcon} title="Nothing to show yet">Add resources and start learning. Your activity will appear here.</EmptyState></Page>;
  }

  const streak = streakOf(counts);
  const count = (status) => resources.filter((r) => r.status === status).length;
  const byCategory = CATEGORIES.map((c) => {
    const items = resources.filter((r) => r.category === c.id);
    return { ...c, total: items.length, done: items.filter((r) => r.status === 'completed').length };
  }).filter((c) => c.total);
  const biggest = Math.max(...byCategory.map((c) => c.total));

  return (
    <Page title="Progress">
      <dl className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[['Completed', count('completed')], ['In progress', count('in_progress')], ['Notes', data.notes], ['Current streak', plural(streak, 'day')]].map(([name, value]) => (
          <div key={name} className="card p-5"><dt className="hint">{name}</dt><dd className="mt-1 text-3xl font-bold">{value}</dd></div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="section-title mb-4">Your activity</h2>
          <Heatmap counts={counts} />
        </section>
        <GoalsManager />

        <section className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title">Added and completed each week</h2>
            <div className="flex gap-4 text-sm text-gray-600 dark:text-gray-300">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: ADDED }} />Added</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COMPLETED }} />Completed</span>
            </div>
          </div>
          <div className="h-56 text-xs text-gray-500 dark:text-gray-400">
            <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 224 }}>
              <BarChart data={weekly} barGap={2} margin={{ left: -24, right: 4, top: 4 }}>
                <CartesianGrid vertical={false} stroke="currentColor" strokeOpacity={0.18} />
                <XAxis dataKey="week" tick={{ fill: 'currentColor' }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
                <YAxis allowDecimals={false} tick={{ fill: 'currentColor' }} tickLine={false} axisLine={false} />
                <Tooltip content={<WeekTooltip />} cursor={{ fill: 'currentColor', fillOpacity: 0.08 }} />
                <Bar dataKey="added" name="Added" fill={ADDED} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
                <Bar dataKey="completed" name="Completed" fill={COMPLETED} radius={[4, 4, 0, 0]} maxBarSize={14} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="section-title mb-4">By category</h2>
          <ul className="space-y-4">
            {byCategory.map(({ id, label, icon: Icon, total, done }) => (
              <li key={id} title={`${label}: ${done} of ${total} completed`}>
                <div className="mb-1.5 flex items-center gap-2 text-sm"><Icon className="h-4 w-4 text-gray-500 dark:text-gray-400" /><span className="font-medium">{label}</span><span className="ml-auto tabular-nums text-gray-500 dark:text-gray-400">{done} of {total} completed</span></div>
                <div className="flex h-3 gap-0.5" style={{ width: `${Math.max(4, (total / biggest) * 100)}%` }}>
                  {done > 0 && <span className="rounded" style={{ flex: done, backgroundColor: COMPLETED }} />}
                  {total > done && <span className="rounded bg-gray-300 dark:bg-gray-600" style={{ flex: total - done }} />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
};

export default DashboardView;
