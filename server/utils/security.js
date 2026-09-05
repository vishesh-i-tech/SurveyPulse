/**
 * SurveyPulse Security & Sanitization Utilities
 */

/**
 * Sanitize string against XSS, HTML injection, and control characters
 */
export function sanitizeString(val, maxLen = 2000) {
  if (typeof val !== 'string') return val;
  return val
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // remove script tags
    .replace(/<[^>]+>/g, '') // strip all HTML tags
    .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F\u007F]/g, '') // strip control chars
    .trim()
    .slice(0, maxLen);
}

/**
 * Recursively sanitize all strings inside an object or array
 */
export function sanitizeObject(data) {
  if (!data) return data;
  if (typeof data === 'string') return sanitizeString(data);
  if (Array.isArray(data)) return data.map(sanitizeObject);
  if (typeof data === 'object') {
    const clean = {};
    for (const [key, value] of Object.entries(data)) {
      clean[key] = sanitizeObject(value);
    }
    return clean;
  }
  return data;
}

/**
 * Validate email format
 */
export function validateEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const re = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
  return re.test(email.trim().toLowerCase()) && email.length <= 254;
}

/**
 * Validate password requirements:
 * - Minimum 8 characters
 * - At least 1 digit
 * - At least 1 special character
 */
export function validatePassword(password) {
  if (!password || typeof password !== 'string') return 'Password is required.';
  if (password.length < 8) return 'Password must be at least 8 characters long.';
  if (password.length > 128) return 'Password must not exceed 128 characters.';
  if (!/[0-9]/.test(password)) return 'Password must contain at least 1 number.';
  if (!/[!@#$%^&*(),.?":{}|<>_\-+=[\]\\]/.test(password)) {
    return 'Password must contain at least 1 special character.';
  }
  return null;
}

/**
 * Validate positive number (> 0)
 */
export function validatePositiveNumber(val, fieldName = 'Amount') {
  const num = Number(val);
  if (val === undefined || val === null || val === '' || isNaN(num) || !isFinite(num) || num <= 0) {
    return `${fieldName} must be a positive number greater than 0.`;
  }
  if (num > 1000000000) {
    return `${fieldName} exceeds maximum allowed value.`;
  }
  return null;
}

/**
 * Validate non-negative number (>= 0)
 */
export function validateNonNegativeNumber(val, fieldName = 'Value') {
  const num = Number(val);
  if (val === undefined || val === null || val === '' || isNaN(num) || !isFinite(num) || num < 0) {
    return `${fieldName} must be 0 or greater.`;
  }
  if (num > 1000000000) {
    return `${fieldName} exceeds maximum allowed value.`;
  }
  return null;
}

/**
 * Validate ISO Date (YYYY-MM-DD or full ISO)
 */
export function validateIsoDate(dateStr, fieldName = 'Date') {
  if (!dateStr || typeof dateStr !== 'string') return `${fieldName} is required.`;
  const parsed = Date.parse(dateStr);
  if (isNaN(parsed)) return `${fieldName} is not a valid date.`;
  const year = new Date(parsed).getFullYear();
  if (year < 2000 || year > 2100) return `${fieldName} year is out of valid range.`;
  return null;
}

/**
 * Validate allowed enum values
 */
export function validateEnum(val, allowedArray, fieldName = 'Field') {
  if (!allowedArray.includes(val)) {
    return `Invalid ${fieldName}. Allowed values: ${allowedArray.join(', ')}`;
  }
  return null;
}
