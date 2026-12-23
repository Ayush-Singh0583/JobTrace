// Headers that tell the browser to be strict with our answers. The API only sends data (JSON and a CSV
// file), never pages, so everything a page could do is switched off.
// (The pages of the site come from Vercel. Their headers are in client/vercel.json.)
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', // believe the type we say, do not guess that it is a page or a script
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", // load nothing, and never inside another site
  'X-Frame-Options': 'DENY', // the same "not inside another site" for old browsers
  'Referrer-Policy': 'no-referrer', // do not tell other sites which address you came from
  'Strict-Transport-Security': 'max-age=31536000', // for a year, only use https here
  'Cache-Control': 'no-store', // personal data: do not keep a copy in the browser or on the way
};

function securityHeaders(req, res, next) {
  res.set(HEADERS);
  next();
}

module.exports = securityHeaders;
