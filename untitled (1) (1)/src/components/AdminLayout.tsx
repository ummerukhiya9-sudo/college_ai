import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Building2,
  FileSearch,
  FileText,
  HelpCircle,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from './BrandMark';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/assistant', label: 'AI Assistant', icon: MessageSquare, end: false },
  { to: '/admin/students', label: 'Students', icon: Users, end: false },
  { to: '/admin/departments', label: 'Departments', icon: Building2, end: false },
  { to: '/admin/documents', label: 'Documents', icon: FileText, end: false },
  { to: '/admin/explorer', label: 'Source Explorer', icon: FileSearch, end: false },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone, end: false },
  { to: '/admin/queries', label: 'Query History', icon: History, end: false },
  { to: '/admin/unanswered', label: 'Unanswered Questions', icon: HelpCircle, end: false },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/admin': 'Administration Overview',
  '/admin/students': 'Student Context & Activity',
  '/admin/departments': 'Academic Departments',
  '/admin/documents': 'Document Management',
  '/admin/explorer': 'Document Source Explorer',
  '/admin/announcements': 'Institutional Announcements',
  '/admin/queries': 'Student Query History',
  '/admin/unanswered': 'Unanswered Questions & Knowledge Gaps',
  '/admin/analytics': 'RAG & Query Analytics',
  '/admin/settings': 'RAG Pipeline & Security Settings',
};

function AdminAuthGate() {
  const { needsSetup, usesEnvPasscode, login, setupAdmin } = useAuth();
  const [name, setName] = useState('Academic Registrar');
  const [email, setEmail] = useState('admin@campusconnect.edu');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (needsSetup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    const res = needsSetup
      ? await setupAdmin(name, email, password)
      : await login(email, password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-8">
        <div className="flex items-center justify-between mb-6">
          <Link to="/" className="hover:opacity-90 transition-opacity">
            <BrandMark />
          </Link>
          <span className="text-xs font-medium text-[#5A6B82]">Admin Console</span>
        </div>

        <div className="mb-6">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#2467C8]/10 text-[#2467C8] mb-3">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#142B4A]">
            {needsSetup ? 'Claim Administrator Account' : 'Administrator Sign In'}
          </h1>
          <p className="text-sm text-[#5A6B82] mt-1">
            {needsSetup
              ? 'Create the primary university administrator credential to manage official documents, versions, and knowledge gaps.'
              : usesEnvPasscode
                ? 'Enter the configured institutional administrator passcode to unlock document management and analytics.'
                : 'Sign in with your university administrator credentials.'}
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div>
              <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
                Administrator Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2467C8]/30 focus:border-[#2467C8]"
                placeholder="Dr. Sunita Krishnan"
              />
            </div>
          )}

          {!usesEnvPasscode && (
            <div>
              <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
                Institutional Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2467C8]/30 focus:border-[#2467C8]"
                placeholder="admin@campusconnect.edu"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
              {usesEnvPasscode ? 'Administrator Passcode' : 'Password'}
            </label>
            <input
              type="password"
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2467C8]/30 focus:border-[#2467C8]"
              placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter password'}
            />
          </div>

          {needsSetup && (
            <div>
              <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2467C8]/30 focus:border-[#2467C8]"
                placeholder="Re-enter password"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-[#2467C8] hover:bg-[#1d56a8] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {submitting
              ? 'Verifying...'
              : needsSetup
                ? 'Initialize Admin Account'
                : 'Sign In to Admin Console'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-[#5A6B82]">
          <Link to="/" className="hover:text-[#2467C8] font-medium">
            Back to Homepage
          </Link>
          <Link to="/assistant" className="hover:text-[#2467C8] font-medium">
            Open Student AI Assistant
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AdminLayout() {
  const { user, loading, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F3F6FA] flex items-center justify-center text-sm text-[#5A6B82]">
        Verifying administrator session...
      </div>
    );
  }

  if (!user) {
    return <AdminAuthGate />;
  }

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'Administration Console';

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-[#142B4A]/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed Left Vertical Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#142B4A] text-white flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <Link to="/" className="hover:opacity-90 transition-opacity">
            <BrandMark light />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-md text-slate-300 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-[#2467C8] text-white'
                      : 'text-slate-300 hover:bg-white/8 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 shrink-0">
          <div className="flex items-center gap-3 mb-3">
            <img
              src="/src/assets/images/avatar_registrar_1796302467793.jpg"
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-slate-300 truncate">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-white/8 hover:bg-white/15 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#202B3C] hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#5A6B82] hidden sm:inline">CampusConnect AI</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-[#142B4A] truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Open Student Chat
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
