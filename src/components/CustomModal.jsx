import React, { useEffect, useRef } from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, HelpCircle, X } from 'lucide-react';

export default function CustomModal({
  isOpen,
  onClose,
  title,
  message,
  type = 'alert', // 'success' | 'error' | 'warning' | 'confirm' | 'alert'
  onConfirm,
  confirmText = 'OK',
  cancelText = 'Cancel',
  confirmColor = ''
}) {
  const modalRef = useRef(null);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (type === 'confirm' && onConfirm) {
          onConfirm();
        } else {
          onClose();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    // Focus the modal container for keyboard access
    if (modalRef.current) {
      modalRef.current.focus();
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, type, onConfirm, onClose]);

  if (!isOpen) return null;

  // Icon configuration based on type
  const getIcon = () => {
    switch (type) {
      case 'success':
        return (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-2xl">
            <CheckCircle2 className="w-8 h-8" />
          </div>
        );
      case 'error':
        return (
          <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl">
            <AlertCircle className="w-8 h-8" />
          </div>
        );
      case 'warning':
        return (
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-2xl">
            <AlertTriangle className="w-8 h-8" />
          </div>
        );
      case 'confirm':
        return (
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-2xl">
            <HelpCircle className="w-8 h-8" />
          </div>
        );
      default:
        return (
          <div className="p-3 bg-slate-500/10 border border-slate-500/20 text-slate-400 rounded-2xl">
            <AlertCircle className="w-8 h-8" />
          </div>
        );
    }
  };

  // Get confirm button default styles based on type
  const getConfirmButtonStyles = () => {
    if (confirmColor) return confirmColor;
    
    switch (type) {
      case 'success':
        return 'bg-gradient-to-tr from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-950/20 border border-emerald-500/20';
      case 'error':
        return 'bg-gradient-to-tr from-rose-600 to-pink-600 hover:from-rose-500 hover:to-pink-500 text-white shadow-lg shadow-rose-950/20 border border-rose-500/20';
      case 'warning':
      case 'confirm':
        return 'bg-gradient-to-tr from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-lg shadow-indigo-950/20 border border-indigo-500/20';
      default:
        return 'bg-gradient-to-tr from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-lg shadow-violet-950/20 border border-violet-500/20';
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div 
        ref={modalRef}
        tabIndex="-1"
        className="w-full max-w-md bg-slate-900/90 border border-slate-800/80 rounded-3xl p-6 shadow-2xl backdrop-blur-md relative overflow-hidden focus:outline-none animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle decorative glow */}
        <div className="absolute -top-12 -left-12 w-24 h-24 rounded-full bg-violet-600/10 blur-2xl pointer-events-none"></div>
        <div className="absolute -bottom-12 -right-12 w-24 h-24 rounded-full bg-indigo-600/10 blur-2xl pointer-events-none"></div>

        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-slate-500 hover:text-slate-350 hover:bg-slate-800/40 rounded-xl transition-all"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header Content */}
        <div className="flex flex-col items-center text-center mt-2 mb-6">
          {getIcon()}
          <h3 className="text-lg font-bold text-white mt-4 tracking-tight">{title}</h3>
          <p className="text-sm text-slate-400 mt-2 font-medium leading-relaxed max-w-sm whitespace-pre-line">{message}</p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-3 w-full">
          {type === 'confirm' && (
            <button
              onClick={onClose}
              className="flex-1 py-3 px-4 bg-slate-950 border border-slate-800/80 hover:bg-slate-900 text-sm font-semibold text-slate-300 rounded-2xl focus:outline-none focus:ring-1 focus:ring-slate-700 transition-all"
            >
              {cancelText}
            </button>
          )}
          <button
            onClick={() => {
              if (type === 'confirm' && onConfirm) {
                onConfirm();
              } else {
                onClose();
              }
            }}
            className={`flex-1 py-3 px-4 text-sm font-semibold rounded-2xl focus:outline-none focus:ring-1 focus:ring-violet-500 transition-all ${getConfirmButtonStyles()}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
