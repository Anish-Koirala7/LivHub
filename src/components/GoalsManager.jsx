import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Plus, Trash2 } from 'lucide-react';
import Modal from './Modal';
import { useApp } from '../context/AppContext';
import { formatDate, parseDate, plural } from '../utils/format';

const PERIODS = { week: 'in a week', month: 'in a month', quarter: 'in three months' };
const titleOf = (goal) => `${goal.type === 'add_resources' ? 'Add' : 'Complete'} ${plural(goal.target, 'resource')} ${PERIODS[goal.period] || ''}`;

const GoalForm = ({ onClose, onSaved }) => {
  const [form, setForm] = useState({ type: 'complete_resources', target: 5, period: 'week' });
  return (
    <Modal
      title="New goal"
      size="max-w-md"
      onClose={onClose}
      footer={(
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            disabled={!(form.target >= 1)}
            onClick={async () => { await window.electronAPI.createGoal(form.type, form.target, form.period); onSaved(); onClose(); }}
          >
            Set goal
          </button>
        </>
      )}
    >
      <div className="grid grid-cols-[1fr_6rem] gap-4">
        <div><label className="label" htmlFor="g-type">I want to</label><select id="g-type" className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="complete_resources">Complete resources</option><option value="add_resources">Add resources</option></select></div>
        <div><label className="label" htmlFor="g-target">How many</label><input id="g-target" type="number" min="1" max="999" className="input" value={form.target || ''} onChange={(e) => setForm({ ...form, target: Math.floor(Number(e.target.value)) })} /></div>
        <div className="col-span-2"><label className="label" htmlFor="g-period">Starting today, within</label><select id="g-period" className="input" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}><option value="week">A week</option><option value="month">A month</option><option value="quarter">Three months</option></select></div>
      </div>
    </Modal>
  );
};

const GoalsManager = () => {
  const { version, confirm } = useApp();
  const [goals, setGoals] = useState([]);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    const all = await Promise.all((await window.electronAPI.getAllGoals()).map((g) => window.electronAPI.getGoalProgress(g.id)));
    for (const goal of all) {
      if (!goal.completed && goal.current >= goal.target) {
        goal.completed = 1;
        goal.end_date = new Date().toISOString();
        await window.electronAPI.updateGoal(goal.id, { completed: 1, end_date: goal.end_date });
        window.electronAPI.showNotification('Goal reached', titleOf(goal));
      }
    }
    setGoals(all);
  }, []);
  useEffect(() => { load().catch((error) => console.error('Error loading goals:', error)); }, [load, version]);

  const status = (goal) => {
    if (goal.completed) return `Reached${goal.end_date ? ` ${formatDate(goal.end_date)}` : ''}`;
    if (goal.ended) return `Ended ${formatDate(goal.deadline)}`;
    const days = Math.ceil((parseDate(goal.deadline) - Date.now()) / 86400000);
    return days <= 1 ? 'Last day' : `${days} days left`;
  };

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="section-title">Goals</h2>
        <button className="btn-quiet -mr-2" onClick={() => setCreating(true)}><Plus className="h-4 w-4" />New goal</button>
      </div>
      {goals.length === 0 && <p className="hint">Set a small target, like completing two resources this week.</p>}
      <ul className="space-y-4">
        {goals.map((goal) => (
          <li key={goal.id} className={goal.ended && !goal.completed ? 'opacity-60' : ''}>
            <div className="flex items-center gap-2 text-sm">
              {goal.completed ? <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-primary-600 dark:text-primary-400" /> : null}
              <span className="font-medium">{titleOf(goal)}</span>
              <span className="ml-auto whitespace-nowrap text-gray-500 dark:text-gray-400"><span className="tabular-nums">{goal.current} of {goal.target}</span> · {status(goal)}</span>
              <button
                className="icon-button !p-1.5"
                aria-label={`Delete goal: ${titleOf(goal)}`}
                onClick={async () => {
                  if (await confirm({ title: 'Delete this goal?', message: titleOf(goal), action: 'Delete' })) { await window.electronAPI.deleteGoal(goal.id); load(); }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-gray-200 dark:bg-gray-700"><div className="h-full rounded-full bg-primary-500" style={{ width: `${goal.completed ? 100 : goal.progress}%` }} /></div>
          </li>
        ))}
      </ul>
      {creating && <GoalForm onClose={() => setCreating(false)} onSaved={load} />}
    </section>
  );
};

export default GoalsManager;
