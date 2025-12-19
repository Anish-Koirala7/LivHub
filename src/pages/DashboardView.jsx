import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart,
  Line,
  PieChart,
  Pie,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { ArrowLeft, TrendingUp, BookOpen, CheckCircle, Clock, Calendar } from 'lucide-react';
import Button from '../components/Button';

const DashboardView = () => {
  const navigate = useNavigate();
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30'); // days
  const [stats, setStats] = useState({
    total: 0,
    inProgress: 0,
    completed: 0,
    wantToStart: 0,
  });

  const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#3b82f6'];

  // Handle Esc to go back to feed
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        navigate('/');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate]);

  useEffect(() => {
    loadData();
  }, [dateRange]);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await window.electronAPI.getAllResources();
      setResources(data || []);
      calculateStats(data || []);
    } catch (error) {
      console.error('Error loading data:', error);
    }
    setLoading(false);
  };

  const calculateStats = (data) => {
    const stats = {
      total: data.length,
      wantToStart: data.filter((r) => r.status === 'want_to_start').length,
      inProgress: data.filter((r) => r.status === 'in_progress').length,
      completed: data.filter((r) => r.status === 'completed').length,
    };
    setStats(stats);
  };

  // Prepare data for charts
  const getResourcesOverTime = () => {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - parseInt(dateRange));

    const filtered = resources.filter((r) => {
      const date = new Date(r.date_added);
      return date >= cutoffDate;
    });

    // Group by date
    const grouped = {};
    filtered.forEach((r) => {
      const date = new Date(r.date_added).toLocaleDateString();
      if (!grouped[date]) {
        grouped[date] = { date, added: 0, completed: 0 };
      }
      grouped[date].added++;
    });

    // Add completed resources
    resources.forEach((r) => {
      if (r.date_completed) {
        const date = new Date(r.date_completed);
        if (date >= cutoffDate) {
          const dateStr = date.toLocaleDateString();
          if (!grouped[dateStr]) {
            grouped[dateStr] = { date: dateStr, added: 0, completed: 0 };
          }
          grouped[dateStr].completed++;
        }
      }
    });

    return Object.values(grouped).sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  const getCategoryDistribution = () => {
    const categories = {};
    resources.forEach((r) => {
      const cat = r.category || 'Uncategorized';
      categories[cat] = (categories[cat] || 0) + 1;
    });

    return Object.entries(categories).map(([name, value]) => ({ name, value }));
  };

  const getProgressByCategory = () => {
    const categories = {};
    resources.forEach((r) => {
      const cat = r.category || 'Uncategorized';
      if (!categories[cat]) {
        categories[cat] = { category: cat, total: 0, completed: 0 };
      }
      categories[cat].total++;
      if (r.status === 'completed') {
        categories[cat].completed++;
      }
    });

    return Object.values(categories).map((c) => ({
      ...c,
      percentage: c.total > 0 ? Math.round((c.completed / c.total) * 100) : 0,
    }));
  };

  const getActivityHeatmap = () => {
    const heatmap = {};
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 90);

    resources.forEach((r) => {
      const date = new Date(r.date_added);
      if (date >= cutoffDate) {
        const dateStr = date.toISOString().split('T')[0];
        heatmap[dateStr] = (heatmap[dateStr] || 0) + 1;
      }
    });

    return Object.entries(heatmap).map(([date, count]) => ({ date, count }));
  };

  const calculateStreak = () => {
    if (resources.length === 0) return 0;

    const dates = [...new Set(resources.map((r) => new Date(r.date_added).toDateString()))].sort(
      (a, b) => new Date(b) - new Date(a)
    );

    let streak = 0;
    let currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);

    for (const dateStr of dates) {
      const date = new Date(dateStr);
      const diff = Math.floor((currentDate - date) / (1000 * 60 * 60 * 24));

      if (diff === streak || (streak === 0 && diff === 0)) {
        streak++;
        currentDate = date;
      } else {
        break;
      }
    }

    return streak;
  };

  const timelineData = getResourcesOverTime();
  const categoryData = getCategoryDistribution();
  const progressData = getProgressByCategory();
  const streak = calculateStreak();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" onClick={() => navigate('/')}>
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Dashboard</h1>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Your learning analytics and insights
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-gray-600 dark:text-gray-400">Date Range:</label>
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="input text-sm"
              >
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
                <option value="365">Last year</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Total Resources</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-2">
                  {stats.total}
                </p>
              </div>
              <BookOpen className="w-12 h-12 text-primary-500 opacity-20" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">In Progress</p>
                <p className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-2">
                  {stats.inProgress}
                </p>
              </div>
              <Clock className="w-12 h-12 text-blue-500 opacity-20" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Completed</p>
                <p className="text-3xl font-bold text-green-600 dark:text-green-400 mt-2">
                  {stats.completed}
                </p>
              </div>
              <CheckCircle className="w-12 h-12 text-green-500 opacity-20" />
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Current Streak</p>
                <p className="text-3xl font-bold text-orange-600 dark:text-orange-400 mt-2">
                  {streak} days
                </p>
              </div>
              <TrendingUp className="w-12 h-12 text-orange-500 opacity-20" />
            </div>
          </div>
        </div>

        {/* Charts Row 1 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Resources Over Time */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
              Resources Over Time
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis
                  dataKey="date"
                  stroke="#9ca3af"
                  style={{ fontSize: '12px' }}
                />
                <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#f3f4f6',
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="added"
                  stroke="#6366f1"
                  strokeWidth={2}
                  name="Added"
                />
                <Line
                  type="monotone"
                  dataKey="completed"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="Completed"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Category Distribution */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
              Category Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={categoryData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {categoryData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#f3f4f6',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Charts Row 2 */}
        <div className="grid grid-cols-1 gap-6">
          {/* Completion Rate by Category */}
          <div className="card p-6">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
              Completion Rate by Category
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={progressData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                <XAxis
                  dataKey="category"
                  stroke="#9ca3af"
                  style={{ fontSize: '12px' }}
                />
                <YAxis stroke="#9ca3af" style={{ fontSize: '12px' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: 'none',
                    borderRadius: '8px',
                    color: '#f3f4f6',
                  }}
                />
                <Legend />
                <Bar dataKey="completed" fill="#10b981" name="Completed" />
                <Bar dataKey="total" fill="#6366f1" name="Total" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card p-6 mt-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Recent Activity
          </h3>
          <div className="space-y-2">
            {resources
              .slice()
              .sort((a, b) => new Date(b.date_modified) - new Date(a.date_modified))
              .slice(0, 10)
              .map((resource) => (
                <div
                  key={resource.id}
                  className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer"
                  onClick={() => navigate(`/resource/${resource.id}`)}
                >
                  <div>
                    <p className="font-medium text-gray-900 dark:text-gray-100">{resource.title}</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {resource.category} • {resource.status.replace('_', ' ')}
                    </p>
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-500">
                    {new Date(resource.date_modified).toLocaleDateString()}
                  </p>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardView;
