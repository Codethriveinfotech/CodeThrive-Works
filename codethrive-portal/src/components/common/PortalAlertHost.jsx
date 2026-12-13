import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import './PortalAlertHost.css';

const classifyMessage = (rawMsg) => {
  const msg = String(rawMsg ?? '').trim();
  const lower = msg.toLowerCase();

  if (
    !lower.includes('account settings updated') &&
    (
      lower.includes('is blocked') ||
      lower.includes('account blocked') ||
      lower.includes('has been blocked') ||
      lower.includes('login blocked') ||
      lower.includes('nothing can be') ||
      lower.includes('cannot be created') ||
      lower.includes('cannot be assigned') ||
      lower.includes('cannot be sent') ||
      lower.includes('cannot be uploaded') ||
      lower.includes('cannot be submitted') ||
      lower.includes('suspended') ||
      lower.includes('disabled')
    )
  ) {
    return {
      variant: 'danger',
      title: 'Account Blocked',
      tag: 'CodeThrive Infotech Portal • Restricted'
    };
  }

  if (
    lower.includes('failed') ||
    lower.includes('error') ||
    lower.includes('cannot ') ||
    lower.includes('unable to') ||
    lower.includes('denied') ||
    lower.includes('not found') ||
    lower.includes('unauthorized') ||
    lower.includes('not allowed') ||
    lower.includes('restricted')
  ) {
    return {
      variant: 'danger',
      title: 'Action Failed',
      tag: 'CodeThrive Infotech Portal • Error'
    };
  }

  if (
    lower.includes('please ') ||
    lower.includes('required') ||
    lower.includes('invalid') ||
    lower.includes('select ') ||
    lower.includes('missing') ||
    lower.includes('warning')
  ) {
    return {
      variant: 'warning',
      title: 'Attention Required',
      tag: 'CodeThrive Infotech Portal • Validation'
    };
  }

  if (
    msg.startsWith('✅') ||
    msg.startsWith('✓') ||
    lower.includes('success') ||
    lower.includes('saved') ||
    lower.includes('updated') ||
    lower.includes('approved') ||
    lower.includes('submitted') ||
    lower.includes('created') ||
    lower.includes('deleted') ||
    lower.includes('assigned') ||
    lower.includes('generated') ||
    lower.includes('disbursed') ||
    lower.includes('marked as') ||
    lower.includes('set to')
  ) {
    return {
      variant: 'success',
      title: 'Completed Successfully',
      tag: 'CodeThrive Infotech Portal • Confirmation'
    };
  }

  return {
    variant: 'info',
    title: 'Portal Notice',
    tag: 'CodeThrive Infotech Portal • Notification'
  };
};

const PortalAlertHost = () => {
  const [queue, setQueue] = useState([]);

  const dismissCurrent = useCallback(() => {
    setQueue((prev) => prev.slice(1));
  }, []);

  useEffect(() => {
    const nativeAlert = window.alert;

    window.alert = (msg) => {
      const cleanText = String(msg ?? '').replace(/^[✅✓]\s*/, '').trim() || 'Notification';
      const meta = classifyMessage(msg);
      setQueue((prev) => [...prev, { id: Date.now() + Math.random(), text: cleanText, ...meta }]);
    };

    return () => {
      window.alert = nativeAlert;
    };
  }, []);

  const current = queue[0] || null;

  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        dismissCurrent();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, dismissCurrent]);

  const renderIcon = (variant) => {
    if (variant === 'success') return <CheckCircle2 size={28} />;
    if (variant === 'danger') return <XCircle size={28} />;
    if (variant === 'warning') return <AlertTriangle size={28} />;
    return <Info size={28} />;
  };

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          className="ct-alert-overlay"
          onClick={dismissCurrent}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <motion.div
            key={current.id}
            className={`ct-alert-card ${current.variant}`}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.93, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.93, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <button type="button" className="ct-alert-close-btn" onClick={dismissCurrent} title="Close">
              <X size={16} />
            </button>

            <div className={`ct-alert-icon-ring ${current.variant}`}>
              {renderIcon(current.variant)}
            </div>

            <span className="ct-alert-tag">{current.tag}</span>
            <h3 className="ct-alert-title">{current.title}</h3>
            <p className="ct-alert-message">{current.text}</p>

            <button
              type="button"
              className={`ct-alert-ok-btn ${current.variant}`}
              onClick={dismissCurrent}
              autoFocus
            >
              OK
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PortalAlertHost;
