import React, { useState, useEffect } from 'react';
import { Target, Plus, Trash2, CheckCircle, TrendingUp } from 'lucide-react';
import Button from './Button';

const GoalsManager = () => {
  const [goals, setGoals] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState({
    type: 'complete_resources',
    target: 5,
    period: 'week',
  });

  useEffect(() => {
    loadGoals();
    // Check goals every time component loads
    checkGoalCompletion();
  }, []);

  const loadGoals = async () => {
    try {
      const allGoals = await window.electronAPI.getAllGoals();
      const goalsWithProgress = await Promise.all(
        allGoals.map(async (goal) => {
          const progress = await window.electronAPI.getGoalProgress(goal.id);
          return progress;
        })
      );
      setGoals(goalsWithProgress);
    } catch (error) {
      console.error('Error loading goals:', error);
    }
  };

  const checkGoalCompletion = async () => {
    try {
      const allGoals = await window.electronAPI.getAllGoals();
      for (const goal of allGoals) {
        if (goal.active && !goal.completed) {
          const progress = await window.electronAPI.getGoalProgress(goal.id);
          if (progress.current >= goal.target) {
            // Goal achieved!
            await window.electronAPI.updateGoal(goal.id, {
              completed: 1,
              end_date: new Date().toISOString(),
            });
            
            // Show notification
            await window.electronAPI.showNotification(
              '🎉 Goal Achieved!',
              `You've ${goal.type === 'add_resources' ? 'added' : 'completed'} ${goal.target} resources this ${goal.period}!`
            );
          }
        }
      }
      loadGoals();
    } catch (error) {
      console.error('Error checking goals:', error);
    }
  };

  const handleCreateGoal = async (e) => {
    e.preventDefault();
    try {
      await window.electronAPI.createGoal(formData.type, formData.target, formData.period);
      setShowCreateModal(false);
      setFormData({ type: 'complete_resources', target: 5, period: 'week' });
      loadGoals();
      
      // Show notification
      await window.electronAPI.showNotification(
        'Goal Created',
        `New goal: ${formData.type === 'add_resources' ? 'Add' : 'Complete'} ${formData.target} resources this ${formData.period}`
      );
    } catch (error) {
      console.error('Error creating goal:', error);
    }
  };

  const handleDeleteGoal = async (id) => {
    if (confirm('Are you sure you want to delete this goal?')) {
      try {
        await window.electronAPI.deleteGoal(id);
        loadGoals();
      } catch (error) {
        console.error('Error deleting goal:', error);
      }
    }
  };

  const getGoalTitle = (goal) => {
    const action = goal.type === 'add_resources' ? 'Add' : 'Complete';
    return `${action} ${goal.target} resources this ${goal.period}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-6 h-6 text-primary-500" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Learning Goals</h2>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4 mr-2" />
          New Goal
        </Button>
      </div>

      {/* Goals List */}
      <div className="space-y-4">
        {goals.length === 0 ? (
          <div className="card p-8 text-center">
            <Target className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              No goals set yet. Create your first learning goal!
            </p>
            <Button onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Goal
            </Button>
          </div>
        ) : (
          goals.map((goal) => (
            <div
              key={goal.id}
              className={`card p-6 ${
                goal.completed ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800' : ''
              }`}
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                      {getGoalTitle(goal)}
                    </h3>
                    {goal.completed && (
                      <CheckCircle className="w-5 h-5 text-green-500" />
                    )}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    Started: {new Date(goal.start_date).toLocaleDateString()}
                    {goal.end_date && ` • Completed: ${new Date(goal.end_date).toLocaleDateString()}`}
                  </p>
                </div>
                <button
                  onClick={() => handleDeleteGoal(goal.id)}
                  className="p-2 text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-700 dark:text-gray-300">
                    Progress: {goal.current} / {goal.target}
                  </span>
                  <span className="font-semibold text-primary-600 dark:text-primary-400">
                    {goal.progress}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      goal.completed
                        ? 'bg-green-500'
                        : 'bg-gradient-to-r from-primary-500 to-primary-600'
                    }`}
                    style={{ width: `${Math.min(goal.progress, 100)}%` }}
                  ></div>
                </div>
              </div>

              {goal.progress === 100 && !goal.completed && (
                <div className="mt-4 p-3 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                  <span className="text-sm text-green-700 dark:text-green-300 font-medium">
                    Goal achieved! Great job! 🎉
                  </span>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Create Goal Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              Create New Goal
            </h3>
            <form onSubmit={handleCreateGoal} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Goal Type
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  className="input"
                  required
                >
                  <option value="complete_resources">Complete Resources</option>
                  <option value="add_resources">Add New Resources</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Target Count
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={formData.target}
                  onChange={(e) => setFormData({ ...formData, target: parseInt(e.target.value) })}
                  className="input"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Time Period
                </label>
                <select
                  value={formData.period}
                  onChange={(e) => setFormData({ ...formData, period: e.target.value })}
                  className="input"
                  required
                >
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="quarter">This Quarter</option>
                </select>
              </div>

              <div className="flex gap-3 mt-6">
                <Button type="submit" className="flex-1">
                  Create Goal
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setShowCreateModal(false);
                    setFormData({ type: 'complete_resources', target: 5, period: 'week' });
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GoalsManager;
