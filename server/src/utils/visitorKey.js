const { ipKeyGenerator } = require('express-rate-limit');

// "Which visitor sent this request?" Both rate limiters count per visitor, so this has to be right.
//
// On Render a request passes through Cloudflare and Render's own proxies before it reaches us. The
// address we see (req.ip) is then the address of a proxy, and it changes from request to request.
// Cloudflare writes the visitor's real address in the CF-Connecting-IP header, and it refuses a request
// in which the visitor filled in that header themselves.
// Render sets RENDER=true on its servers. Anywhere else anybody could fake the header, so it is ignored.
function visitorKey(req) {
  const realAddress = process.env.RENDER === 'true' ? req.get('CF-Connecting-IP') : undefined;
  // ipKeyGenerator: one home has millions of IPv6 addresses, so those are counted together.
  return ipKeyGenerator(realAddress || req.ip);
}

module.exports = visitorKey;
