export const OWNER_EMAIL = (process.env.ADMIN_EMAIL || 'aboodnjoum2000@gmail.com').trim().toLowerCase();
export const PUBLIC_VIEWING = process.env.PUBLIC_VIEWING !== 'false';
export const DATA_DIR = process.env.DATA_DIR || './data';
export const PORT = Number(process.env.PORT || 8080);
export const IS_PRODUCTION = process.env.NODE_ENV === 'production';
export const APP_ORIGIN = process.env.RENDER_EXTERNAL_URL || (process.env.RAILWAY_PUBLIC_DOMAIN ? 'https://' + process.env.RAILWAY_PUBLIC_DOMAIN : (process.env.APP_ORIGIN || `http://localhost:${PORT}`));
