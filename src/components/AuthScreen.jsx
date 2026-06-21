import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { Terminal, Lock, User, CheckCircle, AlertCircle, Loader, Mail, Eye, EyeOff } from 'lucide-react';

export default function AuthScreen({ mode, onAuthSuccess }) {
  const navigate = useNavigate();
  const isLogin = mode === 'login';
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteEmail = params.get('inviteEmail');
    if (inviteEmail) {
      setEmail(inviteEmail);
    }
  }, [mode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isLogin) {
      if (!email || !password) {
        setError('Please fill in all fields');
        return;
      }
    } else {
      if (!username || !email || !password) {
        setError('Please fill in all fields');
        return;
      }
    }

    if (!isLogin && password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      if (isLogin) {
        const data = await api.login(email, password);
        onAuthSuccess(data.user);
      } else {
        const data = await api.signup(username, password, email);
        onAuthSuccess(data.user);
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative h-screen w-screen flex items-center justify-center md:justify-end md:pr-[12%] bg-[#070913] p-4 overflow-x-hidden overflow-y-auto">
      {/* Background Image */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-transform duration-[15000ms] hover:scale-102"
        style={{ backgroundImage: "url('/bg-login.jpg')" }}
      />
      {/* Subtle overlay to keep inputs highly readable */}
      <div className="absolute inset-0 bg-slate-950/20 backdrop-blur-[0.5px]" />

      <div className="w-full max-w-lg z-10 animate-slide-up flex flex-col items-center pt-4 pb-12 relative -top-6">
        {/* Centered Logo & Branding */}
        <div className="flex items-center gap-3.5 bg-slate-950/60 backdrop-blur-md px-6 py-4 rounded-3xl border border-slate-800/50 shadow-2xl mb-5">
          <div className="flex items-center justify-center border-[2.5px] border-white rounded-[12px] px-4 py-2 text-[13px] font-black tracking-widest text-white leading-none select-none h-9">
            MVP
          </div>
          <div className="text-left">
            <h1 className="text-xl font-black tracking-tight text-white flex items-center gap-1.5 leading-none">
              MVP Apps <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 to-indigo-400 font-extrabold text-sm px-2 py-0.5 rounded bg-violet-500/10 border border-violet-500/20">IDE</span>
            </h1>
            <p className="text-[9px] text-slate-455 font-bold uppercase tracking-wider mt-1.5">AI-Powered Cloud Workspace</p>
          </div>
        </div>


        {/* Centered Glassmorphic Form Card */}
        <div className="w-full bg-[#0d0d1e]/60 backdrop-blur-xl rounded-[32px] p-8 border border-slate-850/50 shadow-2xl relative overflow-hidden">
          {/* Top highlight glow line */}
          <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />

          <h2 className="text-xl font-bold text-white mb-1">
            {isLogin ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p className="text-slate-400 text-sm mb-6">
            {isLogin ? 'Sign in to access your projects' : 'Get started by creating your developer profile'}
          </p>

          {error && (
            <div className="flex items-center gap-2 px-4 py-3 mb-5 text-sm bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="animate-slide-up">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Username</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                    <User className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="enter username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-slate-950/70 border border-slate-800/60 rounded-2xl text-sm text-slate-105 placeholder-slate-600 focus:outline-none focus:border-violet-500/80 transition-all font-medium"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Email</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  <Mail className="w-4 h-4" />
                </span>
                <input
                  type="email"
                  placeholder="enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 bg-slate-950/70 border border-slate-800/60 rounded-2xl text-sm text-slate-105 placeholder-slate-600 focus:outline-none focus:border-violet-500/80 transition-all font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                  <Lock className="w-4 h-4" />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-11 pr-10 py-3 bg-slate-950/70 border border-slate-800/60 rounded-2xl text-sm text-slate-105 placeholder-slate-600 focus:outline-none focus:border-violet-500/80 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!isLogin && (
              <div className="animate-slide-up">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Confirm Password</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                    <Lock className="w-4 h-4" />
                  </span>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-11 pr-10 py-3 bg-slate-950/70 border border-slate-800/60 rounded-2xl text-sm text-slate-105 placeholder-slate-600 focus:outline-none focus:border-violet-500/80 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-6 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-2xl font-semibold shadow-lg shadow-violet-900/30 hover:shadow-violet-900/50 hover:shadow-lg transition-all active:scale-[0.98] duration-300 mt-6 flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none"
            >
              {loading ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <span>{isLogin ? 'Sign In' : 'Create Account'}</span>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => {
                navigate(isLogin ? '/signup' : '/login');
                setError('');
                setUsername('');
                setEmail('');
                setPassword('');
                setConfirmPassword('');
                setShowPassword(false);
                setShowConfirmPassword(false);
              }}
              className="text-xs font-semibold text-violet-400 hover:text-violet-300 transition-colors uppercase tracking-wider"
            >
              {isLogin ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
