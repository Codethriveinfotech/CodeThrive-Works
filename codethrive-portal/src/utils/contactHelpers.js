/**
 * Contact Action Helpers
 * Provides cross-platform handling for direct email compose and phone actions (WhatsApp & Calls)
 */

const COMPANY_OFFICIAL_EMAIL = 'codethriveinfotech@gmail.com';

/**
 * Directly opens email composer for the given address using the company's official Gmail account.
 * On desktop browsers, opens Gmail web composer authenticated as codethriveinfotech@gmail.com.
 * On mobile devices, triggers native mail client via mailto: protocol.
 */
export const openDirectEmail = (email, e, fromEmail = COMPANY_OFFICIAL_EMAIL) => {
  if (e) {
    if (typeof e.preventDefault === 'function') e.preventDefault();
    if (typeof e.stopPropagation === 'function') e.stopPropagation();
  }
  if (!email || email === 'N/A' || email === 'No Email') return;

  const sender = (fromEmail || COMPANY_OFFICIAL_EMAIL).trim();
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  
  if (isMobile) {
    window.location.href = `mailto:${email}`;
  } else {
    // Open Gmail web compose under the official company account (authuser targets that Gmail session)
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&authuser=${encodeURIComponent(sender)}&to=${encodeURIComponent(email)}`;
    const newTab = window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    
    // In case popup blockers prevent opening new tab, fallback gracefully to mailto
    if (!newTab || newTab.closed || typeof newTab.closed === 'undefined') {
      window.location.href = `mailto:${email}`;
    }
  }
};

/**
 * Normalizes phone numbers for WhatsApp direct chat link (adds '91' for 10-digit Indian numbers).
 */
export const cleanPhoneNumberForWhatsApp = (phone) => {
  if (!phone) return '';
  const digits = String(phone).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
};
