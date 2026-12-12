const https = require('https');
const db = require('../config/db');

const pool = db.pool || db;

const DEFAULT_MD_WHATSAPP = '917812864905';
const DEFAULT_HR_WHATSAPP = '919489510499';

const normalizePhoneDigits = (raw) => {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return DEFAULT_MD_WHATSAPP;
  if (digits.length === 10) return `91${digits}`;
  return digits;
};

const getMdWhatsappConfig = async () => {
  let profile = {};
  try {
    const res = await pool.query(`SELECT value FROM system_settings WHERE key = 'company_profile' LIMIT 1`);
    if (res.rows.length > 0 && res.rows[0].value) {
      profile = typeof res.rows[0].value === 'string'
        ? JSON.parse(res.rows[0].value)
        : res.rows[0].value;
    }
  } catch (err) {
    console.warn('Could not load company_profile for MD WhatsApp config:', err.message);
  }

  const mdNumber = normalizePhoneDigits(
    profile.mdWhatsappNumber || process.env.MD_WHATSAPP_NUMBER || DEFAULT_MD_WHATSAPP
  );
  const callmebotApiKey = String(
    profile.mdWhatsappApiKey || process.env.MD_CALLMEBOT_APIKEY || ''
  ).trim();
  const mdWhatsappProvider = String(profile.mdWhatsappProvider || 'callmebot').toLowerCase();

  const metaToken = String(process.env.WHATSAPP_CLOUD_TOKEN || '').trim();
  const metaPhoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();

  return {
    mdNumber,
    callmebotApiKey,
    mdWhatsappProvider,
    metaToken,
    metaPhoneNumberId,
    mdName: profile.mdName || 'Kirubakaran (MD)',
  };
};

const formatBlockedLoginMessage = ({
  name = 'Unknown User',
  identifier = '-',
  employeeId = '-',
  email = '-',
  role = 'Employee',
  status = 'Inactive',
  clientIp = '-',
  attemptedAt = new Date(),
}) => {
  const istTime = new Date(attemptedAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const normalizedStatus = String(status || 'Inactive').toUpperCase();
  const empIdDisplay = employeeId && employeeId !== '-' ? employeeId : identifier;

  return [
    `SECURITY ALERT - CodeThrive HR Portal`,
    ``,
    `Blocked Login Attempt (${normalizedStatus} Account)`,
    `Name: ${name}`,
    `Employee ID: ${empIdDisplay}`,
    `Email / Login Input: ${email && email !== '-' ? email : identifier}`,
    `Role: ${role}`,
    `Account Status: ${normalizedStatus}`,
    `Attempt Time (IST): ${istTime}`,
    `Client IP: ${clientIp || 'Unknown'}`,
    ``,
    `Login was automatically denied by portal security.`,
  ].join('\n');
};

const httpsRequest = (url, options = {}, body = null, timeoutMs = 4500) =>
  new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        resolve({ statusCode: res.statusCode || 0, body: data });
      });
    });

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    });
    req.on('error', reject);

    if (body) req.write(body);
    req.end();
  });

const sendWhatsappViaCallMeBot = async (phoneDigits, apiKey, text) => {
  const cleanPhone = normalizePhoneDigits(phoneDigits);
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cleanPhone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apiKey)}`;
  const result = await httpsRequest(url, { method: 'GET' });
  if (result.statusCode >= 200 && result.statusCode < 300) {
    return { sent: true, provider: 'callmebot', response: result.body.slice(0, 200) };
  }
  return {
    sent: false,
    provider: 'callmebot',
    reason: `HTTP ${result.statusCode}: ${result.body.slice(0, 160)}`,
  };
};

const sendWhatsappViaTextMeBot = async (phoneDigits, apiKey, text) => {
  const cleanPhone = `+${normalizePhoneDigits(phoneDigits)}`;
  const url = `https://api.textmebot.com/send.php?recipient=${encodeURIComponent(cleanPhone)}&apikey=${encodeURIComponent(apiKey)}&text=${encodeURIComponent(text)}`;
  const result = await httpsRequest(url, { method: 'GET' });
  if (result.statusCode >= 200 && result.statusCode < 300) {
    return { sent: true, provider: 'textmebot', response: result.body.slice(0, 200) };
  }
  return {
    sent: false,
    provider: 'textmebot',
    reason: `HTTP ${result.statusCode}: ${result.body.slice(0, 160)}`,
  };
};

const sendWhatsappViaMetaCloud = async (phoneDigits, metaPhoneNumberId, metaToken, text) => {
  const cleanPhone = normalizePhoneDigits(phoneDigits);
  const url = `https://graph.facebook.com/v19.0/${encodeURIComponent(metaPhoneNumberId)}/messages`;
  const payload = JSON.stringify({
    messaging_product: 'whatsapp',
    to: cleanPhone,
    type: 'text',
    text: { body: text },
  });

  const result = await httpsRequest(
    url,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${metaToken}`,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
      },
    },
    payload
  );

  if (result.statusCode >= 200 && result.statusCode < 300) {
    return { sent: true, provider: 'meta_cloud', response: result.body.slice(0, 200) };
  }
  return {
    sent: false,
    provider: 'meta_cloud',
    reason: `HTTP ${result.statusCode}: ${result.body.slice(0, 160)}`,
  };
};

const sendMDWhatsappAlert = async (payload, overrideConfig = null) => {
  const config = overrideConfig || (await getMdWhatsappConfig());
  const mdNumber = normalizePhoneDigits(config.mdNumber || DEFAULT_MD_WHATSAPP);
  const text = typeof payload === 'string' ? payload : formatBlockedLoginMessage(payload || {});
  const waMeUrl = `https://wa.me/${mdNumber}?text=${encodeURIComponent(text)}`;

  if (config.metaToken && config.metaPhoneNumberId) {
    try {
      const res = await sendWhatsappViaMetaCloud(
        mdNumber,
        config.metaPhoneNumberId,
        config.metaToken,
        text
      );
      if (res.sent) return { ...res, mdNumber, previewText: text, waMeUrl };
    } catch (err) {
      console.error('Meta WhatsApp delivery error:', err.message);
    }
  }

  if (config.callmebotApiKey) {
    const chosenProvider = (config.mdWhatsappProvider || 'callmebot').toLowerCase();
    try {
      const res = chosenProvider === 'textmebot'
        ? await sendWhatsappViaTextMeBot(mdNumber, config.callmebotApiKey, text)
        : await sendWhatsappViaCallMeBot(mdNumber, config.callmebotApiKey, text);
      return { ...res, mdNumber, previewText: text, waMeUrl };
    } catch (err) {
      console.error(`${chosenProvider} WhatsApp delivery error:`, err.message);
      return {
        sent: false,
        provider: chosenProvider,
        reason: err.message,
        mdNumber,
        previewText: text,
        waMeUrl,
      };
    }
  }

  return {
    sent: false,
    provider: 'none',
    reason: 'MD WhatsApp API key (CallMeBot) is not configured yet in Admin Settings.',
    mdNumber,
    previewText: text,
    waMeUrl,
  };
};

const getHrWhatsappConfig = async () => {
  const mdConfig = await getMdWhatsappConfig();
  let profile = {};
  try {
    const res = await pool.query(`SELECT value FROM system_settings WHERE key = 'company_profile' LIMIT 1`);
    if (res.rows.length > 0 && res.rows[0].value) {
      profile = typeof res.rows[0].value === 'string'
        ? JSON.parse(res.rows[0].value)
        : res.rows[0].value;
    }
  } catch (err) {
    // fallback safely
  }

  const hrNumber = normalizePhoneDigits(
    profile.hrWhatsappNumber || process.env.HR_WHATSAPP_NUMBER || DEFAULT_HR_WHATSAPP
  );
  const hrApiKey = String(
    profile.hrWhatsappApiKey || process.env.HR_CALLMEBOT_APIKEY || mdConfig.callmebotApiKey || ''
  ).trim();

  return {
    hrNumber,
    callmebotApiKey: hrApiKey,
    provider: String(profile.hrWhatsappProvider || mdConfig.mdWhatsappProvider || 'callmebot').toLowerCase(),
    metaToken: mdConfig.metaToken,
    metaPhoneNumberId: mdConfig.metaPhoneNumberId,
  };
};

const formatLeaveApplicationMessage = ({
  name = 'Employee',
  employeeId = '-',
  role = 'Employee',
  leaveType = 'Casual',
  startDate = '-',
  endDate = '-',
  daysCount = 1,
  reason = '-',
}) => {
  return [
    `NEW LEAVE APPLICATION SUBMITTED`,
    ``,
    `APPLICANT DETAILS:`,
    `Name: ${name}`,
    `Employee ID: ${employeeId}`,
    `Role: ${role}`,
    ``,
    `TIME-OFF DETAILS:`,
    `Leave Category: ${leaveType}`,
    `Start Date: ${startDate}`,
    `End Date: ${endDate}`,
    `Total Duration: ${daysCount} ${daysCount === 1 ? 'Day' : 'Days'}`,
    `Reason / Notes: ${reason}`,
  ].join('\n');
};

const sendHRWhatsappAlert = async (payload) => {
  const config = await getHrWhatsappConfig();
  const hrNumber = normalizePhoneDigits(config.hrNumber || DEFAULT_HR_WHATSAPP);
  const text = typeof payload === 'string' ? payload : formatLeaveApplicationMessage(payload || {});
  const waMeUrl = `https://api.whatsapp.com/send?phone=${hrNumber}&text=${encodeURIComponent(text)}`;

  if (config.metaToken && config.metaPhoneNumberId) {
    try {
      const res = await sendWhatsappViaMetaCloud(hrNumber, config.metaPhoneNumberId, config.metaToken, text);
      if (res.sent) return { ...res, hrNumber, previewText: text, waMeUrl };
    } catch (err) {
      console.error('Meta HR WhatsApp delivery error:', err.message);
    }
  }

  if (config.callmebotApiKey) {
    try {
      const res = config.provider === 'textmebot'
        ? await sendWhatsappViaTextMeBot(hrNumber, config.callmebotApiKey, text)
        : await sendWhatsappViaCallMeBot(hrNumber, config.callmebotApiKey, text);
      return { ...res, hrNumber, previewText: text, waMeUrl };
    } catch (err) {
      console.error('HR WhatsApp delivery error:', err.message);
      return { sent: false, provider: config.provider, reason: err.message, hrNumber, previewText: text, waMeUrl };
    }
  }

  return {
    sent: false,
    provider: 'wa.me',
    hrNumber,
    previewText: text,
    waMeUrl,
  };
};

module.exports = {
  DEFAULT_MD_WHATSAPP,
  DEFAULT_HR_WHATSAPP,
  normalizePhoneDigits,
  getMdWhatsappConfig,
  getHrWhatsappConfig,
  formatBlockedLoginMessage,
  formatLeaveApplicationMessage,
  sendWhatsappViaCallMeBot,
  sendWhatsappViaTextMeBot,
  sendMDWhatsappAlert,
  sendHRWhatsappAlert,
};
