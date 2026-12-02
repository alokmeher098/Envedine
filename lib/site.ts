// Business details shown on the website. Set them in the server's .env file.
export const site = {
  name: 'Envedine',
  tagline: 'Every order, straight to the kitchen.',
  url: process.env.APP_URL || 'http://localhost:3000',
  company: process.env.COMPANY_NAME || 'Envedine',
  phone: process.env.CONTACT_PHONE || '',
  email: process.env.CONTACT_EMAIL || '',
  address: process.env.COMPANY_ADDRESS || '',
  upiId: process.env.ENVEDINE_UPI_ID || '',
  upiName: process.env.ENVEDINE_UPI_NAME || 'Envedine',
  // DPDP Act 2023 / IT Rules: a named person who answers privacy questions and complaints.
  grievance: {
    name: process.env.GRIEVANCE_OFFICER_NAME || '',
    email: process.env.GRIEVANCE_EMAIL || process.env.CONTACT_EMAIL || '',
    phone: process.env.GRIEVANCE_PHONE || process.env.CONTACT_PHONE || '',
  },
};

// Change this when the privacy notice changes; owners are asked to accept the new version.
export const PRIVACY_VERSION = '2026-12-02';
// We answer data-rights requests and grievances within this many days.
export const GRIEVANCE_DAYS = 30;
// Guest names and order notes are removed this many days after the order.
export const GUEST_DATA_DAYS = 90;
