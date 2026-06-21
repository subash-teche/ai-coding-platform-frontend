import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import CustomModal from './CustomModal';
import {
  Code,
  Terminal,
  Globe,
  Plus,
  Search,
  Trash2,
  LogOut,
  Folder,
  ArrowRight,
  Filter,
  Calendar,
  Clock,
  Layers,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Users,
  UserPlus
} from 'lucide-react';

export default function Dashboard({ user, onLogout }) {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Pagination & Dropdown states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Members Modal state
  const [selectedProjectForMembers, setSelectedProjectForMembers] = useState(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteError, setInviteError] = useState('');
  const [inviteSuccess, setInviteSuccess] = useState('');

  const openMembersModal = (project) => {
    setSelectedProjectForMembers(project);
    setInviteEmail('');
    setInviteError('');
    setInviteSuccess('');
  };

  const handleInviteMember = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;

    setInviteLoading(true);
    setInviteError('');
    setInviteSuccess('');

    try {
      const data = await api.inviteMember(selectedProjectForMembers._id, inviteEmail.trim());
      setProjects(prev => prev.map(p => p._id === data.project._id ? data.project : p));
      setSelectedProjectForMembers(data.project);
      setInviteSuccess(data.message || 'Invitation sent successfully!');
      setInviteEmail('');
    } catch (err) {
      console.error(err);
      setInviteError(err.message || 'Failed to send invitation.');
    } finally {
      setInviteLoading(false);
    }
  };

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Project creation modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectType, setNewProjectType] = useState('javascript');
  const [creating, setCreating] = useState(false);

  // Custom modal alert/confirm state
  const [customModal, setCustomModal] = useState({
    show: false,
    title: '',
    message: '',
    type: 'alert',
    confirmText: 'OK',
    cancelText: 'Cancel',
    confirmColor: '',
    onConfirm: null
  });

  const showAlert = ({ title, message, type = 'alert' }) => {
    setCustomModal({
      show: true,
      title,
      message,
      type,
      confirmText: 'OK',
      cancelText: '',
      onConfirm: null
    });
  };

  const showConfirm = ({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', confirmColor = '', onConfirm }) => {
    setCustomModal({
      show: true,
      title,
      message,
      type: 'confirm',
      confirmText,
      cancelText,
      confirmColor,
      onConfirm
    });
  };

  const closeCustomModal = () => {
    setCustomModal(prev => ({ ...prev, show: false }));
  };

  const hasFetched = useRef(false);
  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const data = await api.getProjects();
      setProjects(data);
    } catch (err) {
      console.error(err);
      setError('Could not fetch projects.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    setCreating(true);
    try {
      const newProj = await api.createProject(newProjectName.trim(), newProjectType);
      setIsModalOpen(false);
      setNewProjectName('');

      // Open the newly created project immediately
      navigate(`/workspace/${newProj._id}`);
    } catch (err) {
      console.error(err);
      showAlert({
        title: 'Project Creation Failed',
        message: err.message || 'Failed to create project.',
        type: 'error'
      });
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProject = (projectId, e) => {
    e.stopPropagation(); // Avoid opening the project
    showConfirm({
      title: 'Delete Project',
      message: 'Are you sure you want to delete this project? All files and chat logs will be lost permanently.',
      confirmText: 'Delete',
      confirmColor: 'bg-gradient-to-tr from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white shadow-lg shadow-rose-950/20 border border-rose-500/20',
      onConfirm: async () => {
        closeCustomModal();
        try {
          await api.deleteProject(projectId);
          setProjects(prev => prev.filter(p => p._id !== projectId));
        } catch (err) {
          console.error(err);
          showAlert({
            title: 'Deletion Failed',
            message: 'Failed to delete project.',
            type: 'error'
          });
        }
      }
    });
  };

  const openCreateModal = (type) => {
    setNewProjectType(type);
    setIsModalOpen(true);
  };

  // Filter & search calculations
  const filteredProjects = projects.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filterType === 'all' || p.type === filterType;
    return matchesSearch && matchesFilter;
  });

  const getWorkspaceStats = (type) => {
    return projects.filter(p => p.type === type).length;
  };

  // Format date like "19th Jan 2026, 01:34 AM"
  const formatOrdinalDate = (dateStr) => {
    if (!dateStr) return '—';
    const date = new Date(dateStr);
    const day = date.getDate();
    const suffix = ['th', 'st', 'nd', 'rd'][
      day % 10 > 3 || Math.floor(day / 10) === 1 ? 0 : day % 10
    ];
    const month = date.toLocaleString('en-US', { month: 'short' });
    const year = date.getFullYear();
    const time = date.toLocaleString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${day}${suffix} ${month} ${year}, ${time}`;
  };

  // Pagination calculations
  const indexOfLastProject = currentPage * itemsPerPage;
  const indexOfFirstProject = indexOfLastProject - itemsPerPage;
  const currentProjects = filteredProjects.slice(indexOfFirstProject, indexOfLastProject);
  const totalPages = Math.ceil(filteredProjects.length / itemsPerPage);

  return (
    <div className="h-screen w-screen bg-[#070913] text-slate-100 flex flex-col relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-violet-600/5 blur-[150px] pointer-events-none"></div>
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-indigo-600/5 blur-[150px] pointer-events-none"></div>

      {/* Header */}
      <header className="border-b border-slate-900/80 bg-slate-950/20 backdrop-blur-md px-8 py-4 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="p-1 bg-slate-900/40 rounded-xl border border-slate-800/50 shadow-lg">
            <img src="/mvp-logo.png" alt="MVP Logo" className="w-7 h-7 object-contain" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight text-white">MVP Apps</h1>
            <p className="text-[10px] text-slate-500 font-bold tracking-wider">DEV CONSOLE</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-slate-900/40 border border-slate-800/60 py-1.5 px-4 rounded-full text-sm">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-400">Welcome,</span>
            <span className="font-semibold text-white">{user.username}</span>
          </div>

          <button
            onClick={onLogout}
            className="flex items-center gap-2 py-2 px-4 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500/20 active:scale-95 transition-all text-xs font-semibold uppercase tracking-wider"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-8 py-10 z-10 overflow-y-auto">
        {/* Workspace Selection Cards */}
        <section className="mb-14">
          <h2 className="text-xl font-bold tracking-tight mb-2 text-white">Create New Workspace</h2>
          <p className="text-sm text-slate-400 mb-6">Choose your sandboxed environment to start a new coding session.</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* JavaScript Workspace Card */}
            <div
              onClick={() => openCreateModal('javascript')}
              className="group cursor-pointer glass-panel border border-slate-800/80 hover:border-yellow-500/50 hover:shadow-[0_0_20px_rgba(234,179,8,0.1)] rounded-3xl p-6 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[220px]"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-yellow-500/5 rounded-full blur-2xl group-hover:bg-yellow-500/10 transition-colors"></div>
              <div>
                <div className="w-12 h-12 rounded-2xl bg-yellow-500/10 border border-yellow-500/20 flex items-center justify-center text-yellow-500 mb-6">
                  <Code className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">JavaScript Workspace</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Write and test isolated ES6+ Javascript files. Support for real-time local printing and script inspection.
                </p>
              </div>
              <div className="flex items-center justify-between mt-6 text-xs font-semibold text-yellow-400 group-hover:translate-x-1 transition-transform">
                <span>Configure JavaScript Project</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>

            {/* Python Workspace Card */}
            <div
              onClick={() => openCreateModal('python')}
              className="group cursor-pointer glass-panel border border-slate-800/80 hover:border-sky-500/50 hover:shadow-[0_0_20px_rgba(56,189,248,0.1)] rounded-3xl p-6 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[220px]"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-sky-500/5 rounded-full blur-2xl group-hover:bg-sky-500/10 transition-colors"></div>
              <div>
                <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-6">
                  <Terminal className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Python Workspace</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Execute Python scripts in a browser-sandboxed environment powered by WebAssembly (Pyodide).
                </p>
              </div>
              <div className="flex items-center justify-between mt-6 text-xs font-semibold text-sky-400 group-hover:translate-x-1 transition-transform">
                <span>Configure Python Project</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>

            {/* Website Builder Card */}
            <div
              onClick={() => openCreateModal('website_builder')}
              className="group cursor-pointer glass-panel border border-slate-800/80 hover:border-violet-500/50 hover:shadow-[0_0_20px_rgba(139,92,246,0.1)] rounded-3xl p-6 transition-all duration-300 relative overflow-hidden flex flex-col justify-between min-h-[220px]"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-violet-500/5 rounded-full blur-2xl group-hover:bg-violet-600/10 transition-colors"></div>
              <div>
                <div className="w-12 h-12 rounded-2xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-6">
                  <Globe className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Website Builder</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Build multi-file responsive layouts with HTML, CSS, JavaScript, and styled with Tailwind CSS. Live visual hot reload.
                </p>
              </div>
              <div className="flex items-center justify-between mt-6 text-xs font-semibold text-violet-400 group-hover:translate-x-1 transition-transform">
                <span>Configure Website Project</span>
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>
          </div>
        </section>

        {/* Existing Projects Dashboard */}
        <section className="animate-slide-up">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-slate-900/60 pb-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                <Folder className="w-5 h-5 text-violet-400" />
                <span>Your Active Projects</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">Manage and access your saved workspaces ({filteredProjects.length})</p>
            </div>

            {/* Filters and Search */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search project..."
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
                  className="pl-10 pr-4 py-2 bg-slate-950 border border-slate-800/80 rounded-full text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-violet-500/60 w-[200px] transition-all"
                />
              </div>

              {/* Workspace Type Dropdown Filter */}
              <div className="relative z-20" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="flex items-center justify-between gap-2.5 px-4 py-2 bg-slate-950 border border-slate-800/80 rounded-full text-xs text-slate-350 hover:text-white hover:border-slate-700 focus:outline-none transition-all min-w-[145px]"
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <Filter className="w-3.5 h-3.5 text-violet-400" />
                    <span>
                      {filterType === 'all' && 'All Types'}
                      {filterType === 'javascript' && 'JavaScript'}
                      {filterType === 'python' && 'Python'}
                      {filterType === 'website_builder' && 'Website'}
                    </span>
                  </span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {isDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-slate-950/95 backdrop-blur-md border border-slate-800/80 rounded-2xl shadow-2xl py-1.5 overflow-hidden animate-slide-up z-30">
                    <button
                      type="button"
                      onClick={() => { setFilterType('all'); setCurrentPage(1); setIsDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between transition-colors ${filterType === 'all' ? 'bg-slate-900 text-white font-semibold' : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'}`}
                    >
                      <span>All Types</span>
                      <span className="text-[10px] text-slate-650 font-bold">({projects.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setFilterType('javascript'); setCurrentPage(1); setIsDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between transition-colors ${filterType === 'javascript' ? 'bg-slate-900 text-yellow-500 font-semibold' : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'}`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Code className="w-3.5 h-3.5 text-yellow-500" />
                        <span>JavaScript</span>
                      </span>
                      <span className="text-[10px] text-slate-650 font-bold">({getWorkspaceStats('javascript')})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setFilterType('python'); setCurrentPage(1); setIsDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between transition-colors ${filterType === 'python' ? 'bg-slate-900 text-sky-400 font-semibold' : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'}`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-sky-400" />
                        <span>Python</span>
                      </span>
                      <span className="text-[10px] text-slate-650 font-bold">({getWorkspaceStats('python')})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setFilterType('website_builder'); setCurrentPage(1); setIsDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between transition-colors ${filterType === 'website_builder' ? 'bg-slate-900 text-violet-400 font-semibold' : 'text-slate-400 hover:bg-slate-900/60 hover:text-white'}`}
                    >
                      <span className="flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-violet-400" />
                        <span>Website</span>
                      </span>
                      <span className="text-[10px] text-slate-650 font-bold">({getWorkspaceStats('website_builder')})</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-slate-800 border-t-violet-500 animate-spin"></div>
              <p className="text-sm font-medium">Fetching workspaces...</p>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-slate-900 rounded-3xl">
              <Folder className="w-12 h-12 text-slate-800 mx-auto mb-4" />
              <h3 className="text-base font-semibold text-slate-400">No workspaces found</h3>
              <p className="text-xs text-slate-600 mt-1 mb-5">Try adjusting your search filters or start a new workspace above.</p>
              <button
                onClick={() => openCreateModal('javascript')}
                className="py-2.5 px-5 bg-slate-900 border border-slate-800 text-slate-350 hover:text-white rounded-xl text-xs font-semibold inline-flex items-center gap-2 hover:border-slate-700 transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Initialize First Project</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Table Wrapper */}
              <div className="glass-panel border border-slate-900/80 rounded-3xl overflow-hidden shadow-lg">
                <div className="overflow-x-auto animate-slide-up">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-900/80 bg-slate-950/30 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        <th className="py-4 px-6">Name</th>
                        <th className="py-4 px-6">Workspace Type</th>
                        <th className="py-4 px-6">Members</th>
                        <th className="py-4 px-6">Date Created</th>
                        <th className="py-4 px-6">Last Updated</th>
                        <th className="py-4 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/40">
                      {currentProjects.map((project) => (
                        <tr
                          key={project._id}
                          onClick={() => navigate(`/workspace/${project._id}`)}
                          className="group cursor-pointer hover:bg-slate-900/30 transition-colors"
                        >
                          <td className="py-4 px-6 font-semibold text-sm text-white group-hover:text-violet-400 transition-colors truncate max-w-[240px]">
                            <div className="flex items-center gap-2.5">
                              {project.type === 'javascript' && <Code className="w-4 h-4 text-yellow-500/85" />}
                              {project.type === 'python' && <Terminal className="w-4 h-4 text-sky-400/85" />}
                              {project.type === 'website_builder' && <Globe className="w-4 h-4 text-violet-400/85" />}
                              <span>{project.name}</span>
                            </div>
                          </td>
                          <td className="py-4 px-6">
                            {project.type === 'javascript' && (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold bg-yellow-500/10 border border-yellow-500/20 text-yellow-500">
                                JavaScript
                              </span>
                            )}
                            {project.type === 'python' && (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold bg-sky-500/10 border border-sky-500/20 text-sky-400">
                                Python
                              </span>
                            )}
                            {project.type === 'website_builder' && (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold bg-violet-500/10 border border-violet-500/20 text-violet-400">
                                Website
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-center gap-2">
                              <div 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openMembersModal(project);
                                }}
                                className="flex items-center -space-x-1.5 overflow-hidden cursor-pointer"
                              >
                                {[project.userId, ...(project.members || [])].filter(Boolean).slice(0, 3).map((m) => (
                                  <div 
                                    key={m._id} 
                                    className={`w-6 h-6 rounded-full bg-gradient-to-tr ${
                                      project.userId && m._id === project.userId._id 
                                        ? 'from-violet-600 to-indigo-600 text-white border-violet-500' 
                                        : 'from-slate-800 to-slate-900 text-violet-305 border-slate-700'
                                    } border text-[9px] font-bold flex items-center justify-center uppercase shrink-0`}
                                    title={project.userId && m._id === project.userId._id ? `${m.username} (Owner)` : m.username}
                                  >
                                    {m.username ? m.username.charAt(0) : '?'}
                                  </div>
                                ))}
                                {[project.userId, ...(project.members || [])].filter(Boolean).length > 3 && (
                                  <div className="w-6 h-6 rounded-full bg-slate-900 border border-slate-800 text-[8px] font-bold text-slate-400 flex items-center justify-center shrink-0">
                                    +{[project.userId, ...(project.members || [])].filter(Boolean).length - 3}
                                  </div>
                                )}
                              </div>
                              
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openMembersModal(project);
                                }}
                                className="p-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 active:scale-95 transition-all"
                                title="Manage members"
                              >
                                <Users className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                          <td className="py-4 px-6 text-xs text-slate-500 font-semibold">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-650" />
                              <span>{new Date(project.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                            </span>
                          </td>
                          <td className="py-4 px-6 text-xs text-slate-500 font-semibold whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-violet-500/70" />
                                <span className="text-slate-400">{formatOrdinalDate(project.updatedAt || project.createdAt)}</span>
                              </span>
                              {project.lastUpdatedBy && (
                                <span className="text-[10px] text-slate-500 pl-5">
                                  by <span className="text-violet-400 font-bold">{project.lastUpdatedBy.username}</span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <div className="flex items-center justify-end gap-3" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={() => navigate(`/workspace/${project._id}`)}
                                className="px-3.5 py-1.5 bg-slate-900 border border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-350 hover:text-white rounded-xl hover:border-slate-705 active:scale-95 transition-all"
                              >
                                Open
                              </button>
                              <button
                                onClick={(e) => handleDeleteProject(project._id, e)}
                                className="p-2 text-slate-550 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl active:scale-95 transition-all"
                                title="Delete Project"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-slate-900/40 pt-4">
                  <span className="text-xs text-slate-500 font-medium">
                    Showing <span className="text-slate-400">{indexOfFirstProject + 1}</span> to{' '}
                    <span className="text-slate-400">
                      {Math.min(indexOfLastProject, filteredProjects.length)}
                    </span>{' '}
                    of <span className="text-slate-400">{filteredProjects.length}</span> projects
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      className="p-1.5 bg-slate-950 border border-slate-900 rounded-lg text-slate-500 hover:text-white hover:border-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-all"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        className={`w-7 h-7 rounded-lg text-xs font-semibold flex items-center justify-center transition-all ${currentPage === page
                            ? 'bg-violet-600 text-white shadow-md shadow-violet-950/20'
                            : 'bg-slate-950 border border-slate-900 text-slate-400 hover:text-white hover:border-slate-750'
                          }`}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      type="button"
                      disabled={currentPage === totalPages}
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      className="p-1.5 bg-slate-950 border border-slate-900 rounded-lg text-slate-500 hover:text-white hover:border-slate-700 disabled:opacity-40 disabled:pointer-events-none transition-all"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      {/* Creation Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-3xl p-6 border border-slate-800/80 shadow-2xl relative animate-slide-up">
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute right-4 top-4 p-2 text-slate-500 hover:text-white rounded-full hover:bg-slate-900"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="text-lg font-bold text-white mb-1">Create Workspace</h2>
            <p className="text-slate-400 text-xs mb-5">Name your sandbox project to seed the initial files.</p>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Workspace Type</label>
                <div className="grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setNewProjectType('javascript')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${newProjectType === 'javascript'
                        ? 'bg-yellow-500/10 border-yellow-500/50 text-yellow-500'
                        : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                  >
                    <Code className="w-4 h-4" />
                    <span>JavaScript</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewProjectType('python')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${newProjectType === 'python'
                        ? 'bg-sky-500/10 border-sky-500/50 text-sky-400'
                        : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                  >
                    <Terminal className="w-4 h-4" />
                    <span>Python</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewProjectType('website_builder')}
                    className={`py-2 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1.5 transition-all ${newProjectType === 'website_builder'
                        ? 'bg-violet-500/10 border-violet-500/50 text-violet-400'
                        : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                      }`}
                  >
                    <Globe className="w-4 h-4" />
                    <span>Website</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Project Name</label>
                <input
                  type="text"
                  placeholder="e.g. factorial-app, test-website"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-950 border border-slate-900 rounded-xl text-sm text-slate-100 placeholder-slate-700 focus:outline-none focus:border-violet-500/60"
                  required
                  autoFocus
                />
              </div>

              <button
                type="submit"
                disabled={creating || !newProjectName.trim()}
                className="w-full py-3 px-6 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl font-semibold shadow-lg shadow-violet-900/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {creating ? 'Creating Workspace...' : 'Initialize Workspace'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Manage Members Modal */}
      {selectedProjectForMembers && (() => {
        const owner = selectedProjectForMembers.userId;
        const collaborators = selectedProjectForMembers.members || [];
        const pending = selectedProjectForMembers.pendingInvites || [];
        const isUserOwner = owner && owner._id === user.id;

        return (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="glass-panel w-full max-w-lg rounded-3xl p-6 border border-slate-800/80 shadow-2xl relative animate-slide-up">
              <button
                onClick={() => setSelectedProjectForMembers(null)}
                className="absolute right-4 top-4 p-2 text-slate-500 hover:text-white rounded-full hover:bg-slate-900"
              >
                <X className="w-4 h-4" />
              </button>

              <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
                <Users className="w-5 h-5 text-violet-400" />
                <span>Project Members</span>
              </h2>
              <p className="text-slate-400 text-xs mb-5">
                Manage collaboration for <span className="text-white font-semibold">{selectedProjectForMembers.name}</span>
              </p>

              {/* Members List */}
              <div className="space-y-4 max-h-60 overflow-y-auto mb-6 pr-1">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Current Team</div>
                <div className="space-y-2">
                  {/* Owner */}
                  {owner && (
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-900/40 border border-slate-850">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-violet-600/20 text-violet-400 font-bold text-xs flex items-center justify-center uppercase shrink-0">
                          {owner.username ? owner.username.charAt(0) : '?'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{owner.username}</div>
                          <div className="text-[10px] text-slate-500 truncate">{owner.email}</div>
                        </div>
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-violet-500/10 border border-violet-500/20 text-violet-400 font-bold uppercase tracking-wider shrink-0">
                        Owner
                      </span>
                    </div>
                  )}

                  {/* Collaborators */}
                  {collaborators.map((member) => (
                    <div key={member._id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-900/20 border border-slate-900/60">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-slate-850 text-slate-350 font-semibold text-xs flex items-center justify-center uppercase shrink-0">
                          {member.username ? member.username.charAt(0) : '?'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{member.username}</div>
                          <div className="text-[10px] text-slate-500 truncate">{member.email}</div>
                        </div>
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold uppercase tracking-wider shrink-0">
                        Collaborator
                      </span>
                    </div>
                  ))}

                  {/* Pending Invites */}
                  {pending.map((email) => (
                    <div key={email} className="flex items-center justify-between p-3 rounded-2xl bg-slate-950/40 border border-slate-900/40">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-slate-950 border border-slate-900 text-slate-600 flex items-center justify-center shrink-0">
                          @
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-400 truncate">{email}</div>
                          <div className="text-[10px] text-slate-500">Invitation sent</div>
                        </div>
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-500 font-bold uppercase tracking-wider shrink-0 animate-pulse">
                        Invited
                      </span>
                    </div>
                  ))}
                  
                  {collaborators.length === 0 && pending.length === 0 && (
                    <div className="text-center py-4 text-xs text-slate-600 italic">
                      No other team members are added. Invite someone below!
                    </div>
                  )}
                </div>
              </div>

              {/* Invitation Form (Only show for Owner) */}
              {isUserOwner ? (
                <div className="border-t border-slate-900 pt-5">
                  <h3 className="text-xs font-bold text-white mb-3 flex items-center gap-1.5">
                    <UserPlus className="w-4 h-4 text-violet-400" />
                    <span>Invite Collaborator</span>
                  </h3>
                  
                  <form onSubmit={handleInviteMember} className="space-y-3">
                    <div className="relative">
                      <input
                        type="email"
                        placeholder="developer@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-950 border border-slate-900 rounded-xl text-xs text-slate-100 placeholder-slate-700 focus:outline-none focus:border-violet-500/60"
                        required
                        disabled={inviteLoading}
                      />
                    </div>

                    {inviteError && (
                      <p className="text-[11px] text-rose-400 font-semibold">{inviteError}</p>
                    )}
                    {inviteSuccess && (
                      <p className="text-[11px] text-emerald-400 font-semibold">{inviteSuccess}</p>
                    )}

                    <button
                      type="submit"
                      disabled={inviteLoading || !inviteEmail.trim()}
                      className="w-full py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-violet-900/30 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {inviteLoading ? 'Sending Invitation...' : 'Send Invitation Link'}
                    </button>
                  </form>
                </div>
              ) : (
                <div className="border-t border-slate-900 pt-4 text-center">
                  <p className="text-[10px] text-slate-600">Only the project owner can invite new members.</p>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      <CustomModal
        isOpen={customModal.show}
        onClose={closeCustomModal}
        title={customModal.title}
        message={customModal.message}
        type={customModal.type}
        onConfirm={customModal.onConfirm}
        confirmText={customModal.confirmText}
        cancelText={customModal.cancelText}
        confirmColor={customModal.confirmColor}
      />
    </div>
  );
}
