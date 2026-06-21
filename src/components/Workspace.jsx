import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import MonacoEditor from '@monaco-editor/react';
import { io } from 'socket.io-client';
import { api } from '../utils/api';
import CustomModal from './CustomModal';
import {
  FolderPlus,
  FilePlus,
  Trash2,
  ChevronRight,
  ChevronDown,
  FileCode,
  Play,
  Sparkles,
  RefreshCw,
  Send,
  ArrowLeft,
  Save,
  Terminal as TerminalIcon,
  Maximize2,
  Minimize2,
  Folder,
  Eye,
  Settings,
  X,
  Code,
  Loader,
  Shield,
  CheckCircle2,
  AlertTriangle,
  Zap
} from 'lucide-react';

// Markdown parser helpers for Copilot chat bubbles
const parseInline = (text) => {
  if (!text) return '';
  const inlineParts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return inlineParts.map((item, idx) => {
    if (item.startsWith('`') && item.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-slate-950 text-violet-300 font-mono text-[10px] border border-slate-850 select-all break-all">
          {item.slice(1, -1)}
        </code>
      );
    } else if (item.startsWith('**') && item.endsWith('**')) {
      return <strong key={idx} className="font-bold text-white">{item.slice(2, -2)}</strong>;
    }
    return item;
  });
};

const renderMarkdown = (text) => {
  if (!text) return null;

  const parts = text.split(/(```[\s\S]*?```)/g);

  return parts.map((part, index) => {
    if (part.startsWith('```')) {
      const match = part.match(/```(\w*)\n([\s\S]*?)```/);
      const language = match ? match[1] : '';
      const code = match ? match[2] : part.slice(3, -3);

      return (
        <div key={index} className="my-2 rounded-xl overflow-hidden bg-slate-950 border border-slate-900 font-mono text-[10px] text-slate-350 w-full">
          <div className="bg-slate-900/80 px-3 py-1.5 text-[9px] font-bold text-slate-500 uppercase border-b border-slate-950 flex justify-between items-center select-none">
            <span>{language || 'code'}</span>
            <button
              type="button"
              onClick={() => navigator.clipboard.writeText(code)}
              className="text-slate-650 hover:text-slate-200 transition-colors text-[8px] font-bold uppercase tracking-wider"
            >
              Copy
            </button>
          </div>
          <pre className="p-3 overflow-x-auto whitespace-pre leading-relaxed select-text">
            <code>{code}</code>
          </pre>
        </div>
      );
    } else {
      const lines = part.split('\n');
      return lines.map((line, lineIdx) => {
        // Headers
        const headerMatch = line.match(/^(#{1,6})\s+(.*)$/);
        if (headerMatch) {
          const level = headerMatch[1].length;
          const content = headerMatch[2];
          const Tag = `h${Math.min(level + 1, 6)}`;
          const tagClasses = level === 1 ? 'text-xs font-bold text-white mt-3 mb-1.5' :
                             level === 2 ? 'text-[11px] font-bold text-white mt-2 mb-1' :
                                           'text-[10px] font-bold text-slate-200 mt-2 mb-1';
          return <Tag key={`${lineIdx}`} className={tagClasses}>{parseInline(content)}</Tag>;
        }

        // Bullet lists
        if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
          const content = line.trim().slice(2);
          return (
            <div key={`${lineIdx}`} className="flex items-start gap-1.5 ml-1.5 my-1 text-slate-355">
              <span className="text-violet-400 mt-1.5 shrink-0 w-1 h-1 rounded-full bg-violet-400"></span>
              <span className="flex-1 leading-normal">{parseInline(content)}</span>
            </div>
          );
        }

        // Alert blocks
        if (line.trim().startsWith('> ')) {
          const content = line.trim().slice(2);
          if (content.startsWith('[!')) {
            const alertTypeMatch = content.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i);
            if (alertTypeMatch) {
              const alertType = alertTypeMatch[1].toUpperCase();
              const badgeColors = alertType === 'WARNING' || alertType === 'CAUTION' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                  alertType === 'IMPORTANT' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                                  'bg-violet-500/10 text-violet-400 border-violet-500/20';
              return (
                <div key={`${lineIdx}`} className={`my-2 p-2.5 rounded-xl border ${badgeColors} text-[10px] leading-normal font-semibold flex items-center gap-1.5`}>
                  <span className="uppercase text-[9px] font-bold tracking-wider">{alertType}</span>
                </div>
              );
            }
          }
          return (
            <div key={`${lineIdx}`} className="pl-3 border-l-2 border-slate-800 text-slate-400 italic my-1.5 leading-normal">
              {parseInline(content)}
            </div>
          );
        }

        // Standard lines
        return (
          <div key={`${lineIdx}`} className={line.trim() === '' ? 'h-2' : 'my-0.5 min-h-[1em] leading-normal'}>
            {parseInline(line)}
          </div>
        );
      });
    }
  });
};

export default function Workspace({ user }) {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [projectLoading, setProjectLoading] = useState(true);

  const [files, setFiles] = useState([]);
  const [openTabs, setOpenTabs] = useState([]);
  const [activeFileId, setActiveFileId] = useState(null);
  const activeFileIdRef = useRef(activeFileId);
  useEffect(() => {
    activeFileIdRef.current = activeFileId;
  }, [activeFileId]);
  const [previewLoading, setPreviewLoading] = useState(false);
  const editorRef = useRef(null);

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

  // File Explorer tree state
  const [expandedFolders, setExpandedFolders] = useState({ 'root': true });
  const [newFileInput, setNewFileInput] = useState({ show: false, isFolder: false, dirPath: '' });
  const [newFileName, setNewFileName] = useState('');
  const [renamingFileId, setRenamingFileId] = useState(null);
  const [renameValue, setRenameValue] = useState('');

  // Editor states
  const [saveStatus, setSaveStatus] = useState('Saved'); // Saved, Saving, Unsaved
  const saveTimeoutRef = useRef(null);

  // Chat states
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const chatBottomRef = useRef(null);

  // Console / Terminal states
  const [logs, setLogs] = useState([]);
  const [consoleHeight, setConsoleHeight] = useState(220);
  const [isConsoleMaximized, setIsConsoleMaximized] = useState(false);
  const [pythonLoading, setPythonLoading] = useState(false);

  // Code Review states
  const [activeRightTab, setActiveRightTab] = useState('chat'); // 'chat' or 'review'
  const [projectReview, setProjectReview] = useState(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [expandedSuggestions, setExpandedSuggestions] = useState({});

  // Layout resizing states
  const [previewHeight, setPreviewHeight] = useState(340);
  const [isResizingPreview, setIsResizingPreview] = useState(false);
  const [chatWidth, setChatWidth] = useState(320);
  const [isResizingChat, setIsResizingChat] = useState(false);

  // Pyodide ref for python runtimes
  const pyodideRef = useRef(null);

  // Socket connection ref
  const socketRef = useRef(null);

  // Active File object helper
  const activeFile = files.find(f => f._id === activeFileId);



  const triggerEditorLayout = () => {
    if (!editorRef.current) return;

    // 1. Immediate layout & font measurement
    editorRef.current.layout();
    if (typeof editorRef.current.remeasureFonts === 'function') {
      editorRef.current.remeasureFonts();
    }

    // 2. Sequential timeouts to catch animation/rendering transitions
    setTimeout(() => {
      editorRef.current?.layout();
      editorRef.current?.remeasureFonts();
    }, 50);
    setTimeout(() => {
      editorRef.current?.layout();
      editorRef.current?.remeasureFonts();
    }, 150);
    setTimeout(() => {
      editorRef.current?.layout();
      editorRef.current?.remeasureFonts();
    }, 300);
    setTimeout(() => {
      editorRef.current?.layout();
      editorRef.current?.remeasureFonts();
    }, 500);
    setTimeout(() => {
      editorRef.current?.layout();
      editorRef.current?.remeasureFonts();
    }, 800);

    // 3. Layout when fonts are fully loaded
    if (document.fonts) {
      document.fonts.ready.then(() => {
        setTimeout(() => {
          editorRef.current?.layout();
          editorRef.current?.remeasureFonts();
        }, 50);
      });
    }
  };

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    triggerEditorLayout();
  };

  useEffect(() => {
    triggerEditorLayout();
  }, [activeFileId]);

  useEffect(() => {
    triggerEditorLayout();
  }, [isConsoleMaximized]);

  useEffect(() => {
    window.addEventListener('resize', triggerEditorLayout);
    return () => {
      window.removeEventListener('resize', triggerEditorLayout);
      const runnerIframe = document.getElementById('js-runner-iframe');
      if (runnerIframe) runnerIframe.remove();
    };
  }, []);


  // Load project details
  useEffect(() => {
    const loadProject = async () => {
      setProjectLoading(true);
      try {
        const projData = await api.getProject(projectId);
        setProject(projData);
      } catch (err) {
        console.error(err);
        showAlert({
          title: 'Project Loading Failed',
          message: 'Could not load workspace details.',
          type: 'error'
        });
        navigate('/dashboard');
      } finally {
        setProjectLoading(false);
      }
    };
    loadProject();
  }, [projectId]);

  // Load project files & chat history
  useEffect(() => {
    if (!project) return;

    setProjectReview(null);
    fetchFiles();
    fetchChatHistory();

    // 1. Socket Setup
    socketRef.current = io('http://localhost:5000');

    // Join the Socket.io project workspace room
    socketRef.current.emit('join-project', { projectId: project._id, username: user.username });

    // Handle WebSocket events
    socketRef.current.on('file-created', (newFile) => {
      setFiles(prev => {
        if (prev.some(f => f._id === newFile._id)) return prev;
        return [...prev, newFile].sort((a, b) => a.path.localeCompare(b.path));
      });
    });

    socketRef.current.on('file-updated', (updatedFile) => {
      setFiles(prev => prev.map(f => {
        const isMatch = f._id === updatedFile.fileId || f._id === updatedFile._id || f.path === updatedFile.path;
        if (isMatch) {
          // If the file is currently active, DO NOT overwrite its content with the database payload
          // to prevent race conditions and cursor jumping during active typing.
          const isFileActive = activeFileIdRef.current === f._id;
          if (isFileActive) {
            const { content, ...meta } = updatedFile;
            return { ...f, ...meta };
          }
          // For inactive files, we can safely sync everything including content.
          return { ...f, ...updatedFile };
        }
        return f;
      }));
    });

    socketRef.current.on('file-deleted', (deletedFileId) => {
      setFiles(prev => prev.filter(f => f._id !== deletedFileId));
      setOpenTabs(prev => prev.filter(id => id !== deletedFileId));
      setActiveFileId(prev => prev === deletedFileId ? null : prev);
    });

    // Handle background synchronization from co-workers editing
    socketRef.current.on('file-content-sync', ({ fileId, content, updatedBy }) => {
      console.log(`File content synced: ${fileId} by ${updatedBy}`);
      setFiles(prev => prev.map(f => {
        if (f._id === fileId) {
          return { ...f, content };
        }
        return f;
      }));

      // If it is the active file, update Monaco Editor value programmatically
      if (activeFileIdRef.current === fileId && editorRef.current) {
        const model = editorRef.current.getModel();
        if (model && model.getValue() !== content) {
          const position = editorRef.current.getPosition();
          editorRef.current.setValue(content);
          if (position) editorRef.current.setPosition(position);
        }
      }
    });

    return () => {
      if (socketRef.current) {
        socketRef.current.emit('leave-project', { projectId: project._id, username: user.username });
        socketRef.current.disconnect();
      }
    };
  }, [projectId, project]);

  // Handle auto-focus and initial tab load once files are loaded
  useEffect(() => {
    if (files.length > 0 && !activeFileId) {
      // Open index.html or main.py or index.js first
      const defaultFile = files.find(f => f.path === 'index.html' || f.path === 'main.py' || f.path === 'index.js') || files[0];
      if (defaultFile) {
        handleOpenFile(defaultFile._id);
      }
    }
  }, [files]);

  // Scroll chat to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiLoading]);

  // API Call: Fetch project files
  const fetchFiles = async () => {
    try {
      const data = await api.getFiles(project._id);
      setFiles(data);
    } catch (err) {
      console.error(err);
      addConsoleLog('System Error', 'Failed to retrieve workspace files.', 'error');
    }
  };

  // API Call: Fetch chat history
  const fetchChatHistory = async () => {
    try {
      const data = await api.getChat(project._id);
      setMessages(data);
    } catch (err) {
      console.error(err);
    }
  };

  // Open file in editor and add to tabs
  const handleOpenFile = (fileId) => {
    if (!openTabs.includes(fileId)) {
      setOpenTabs([...openTabs, fileId]);
    }
    setActiveFileId(fileId);
    if (project.type === 'website_builder') {
      setPreviewLoading(true);
    }
  };

  // Close tab
  const handleCloseTab = (e, fileId) => {
    e.stopPropagation();
    const remainingTabs = openTabs.filter(id => id !== fileId);
    setOpenTabs(remainingTabs);

    if (activeFileId === fileId) {
      setActiveFileId(remainingTabs.length > 0 ? remainingTabs[remainingTabs.length - 1] : null);
    }
  };

  // Editor content edit trigger
  const handleEditorChange = (newVal) => {
    if (!activeFileId) return;

    setSaveStatus('Unsaved');
    if (project.type === 'website_builder') {
      setPreviewLoading(true);
    }

    // Update files state immediately
    setFiles(prev => prev.map(f => {
      if (f._id === activeFileId) {
        return { ...f, content: newVal };
      }
      return f;
    }));

    // Broadcast file synchronization to sockets
    if (socketRef.current) {
      socketRef.current.emit('edit-file-content', {
        projectId: project._id,
        fileId: activeFileId,
        path: activeFile.path,
        content: newVal,
        username: user.username
      });
    }

    // Debounced autosave (saves 1.2s after user stops typing)
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    setSaveStatus('Saving...');
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await api.updateFile(project._id, activeFileId, { content: newVal });
        setSaveStatus('Saved');
      } catch (err) {
        console.error(err);
        setSaveStatus('Unsaved');
      }
    }, 1200);
  };

  // Keyboard save shortcut (Ctrl + S)
  const handleKeyDown = async (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      if (!activeFileId) return;

      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      setSaveStatus('Saving...');

      try {
        await api.updateFile(project._id, activeFileId, { content: activeFile.content });
        setSaveStatus('Saved');
      } catch (err) {
        console.error(err);
        setSaveStatus('Unsaved');
      }
    };
  };

  // Create file/folder
  const handleCreateFileSubmit = async (e) => {
    e.preventDefault();
    if (!newFileName.trim()) return;

    const formattedPath = newFileInput.dirPath
      ? `${newFileInput.dirPath}/${newFileName.trim()}`
      : newFileName.trim();

    try {
      const file = await api.createFile(project._id, newFileName.trim(), formattedPath, '');
      setFiles([...files, file].sort((a, b) => a.path.localeCompare(b.path)));
      setNewFileInput({ show: false, isFolder: false, dirPath: '' });
      setNewFileName('');

      // Auto open files (ignore folder creations)
      if (!newFileInput.isFolder) {
        handleOpenFile(file._id);
      }
    } catch (err) {
      console.error(err);
      showAlert({
        title: 'File Creation Error',
        message: err.message || 'Error creating file',
        type: 'error'
      });
    }
  };

  // Delete file
  const handleDeleteFile = (e, fileId, filePath) => {
    e.stopPropagation();
    showConfirm({
      title: 'Delete File',
      message: `Are you sure you want to delete "${filePath}"?`,
      confirmText: 'Delete',
      confirmColor: 'bg-gradient-to-tr from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white shadow-lg shadow-rose-950/20 border border-rose-500/20',
      onConfirm: async () => {
        closeCustomModal();
        try {
          await api.deleteFile(project._id, fileId);
          setFiles(prev => prev.filter(f => f._id !== fileId));
          setOpenTabs(prev => prev.filter(id => id !== fileId));
          if (activeFileId === fileId) {
            setActiveFileId(prevActiveId => {
              const nextTabs = openTabs.filter(id => id !== fileId);
              return nextTabs.length > 0 ? nextTabs[0] : null;
            });
          }
        } catch (err) {
          console.error(err);
          showAlert({
            title: 'Delete Failed',
            message: 'Failed to delete file.',
            type: 'error'
          });
        }
      }
    });
  };

  // Start file renaming
  const startRename = (e, file) => {
    e.stopPropagation();
    setRenamingFileId(file._id);
    setRenameValue(file.path);
  };

  // Submit file renaming
  const submitRename = async (file) => {
    if (!renameValue.trim() || renameValue === file.path) {
      setRenamingFileId(null);
      return;
    }

    try {
      const pathParts = renameValue.trim().split('/');
      const name = pathParts[pathParts.length - 1];
      const updated = await api.updateFile(project._id, file._id, { name, path: renameValue.trim() });

      setFiles(files.map(f => f._id === file._id ? updated : f));
      setRenamingFileId(null);
    } catch (err) {
      console.error(err);
      showAlert({
        title: 'Rename Failed',
        message: err.message || 'Failed to rename file.',
        type: 'error'
      });
    }
  };

  // Send AI Chat Message
  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || aiLoading) return;

    const text = inputMessage.trim();
    setInputMessage('');
    setAiLoading(true);

    // Optimistically insert user's message
    const tempUserMsg = {
      _id: 'temp-' + Date.now(),
      role: 'user',
      content: text,
      createdAt: new Date()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const result = await api.sendChatMessage(project._id, text);

      // Update chat message with DB stored assistant message
      setMessages(prev => prev.filter(m => m._id !== tempUserMsg._id).concat([
        result.userMessage,
        result.assistantMessage
      ]));

      // If AI applied edits, alert or print inside workspace console logs
      if (result.edits && result.edits.length > 0) {
        addConsoleLog('AI Update', `AI modified project files: ${result.edits.map(e => e.path).join(', ')}`, 'system');
        
        // If the active file was updated by the AI, update the editor value programmatically
        if (activeFile) {
          const activeFileEdit = result.edits.find(e => e.path === activeFile.path);
          if (activeFileEdit && editorRef.current) {
            editorRef.current.setValue(activeFileEdit.content);
          }
        }

        // Reload files list
        fetchFiles();
      }
    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, {
        _id: 'error-' + Date.now(),
        role: 'assistant',
        content: `⚠️ Failed to reach AI model: ${err.message}. Check your internet connection or server configurations.`,
        createdAt: new Date()
      }]);
    } finally {
      setAiLoading(false);
    }
  };

  // Resizing Handlers
  const handlePreviewResizeMouseDown = (mouseDownEvent) => {
    mouseDownEvent.preventDefault();
    setIsResizingPreview(true);
    const startHeight = previewHeight;
    const startY = mouseDownEvent.clientY;

    const handleMouseMove = (mouseMoveEvent) => {
      const deltaY = mouseMoveEvent.clientY - startY;
      const newHeight = Math.max(100, Math.min(window.innerHeight - 150, startHeight - deltaY));
      setPreviewHeight(newHeight);
      triggerEditorLayout();
    };

    const handleMouseUp = () => {
      setIsResizingPreview(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleConsoleResizeMouseDown = (mouseDownEvent) => {
    mouseDownEvent.preventDefault();
    const startHeight = consoleHeight;
    const startY = mouseDownEvent.clientY;

    const handleMouseMove = (mouseMoveEvent) => {
      const deltaY = mouseMoveEvent.clientY - startY;
      const newHeight = Math.max(80, Math.min(window.innerHeight - 150, startHeight - deltaY));
      setConsoleHeight(newHeight);
      triggerEditorLayout();
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleChatResizeMouseDown = (mouseDownEvent) => {
    mouseDownEvent.preventDefault();
    setIsResizingChat(true);
    const startWidth = chatWidth;
    const startX = mouseDownEvent.clientX;

    const handleMouseMove = (mouseMoveEvent) => {
      const deltaX = mouseMoveEvent.clientX - startX;
      // Dragging left increases the width, so subtract deltaX
      const newWidth = Math.max(240, Math.min(600, startWidth - deltaX));
      setChatWidth(newWidth);
      triggerEditorLayout();
    };

    const handleMouseUp = () => {
      setIsResizingChat(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  // Code Review Handlers
  const handleRunCodeReview = async () => {
    setReviewLoading(true);
    try {
      const data = await api.runCodeReview(project._id);
      setProjectReview(data);
    } catch (err) {
      console.error(err);
      showAlert({
        title: 'Review Execution Failed',
        message: err.message || 'Could not complete the AI code review.',
        type: 'error'
      });
    } finally {
      setReviewLoading(false);
    }
  };

  const handleApplyReviewFix = async (suggestion) => {
    const targetFile = files.find(f => f.path === suggestion.path);
    if (!targetFile) {
      showAlert({
        title: 'Apply Fix Failed',
        message: `The target file (${suggestion.path || 'unknown'}) was not found in this project.`,
        type: 'error'
      });
      return;
    }

    const fileContent = targetFile.content;
    if (!fileContent.includes(suggestion.originalCode)) {
      showAlert({
        title: 'Auto-Apply Failed',
        message: 'The original code snippet was not found in the file. You may have already edited it. Please apply the fix manually.',
        type: 'error'
      });
      return;
    }

    const updatedContent = fileContent.replace(suggestion.originalCode, suggestion.refactoredCode);
    
    try {
      await api.updateFile(project._id, targetFile._id, { content: updatedContent });
      
      setFiles(prev => prev.map(f => f._id === targetFile._id ? { ...f, content: updatedContent } : f));

      if (activeFile && activeFile._id === targetFile._id) {
        handleEditorChange(updatedContent);
        if (editorRef.current) {
          editorRef.current.setValue(updatedContent);
        }
      }

      setProjectReview(prev => {
        if (!prev) return prev;

        const remainingSuggestions = prev.suggestions.filter(s => s.id !== suggestion.id);
        
        let scoreBonus = 0;
        if (suggestion.impact === 'high') scoreBonus = 8;
        else if (suggestion.impact === 'medium') scoreBonus = 4;
        else scoreBonus = 2;

        const newScore = Math.min(100, prev.score + scoreBonus);
        const newMetrics = { ...prev.metrics };
        
        const getGrade = (s) => {
          if (s >= 95) return 'A+';
          if (s >= 90) return 'A';
          if (s >= 85) return 'B+';
          if (s >= 80) return 'B';
          if (s >= 70) return 'C';
          return 'D';
        };

        if (suggestion.category === 'security') {
          newMetrics.security.score = Math.min(100, newMetrics.security.score + scoreBonus * 1.5);
          newMetrics.security.grade = getGrade(newMetrics.security.score);
        } else if (suggestion.category === 'performance') {
          newMetrics.performance.score = Math.min(100, newMetrics.performance.score + scoreBonus * 1.5);
          newMetrics.performance.grade = getGrade(newMetrics.performance.score);
        } else {
          newMetrics.readability.score = Math.min(100, newMetrics.readability.score + scoreBonus * 1.5);
          newMetrics.readability.grade = getGrade(newMetrics.readability.score);
        }

        return {
          ...prev,
          score: newScore,
          metrics: newMetrics,
          suggestions: remainingSuggestions,
          summary: remainingSuggestions.length === 0
            ? 'All suggestions applied! The project conforms to excellent quality and security standards.'
            : `Applied "${suggestion.title}" successfully. ${remainingSuggestions.length} recommendation(s) remaining.`
        };
      });

      addConsoleLog('AI Code Review', `Applied fix: "${suggestion.title}" to ${targetFile.path}.`, 'system');
    } catch (err) {
      console.error(err);
      showAlert({
        title: 'Save Fix Failed',
        message: err.message || 'Could not save the refactored code to the server.',
        type: 'error'
      });
    }
  };

  // Execute Code Logic
  const handleRunCode = async () => {
    if (!activeFile) {
      addConsoleLog('System', 'No active file open to run.', 'error');
      return;
    }

    setLogs([]);
    addConsoleLog('Execution', `Starting execution of ${activeFile.path}...`, 'info');

    if (project.type === 'javascript') {
      runJavaScriptCode(activeFile.content, activeFile.path);
    } else if (project.type === 'python') {
      runPythonCode(activeFile.content);
    }
  };

  // JavaScript Local Runner
  const runJavaScriptCode = (code, filePath) => {
    try {
      // Clean up previous runner iframe if it exists
      const oldIframe = document.getElementById('js-runner-iframe');
      if (oldIframe) {
        oldIframe.remove();
      }

      // Create a new iframe for sandboxed execution
      const iframe = document.createElement('iframe');
      iframe.id = 'js-runner-iframe';
      iframe.style.display = 'none';
      document.body.appendChild(iframe);

      const iframeWindow = iframe.contentWindow;

      // Intercept all common console methods
      const logTypes = {
        log: 'Log',
        info: 'Info',
        warn: 'Warning',
        error: 'Runtime Error',
        debug: 'Debug'
      };

      Object.entries(logTypes).forEach(([method, label]) => {
        iframeWindow.console[method] = (...args) => {
          const text = args.map(arg => typeof arg === 'object' ? JSON.stringify(arg) : String(arg)).join(' ');
          const type = method === 'error' ? 'error' : (method === 'log' ? 'log' : 'info');
          addConsoleLog(label, text, type);
        };
      });

      const moduleCache = {};

      // CommonJS dynamic require resolver
      const resolveAndRequire = (id, currentPath) => {
        let resolvedPath = id;
        if (id.startsWith('.') || id.startsWith('/')) {
          const parts = currentPath.split('/');
          parts.pop(); // Remove current filename
          const relParts = id.split('/');
          for (const part of relParts) {
            if (part === '.') continue;
            if (part === '..') {
              parts.pop();
            } else {
              parts.push(part);
            }
          }
          resolvedPath = parts.join('/');
        }

        const candidates = [
          resolvedPath,
          resolvedPath + '.js',
          resolvedPath + '.jsx',
          resolvedPath + '.json'
        ];

        let targetFile = null;
        for (const candidate of candidates) {
          targetFile = files.find(f => f.path === candidate && !f.isFolder);
          if (targetFile) break;
        }

        if (!targetFile) {
          iframeWindow.console.warn("require('" + id + "') could not be resolved in workspace.");
          return {};
        }

        const cacheKey = targetFile.path;
        if (moduleCache[cacheKey]) {
          return moduleCache[cacheKey].exports;
        }

        const moduleObj = { exports: {} };
        moduleCache[cacheKey] = moduleObj;

        try {
          if (targetFile.path.endsWith('.json')) {
            moduleObj.exports = JSON.parse(targetFile.content);
          } else {
            // Execute module inside iframe context
            const executeFn = new iframeWindow.Function('module', 'exports', 'require', `
              try {
                ${targetFile.content}
              } catch (e) {
                console.error("Runtime error in module '" + targetFile.path + "': " + e.message);
                throw e;
              }
            `);
            const localRequire = (reqId) => resolveAndRequire(reqId, targetFile.path);
            executeFn(moduleObj, moduleObj.exports, localRequire);
          }
        } catch (err) {
          iframeWindow.console.error("Failed to load module '" + targetFile.path + "': " + err.message);
          throw err;
        }

        return moduleObj.exports;
      };

      // Wrap code in a Function inside the iframe to execute safely
      const executeFn = new iframeWindow.Function('module', 'exports', 'require', `
        try {
          ${code}
        } catch (e) {
          console.error(e.message + "\\n" + e.stack);
        }
      `);

      const mockModule = { exports: {} };
      const localRequire = (id) => resolveAndRequire(id, filePath);

      executeFn(mockModule, mockModule.exports, localRequire);

    } catch (err) {
      addConsoleLog('Compilation Error', err.message, 'error');
    }
  };

  // Pyodide WebAssembly Python Runner
  const runPythonCode = async (code) => {
    setPythonLoading(true);
    // Back up global AMD loaders if they exist to prevent breaking Monaco language worker loading
    const backupDefine = window.define;
    const backupRequire = window.require;

    try {
      // Forcefully remove global AMD loader attributes (define and require) right before running.
      // This handles cases where Monaco's loader script finished injection asynchronously after mount.
      try {
        delete window.define;
        delete window.require;
      } catch (e) { }
      window.define = undefined;
      window.require = undefined;

      // Load Pyodide script tag if not loaded
      if (!window.loadPyodide) {
        addConsoleLog('Pyodide Core', 'Downloading Python WASM runtime from CDN...', 'info');
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.1/full/pyodide.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('Failed to load Pyodide from JSDelivr CDN'));
          document.head.appendChild(script);
        });
      }

      // Scrub once more before bootstrapping to isolate dynamic package pulls
      try {
        delete window.define;
        delete window.require;
      } catch (e) { }
      window.define = undefined;
      window.require = undefined;

      // Initialize Pyodide instance
      if (!pyodideRef.current) {
        addConsoleLog('Pyodide Core', 'Bootstrapping Python virtual filesystem...', 'info');
        pyodideRef.current = await window.loadPyodide();
        addConsoleLog('Pyodide Core', 'Python environment initialized successfully.', 'info');
      }
    } finally {
      // Always restore global AMD loaders so Monaco Editor can fetch language workers
      if (backupDefine !== undefined) window.define = backupDefine;
      if (backupRequire !== undefined) window.require = backupRequire;
    }

    try {
      const pyodide = pyodideRef.current;

      // Setup standard out redirector
      await pyodide.runPythonAsync(`
import sys
import io
sys.stdout = io.StringIO()
sys.stderr = io.StringIO()
`);

      // Sync project files to Pyodide virtual filesystem to support multi-file imports
      files.forEach(f => {
        if (f.path.includes('/')) {
          const parts = f.path.split('/');
          parts.pop(); // Remove filename
          let currentDir = '';
          for (const part of parts) {
            currentDir = currentDir ? `${currentDir}/${part}` : part;
            try {
              pyodide.FS.mkdir(currentDir);
            } catch (e) {
              // Directory might already exist
            }
          }
        }
        try {
          pyodide.FS.writeFile(f.path, f.content);
        } catch (fsErr) {
          console.error('Failed to write to Pyodide FS:', f.path, fsErr);
        }
      });

      // Run user script
      await pyodide.runPythonAsync(code);

      // Extract buffers
      const stdout = pyodide.runPython('sys.stdout.getvalue()');
      const stderr = pyodide.runPython('sys.stderr.getvalue()');

      if (stdout) {
        addConsoleLog('Python Print', stdout, 'log');
      }
      if (stderr) {
        addConsoleLog('Python Stderr', stderr, 'error');
      }
      if (!stdout && !stderr) {
        addConsoleLog('Console Output', 'Script completed with no standard outputs.', 'info');
      }
    } catch (err) {
      addConsoleLog('Python Exception', err.message, 'error');
    } finally {
      setPythonLoading(false);
    }
  };

  // Helper: Append console messages
  const addConsoleLog = (source, text, type = 'log') => {
    setLogs(prev => [...prev, {
      id: Date.now() + '-' + Math.random(),
      timestamp: new Date().toLocaleTimeString(),
      source,
      text,
      type // log, error, info, system
    }]);
  };

  // Helper: Detect language syntax for Monaco Editor
  const detectLanguage = (path) => {
    if (!path) return 'javascript';
    const ext = path.split('.').pop().toLowerCase();
    switch (ext) {
      case 'html': case 'htm': return 'html';
      case 'css': return 'css';
      case 'py': return 'python';
      case 'js': case 'jsx': case 'mjs': return 'javascript';
      case 'json': return 'json';
      default: return 'plaintext';
    }
  };

  // File Explorer tree compiler from flat files list
  const buildFolderTree = () => {
    const root = { name: 'root', isFolder: true, path: '', children: {} };

    files.forEach(file => {
      const parts = file.path.split('/');
      let current = root;

      parts.forEach((part, idx) => {
        const isLast = idx === parts.length - 1;

        if (!current.children[part]) {
          current.children[part] = {
            name: part,
            path: parts.slice(0, idx + 1).join('/'),
            isFolder: !isLast,
            children: isLast ? null : {},
            file: isLast ? file : null
          };
        }
        current = current.children[part];
      });
    });
    return root;
  };

  // Renders the recursive tree nodes of folders and files
  const renderTree = (node) => {
    // Sort directories first, then files
    const sortedKeys = Object.keys(node.children || {}).sort((a, b) => {
      const nodeA = node.children[a];
      const nodeB = node.children[b];
      if (nodeA.isFolder && !nodeB.isFolder) return -1;
      if (!nodeA.isFolder && nodeB.isFolder) return 1;
      return a.localeCompare(b);
    });

    return sortedKeys.map(key => {
      const child = node.children[key];

      if (child.isFolder) {
        const isExpanded = expandedFolders[child.path];
        return (
          <div key={child.path} className="select-none">
            <div
              onClick={() => setExpandedFolders(prev => ({ ...prev, [child.path]: !isExpanded }))}
              className="flex items-center justify-between px-3 py-1.5 text-slate-400 hover:text-slate-200 hover:bg-slate-900/40 rounded-xl cursor-pointer group text-xs font-semibold"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-slate-650 shrink-0">
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </span>
                <span className="text-slate-500 shrink-0">
                  <Folder className="w-3.5 h-3.5 fill-current" />
                </span>
                <span className="truncate">{child.name}</span>
              </div>

              {/* Folder add buttons */}
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setNewFileInput({ show: true, isFolder: false, dirPath: child.path });
                  }}
                  className="p-1 text-slate-550 hover:text-slate-200 rounded"
                  title="Add file"
                >
                  <FilePlus className="w-3 h-3" />
                </button>
              </div>
            </div>

            {isExpanded && (
              <div className="pl-4 ml-1.5 border-l border-slate-900/80">
                {renderTree(child)}
              </div>
            )}
          </div>
        );
      } else {
        const isFileActive = activeFileId === child.file._id;
        const isRenaming = renamingFileId === child.file._id;

        return (
          <div
            key={child.file._id}
            onClick={() => handleOpenFile(child.file._id)}
            className={`flex items-center justify-between px-3 py-1.5 text-xs font-medium rounded-xl cursor-pointer group transition-colors ${isFileActive
                ? 'bg-violet-600/10 text-violet-400 border border-violet-500/10'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/30 border border-transparent'
              }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <span className={isFileActive ? 'text-violet-400' : 'text-slate-550'}>
                <FileCode className="w-3.5 h-3.5" />
              </span>

              {isRenaming ? (
                <input
                  type="text"
                  value={renameValue}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => submitRename(child.file)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submitRename(child.file);
                    if (e.key === 'Escape') setRenamingFileId(null);
                  }}
                  className="bg-slate-950 border border-violet-500 rounded px-1 text-xs text-white w-full focus:outline-none"
                  autoFocus
                />
              ) : (
                <span className="truncate">{child.name}</span>
              )}
            </div>

            {/* Actions list */}
            {!isRenaming && (
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 shrink-0 ml-1">
                <button
                  onClick={(e) => startRename(e, child.file)}
                  className="p-1 text-slate-500 hover:text-slate-200 rounded"
                  title="Rename"
                >
                  <Settings className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => handleDeleteFile(e, child.file._id, child.file.path)}
                  className="p-1 text-slate-500 hover:text-rose-400 rounded"
                  title="Delete file"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        );
      }
    });
  };

  // Website Builder preview frame renderer
  const generateLiveHtml = () => {
    const htmlFile = files.find(f => f.path === 'index.html');
    const cssFile = files.find(f => f.path === 'styles.css');
    const jsFile = files.find(f => f.path === 'script.js');

    if (!htmlFile) return '';

    let fullContent = htmlFile.content;

    // Inject styles.css custom definitions
    if (cssFile) {
      const styleTag = `<style>\n${cssFile.content}\n</style>`;
      if (fullContent.includes('</head>')) {
        fullContent = fullContent.replace('</head>', `${styleTag}\n</head>`);
      } else {
        fullContent = styleTag + fullContent;
      }
    }

    // Inject script.js interactive behavior
    if (jsFile) {
      // Strip script.js link so it doesn't try to load as external
      fullContent = fullContent.replace(/<script\s+src=["']script\.js["']\s*><\/script>/gi, '');
      const scriptTag = `<script>\n${jsFile.content}\n</script>`;
      if (fullContent.includes('</body>')) {
        fullContent = fullContent.replace('</body>', `${scriptTag}\n</body>`);
      } else {
        fullContent += scriptTag;
      }
    }

    return fullContent;
  };

  if (projectLoading || !project) {
    return (
      <div className="min-h-screen w-screen bg-[#070913] flex flex-col items-center justify-center gap-4 text-slate-500 font-sans">
        <div className="p-3 bg-gradient-to-tr from-violet-600/20 to-indigo-600/20 rounded-2xl border border-violet-500/10 animate-pulse">
          <Loader className="w-8 h-8 text-violet-400 animate-spin" />
        </div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest font-bold text-slate-650">
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <div onKeyDown={handleKeyDown} className="h-screen w-screen bg-[#070913] text-slate-100 flex flex-col overflow-hidden font-sans">
      {/* Header bar */}
      <header className="h-12 border-b border-slate-900 bg-slate-950 flex items-center justify-between px-4 z-10 select-none">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-900 transition-colors"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <span className="text-slate-700">/</span>

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white tracking-tight">{project.name}</span>
              <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${project.type === 'javascript' ? 'bg-yellow-500/10 text-yellow-500 border border-yellow-500/20' :
                  project.type === 'python' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' :
                    'bg-violet-500/10 text-violet-400 border border-violet-500/20'
                }`}>
                {project.type === 'website_builder' ? 'Website' : project.type}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold px-2 py-1 rounded bg-slate-900/60 border border-slate-900">
            <Save className="w-3.5 h-3.5" />
            <span className={saveStatus === 'Unsaved' ? 'text-amber-500' : 'text-slate-400'}>{saveStatus}</span>
          </div>

          {(project.type === 'javascript' || project.type === 'python') && (
            <button
              onClick={handleRunCode}
              disabled={pythonLoading}
              className="py-1.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 active:scale-95 text-white text-xs font-bold rounded-lg shadow-md flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Run</span>
            </button>
          )}
        </div>
      </header>

      {/* Main layout splits */}
      <div className="flex-1 flex overflow-hidden w-full">
        {/* PANEL 1: File Explorer (Left sidebar) */}
        <aside className="w-60 bg-slate-950 border-r border-slate-900 flex flex-col select-none shrink-0">
          <div className="p-3 flex items-center justify-between border-b border-slate-900">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Workspace Files</span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setNewFileInput({ show: true, isFolder: false, dirPath: '' })}
                className="p-1 text-slate-500 hover:text-white rounded hover:bg-slate-900"
                title="New File"
              >
                <FilePlus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* New file input form */}
          {newFileInput.show && (
            <form onSubmit={handleCreateFileSubmit} className="p-2 border-b border-slate-900 bg-slate-950 animate-slide-up">
              <input
                type="text"
                placeholder={newFileInput.isFolder ? "Folder path..." : "File name..."}
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                className="w-full bg-slate-900 border border-violet-600 rounded px-2 py-1 text-xs text-white focus:outline-none"
                autoFocus
                required
              />
              <div className="flex justify-end gap-1 mt-1.5">
                <button
                  type="button"
                  onClick={() => { setNewFileInput({ show: false, isFolder: false, dirPath: '' }); setNewFileName(''); }}
                  className="px-2 py-0.5 rounded text-[10px] text-slate-500 hover:bg-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-2 py-0.5 rounded text-[10px] bg-violet-600 text-white hover:bg-violet-500"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          {/* Directory Tree */}
          <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
            {renderTree(buildFolderTree())}
          </div>
        </aside>

        {/* PANEL 2: Center Editor & Execution Frame */}
        <section className="flex-1 flex flex-col overflow-hidden min-w-0 bg-[#0B0F19]">
          {/* Tab headers */}
          <div className="h-9 bg-slate-950 border-b border-slate-900/60 flex items-center overflow-x-auto select-none shrink-0">
            {openTabs.map(tabId => {
              const file = files.find(f => f._id === tabId);
              if (!file) return null;
              const isTabActive = activeFileId === tabId;

              return (
                <div
                  key={tabId}
                  onClick={() => handleOpenFile(tabId)}
                  className={`h-full px-4 border-r border-slate-900 flex items-center gap-2 cursor-pointer text-xs font-semibold select-none transition-colors border-t-2 ${isTabActive
                      ? 'bg-[#0B0F19] text-white border-t-violet-500'
                      : 'bg-slate-950/80 text-slate-500 border-t-transparent hover:bg-slate-900/40 hover:text-slate-300'
                    }`}
                >
                  <FileCode className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[100px]">{file.name}</span>
                  <button
                    onClick={(e) => handleCloseTab(e, tabId)}
                    className="p-0.5 text-slate-650 hover:text-white rounded hover:bg-slate-900 shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}

            {openTabs.length === 0 && (
              <div className="px-4 text-xs text-slate-600 font-medium">No files open</div>
            )}
          </div>

          {/* Monaco Editor Container */}
          <div className="flex-1 relative overflow-hidden bg-[#0A0D16]">
            {activeFile ? (
              <MonacoEditor
                key={activeFile._id}
                height="100%"
                language={detectLanguage(activeFile.path)}
                theme="vs-dark"
                defaultValue={activeFile.content}
                onChange={handleEditorChange}
                onMount={handleEditorDidMount}
                options={{
                  fontFamily: 'Consolas, Menlo, Monaco, monospace',
                  fontSize: 13,
                  letterSpacing: 0,
                  lineNumbers: 'on',
                  roundedSelection: true,
                  scrollBeyondLastLine: false,
                  readOnly: false,
                  automaticLayout: true,
                  tabSize: 2,
                  cursorBlinking: 'smooth',
                  cursorSmoothCaretAnimation: 'on',
                  minimap: { enabled: false },
                  padding: { top: 12 }
                }}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-600 p-8 select-none">
                <Code className="w-12 h-12 text-slate-800 mb-3" />
                <h3 className="text-sm font-semibold">Welcome to your editor</h3>
                <p className="text-xs text-slate-700 mt-1">Select a file from the explorer sidebar to open it in this panel.</p>
              </div>
            )}
          </div>

          {/* Resize Divider */}
          {project.type !== 'website_builder' ? (
            <div
              onMouseDown={handleConsoleResizeMouseDown}
              className="h-[3px] bg-slate-900 hover:bg-violet-500/80 cursor-ns-resize transition-colors duration-200 shrink-0 z-20"
            />
          ) : (
            <div
              onMouseDown={handlePreviewResizeMouseDown}
              className="h-[3px] bg-slate-900 hover:bg-violet-500/80 cursor-ns-resize transition-colors duration-200 shrink-0 z-20"
            />
          )}

          {/* Output / Console area */}
          {project.type !== 'website_builder' ? (
            <div
              style={{ height: isConsoleMaximized ? '100%' : `${consoleHeight}px` }}
              className="border-t border-slate-900 bg-slate-950 flex flex-col overflow-hidden select-none transition-all duration-200"
            >
              {/* Console header */}
              <div className="h-8 border-b border-slate-900 px-4 flex items-center justify-between shrink-0 bg-slate-950">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <TerminalIcon className="w-3.5 h-3.5 text-violet-400" />
                  <span>Execution Output</span>
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setLogs([]); }}
                    className="p-1 text-slate-550 hover:text-white rounded text-[10px] font-bold uppercase tracking-wider hover:bg-slate-900"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => setIsConsoleMaximized(!isConsoleMaximized)}
                    className="p-1 text-slate-500 hover:text-white rounded hover:bg-slate-900"
                  >
                    {isConsoleMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Console logs */}
              <div className="flex-1 overflow-y-auto p-4 font-mono text-[11px] space-y-1.5 select-text selection:bg-slate-800">
                {pythonLoading && (
                  <div className="text-sky-400 flex items-center gap-2 mb-2">
                    <div className="w-3 h-3 rounded-full border border-sky-400 border-t-transparent animate-spin"></div>
                    <span>Initializing Pyodide sandbox environment...</span>
                  </div>
                )}
                {logs.length === 0 ? (
                  <div className="text-slate-700 italic">No output logs. Click "Run" to execute your program.</div>
                ) : (
                  logs.map(log => (
                    <div key={log.id} className="flex items-start gap-3">
                      <span className="text-slate-650 select-none shrink-0 font-sans">{log.timestamp}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold shrink-0 uppercase ${log.type === 'error' ? 'bg-rose-500/10 text-rose-400' :
                          log.type === 'info' ? 'bg-sky-500/10 text-sky-400' :
                            log.type === 'system' ? 'bg-violet-500/10 text-violet-400' :
                              'bg-slate-900 text-slate-400'
                        }`}>
                        {log.source}
                      </span>
                      <pre className={`whitespace-pre-wrap flex-1 leading-normal ${log.type === 'error' ? 'text-rose-400 font-bold' :
                          log.type === 'info' ? 'text-sky-400' :
                            log.type === 'system' ? 'text-violet-300 font-semibold' :
                              'text-slate-300'
                        }`}>
                        {log.text}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            // Live Preview Frame for Website Builder
            <div
              style={{ height: `${previewHeight}px` }}
              className="border-t border-slate-900 bg-slate-950 flex flex-col overflow-hidden shrink-0"
            >
              {/* Preview header */}
              <div className="h-8 border-b border-slate-900 px-4 flex items-center justify-between shrink-0">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-violet-400" />
                  <span>Live Live Preview</span>
                </span>

                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Live preview sync</span>
                </div>
              </div>

              {/* Preview iframe - dark background, transparent frame and custom loader */}
              <div className="flex-1 bg-[#070913] relative">
                <iframe
                  title="Live Preview"
                  srcDoc={generateLiveHtml()}
                  onLoad={() => setPreviewLoading(false)}
                  className="w-full h-full border-none bg-transparent"
                  style={{ pointerEvents: (isResizingPreview || isResizingChat) ? 'none' : 'auto' }}
                  sandbox="allow-scripts allow-popups"
                />

                {previewLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#070913]/60 backdrop-blur-[2px] pointer-events-none transition-all duration-300">
                    <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-950/80 border border-slate-800/80 rounded-2xl shadow-xl">
                      <Loader className="w-4 h-4 animate-spin text-violet-500" />
                      <span className="text-[10px] font-bold text-slate-300 tracking-wider">Syncing preview...</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Resize Divider */}
        <div
          onMouseDown={handleChatResizeMouseDown}
          className="w-[3px] bg-slate-900 hover:bg-violet-500/80 cursor-ew-resize transition-colors duration-200 shrink-0 z-20"
        />

        {/* PANEL 3: Right Sidebar (Chat & Review Dashboard) */}
        <aside 
          style={{ width: `${chatWidth}px` }}
          className="bg-slate-950 border-l border-slate-900 flex flex-col shrink-0"
        >
          {/* Header tab selector */}
          <div className="h-10 border-b border-slate-900 flex items-center select-none bg-slate-950/80 shrink-0">
            <button
              onClick={() => setActiveRightTab('chat')}
              className={`flex-1 h-full flex items-center justify-center gap-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors border-b-2 ${activeRightTab === 'chat'
                ? 'text-violet-400 border-b-violet-500 bg-slate-900/20'
                : 'text-slate-500 border-b-transparent hover:text-slate-350 hover:bg-slate-900/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Copilot Chat</span>
            </button>
            <button
              onClick={() => setActiveRightTab('review')}
              className={`flex-1 h-full flex items-center justify-center gap-1.5 text-[9px] font-bold uppercase tracking-wider transition-colors border-b-2 ${activeRightTab === 'review'
                ? 'text-violet-400 border-b-violet-500 bg-slate-900/20'
                : 'text-slate-500 border-b-transparent hover:text-slate-350 hover:bg-slate-900/10'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Code Review</span>
            </button>
          </div>

          {activeRightTab === 'chat' ? (
            <>
              {/* Chat Sub-header */}
              <div className="p-3 border-b border-slate-900 flex items-center justify-between select-none shrink-0 bg-slate-950">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                  <span>Workspace Copilot</span>
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded bg-violet-600/10 text-violet-400 font-bold border border-violet-500/10 animate-pulse">
                  GEMINI AI
                </span>
              </div>

              {/* Chat messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center text-slate-600 p-4 select-none">
                    <Sparkles className="w-10 h-10 text-slate-800 mb-3" />
                    <h3 className="text-xs font-semibold">How can I help you build?</h3>
                    <p className="text-[10px] text-slate-750 leading-relaxed max-w-[200px] mt-1.5">
                      I can write code, analyze your files, debug console errors, or modify layout styling.
                    </p>
                  </div>
                ) : (
                  messages.map(msg => (
                    <div
                      key={msg._id}
                      className={`flex flex-col max-w-[85%] ${msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'}`}
                    >
                      <span className="text-[9px] text-slate-500 font-semibold mb-1 uppercase tracking-wider">
                        {msg.role === 'user' ? 'You' : 'Copilot AI'}
                      </span>

                      <div className={`p-3 rounded-2xl text-xs leading-relaxed break-words ${msg.role === 'user'
                          ? 'bg-violet-600 text-white rounded-br-none shadow-md w-full'
                          : 'bg-slate-900 text-slate-300 rounded-bl-none border border-slate-850 w-full'
                        }`}>
                        <div className="prose prose-invert prose-xs whitespace-pre-wrap max-w-full break-words w-full">
                          {renderMarkdown(msg.content)}
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {aiLoading && (
                  <div className="flex flex-col max-w-[85%] mr-auto items-start">
                    <span className="text-[9px] text-slate-500 font-semibold mb-1 uppercase">Copilot AI</span>
                    <div className="bg-slate-900 border border-slate-850 p-3 rounded-2xl rounded-bl-none flex items-center gap-2 text-xs text-slate-500">
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '300ms' }}></span>
                      </div>
                      <span>Thinking & editing...</span>
                    </div>
                  </div>
                )}
                <div ref={chatBottomRef} />
              </div>

              {/* Message input */}
              <form onSubmit={handleSendChat} className="p-3 border-t border-slate-900 bg-slate-950 shrink-0">
                <div className="relative">
                  <input
                    type="text"
                    placeholder={activeFile ? `Ask about ${activeFile.name}...` : "Ask a question..."}
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    className="w-full pl-3 pr-10 py-2.5 bg-slate-900 border border-slate-850 rounded-2xl text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-violet-600/60"
                    disabled={aiLoading}
                  />
                  <button
                    type="submit"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl transition-all active:scale-95 disabled:opacity-50"
                    disabled={!inputMessage.trim() || aiLoading}
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>
            </>
          ) : (
            <>
              {/* Review Sub-header */}
              <div className="p-3 border-b border-slate-900 flex items-center justify-between select-none shrink-0 bg-slate-950">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-violet-400" />
                  <span>AI Quality Inspector</span>
                </span>
                <span className="text-[9px] px-2 py-0.5 rounded bg-violet-600/10 text-violet-400 font-bold border border-violet-500/10 animate-pulse">
                  GEMINI AI
                </span>
              </div>

              {/* Review Main View */}
              {reviewLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4 select-none">
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-4 border-violet-500/20 border-t-violet-500 animate-spin"></div>
                    <Sparkles className="w-6 h-6 text-violet-400 animate-pulse" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-200">Analyzing active file...</h4>
                    <p className="text-[10px] text-slate-500 leading-normal max-w-[200px]">
                      Copilot is inspecting code complexity, vulnerabilities, and algorithms.
                    </p>
                  </div>
                </div>
              ) : !projectReview ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-4 select-none">
                  <div className="p-4 bg-violet-600/5 border border-violet-500/10 rounded-2xl">
                    <Shield className="w-8 h-8 text-slate-700" />
                  </div>
                  <div className="space-y-1.5">
                    <h4 className="text-xs font-bold text-slate-200">Run Code Review</h4>
                    <p className="text-[10px] text-slate-500 leading-relaxed max-w-[200px]">
                      Get instant grade scores and automated refactoring suggestions for all project files.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunCodeReview}
                    className="w-full py-2.5 px-4 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg active:scale-95 transition-all cursor-pointer"
                  >
                    Analyze Project Files
                  </button>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {/* Overall Score Dial */}
                  <div className="bg-slate-900/40 border border-slate-900 rounded-2xl p-4 flex items-center gap-4 select-none">
                    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                      <svg className="w-full h-full transform -rotate-90">
                        <circle cx="28" cy="28" r="23" stroke="#1e293b" strokeWidth="3" fill="transparent" />
                        <circle 
                          cx="28" 
                          cy="28" 
                          r="23" 
                          stroke="url(#score-grad)" 
                          strokeWidth="3" 
                          fill="transparent" 
                          strokeDasharray={2 * Math.PI * 23}
                          strokeDashoffset={2 * Math.PI * 23 - (projectReview.score / 100) * (2 * Math.PI * 23)}
                          strokeLinecap="round"
                          className="transition-all duration-1000 ease-out"
                        />
                        <defs>
                          <linearGradient id="score-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#8b5cf6" />
                            <stop offset="100%" stopColor="#6366f1" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <span className="absolute text-xs font-extrabold text-white">{projectReview.score}</span>
                    </div>
                    
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Health Score</div>
                      <p className="text-[10px] text-slate-400 leading-normal line-clamp-2">{projectReview.summary}</p>
                    </div>
                  </div>

                  {/* Individual metrics list */}
                  <div className="grid grid-cols-3 gap-1.5 select-none">
                    {Object.entries(projectReview.metrics).map(([key, item]) => {
                      const label = key.toUpperCase();
                      const color = item.score >= 90 ? 'text-emerald-400 bg-emerald-500/5 border-emerald-500/10' :
                                    item.score >= 80 ? 'text-amber-400 bg-amber-500/5 border-amber-500/10' :
                                                       'text-rose-400 bg-rose-500/5 border-rose-500/10';
                      return (
                        <div key={key} className={`border rounded-xl py-2 flex flex-col items-center justify-center text-center ${color}`}>
                          <span className="text-[7px] font-bold uppercase tracking-wider opacity-60 mb-0.5">{label}</span>
                          <span className="text-sm font-black tracking-tight">{item.grade}</span>
                          <span className="text-[8px] font-bold mt-0.5 opacity-80">{item.score}%</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Suggestions list */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[8px] font-bold text-slate-500 uppercase tracking-widest px-1 select-none">
                      <span>Suggestions ({projectReview.suggestions.length})</span>
                      {projectReview.suggestions.length === 0 && <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Clean Project</span>}
                    </div>

                    {projectReview.suggestions.length === 0 ? (
                      <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4 text-center space-y-1.5 select-none">
                        <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto" />
                        <h5 className="text-[10px] font-bold text-slate-200">No issues found</h5>
                        <p className="text-[9px] text-slate-500 max-w-[200px] mx-auto leading-normal">Your project files are fully optimized, secure, and read perfectly. Exceptional work!</p>
                      </div>
                    ) : (
                      projectReview.suggestions.map(s => {
                        const isExpanded = expandedSuggestions[s.id];
                        const categoryColor = s.category === 'security' ? 'bg-rose-500' :
                                              s.category === 'performance' ? 'bg-amber-500' : 'bg-violet-500';
                        const impactColor = s.impact === 'high' ? 'text-rose-400 border-rose-500/20 bg-rose-500/5' :
                                            s.impact === 'medium' ? 'text-amber-400 border-amber-500/20 bg-amber-500/5' :
                                                                    'text-violet-400 border-violet-500/20 bg-violet-500/5';
                        return (
                          <div key={s.id} className="bg-slate-900/30 border border-slate-900 rounded-xl overflow-hidden">
                            {/* Card header */}
                            <div 
                              onClick={() => setExpandedSuggestions(prev => ({ ...prev, [s.id]: !isExpanded }))}
                              className="p-3 cursor-pointer hover:bg-slate-900/50 flex items-start gap-2.5 transition-colors select-none"
                            >
                              <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${categoryColor}`}></span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                  <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider border ${impactColor}`}>
                                    {s.impact}
                                  </span>
                                  <span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider">
                                    {s.category}
                                  </span>
                                  {s.path && (
                                    <span className="text-[8px] px-1.5 py-0.2 rounded font-bold bg-slate-800 text-slate-300 border border-slate-700 max-w-[120px] truncate" title={s.path}>
                                      {s.path}
                                    </span>
                                  )}
                                </div>
                                <h5 className="text-[10px] font-bold text-slate-200 leading-snug line-clamp-1">{s.title}</h5>
                              </div>
                              <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isExpanded ? 'transform rotate-180' : ''}`} />
                            </div>

                            {/* Expanded content */}
                            {isExpanded && (
                              <div className="px-3 pb-3 border-t border-slate-900 bg-slate-900/10 space-y-3 pt-2.5">
                                <p className="text-[9px] text-slate-400 leading-normal select-text">{s.description}</p>
                                
                                {/* Diff Blocks */}
                                <div className="rounded-lg overflow-hidden border border-slate-900 text-[9px] font-mono leading-normal select-text">
                                  <div className="bg-slate-900/60 p-1.5 text-[8px] font-bold text-slate-500 border-b border-slate-950 uppercase select-none">
                                    Original Code
                                  </div>
                                  <pre className="p-2 bg-rose-950/20 text-rose-305 whitespace-pre-wrap break-all border-b border-slate-950">
                                    - {s.originalCode}
                                  </pre>
                                  
                                  <div className="bg-slate-900/60 p-1.5 text-[8px] font-bold text-slate-500 border-b border-slate-950 uppercase select-none">
                                    Proposed Fix
                                  </div>
                                  <pre className="p-2 bg-emerald-950/20 text-emerald-305 whitespace-pre-wrap break-all">
                                    + {s.refactoredCode}
                                  </pre>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleApplyReviewFix(s);
                                  }}
                                  className="w-full py-1.5 px-3 bg-violet-600 hover:bg-violet-500 text-white text-[9px] font-bold rounded-lg shadow flex items-center justify-center gap-1 select-none active:scale-98 cursor-pointer"
                                >
                                  <Zap className="w-3 h-3 fill-current" />
                                  <span>Apply Refactoring</span>
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                  
                  {/* Recalculate review button */}
                  <button
                    type="button"
                    onClick={handleRunCodeReview}
                    className="w-full py-2 px-3 border border-slate-900 hover:border-slate-800 hover:bg-slate-900/20 text-slate-400 hover:text-slate-200 text-[9px] font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 select-none cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Re-run Analysis</span>
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>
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
