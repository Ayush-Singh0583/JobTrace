// "  Me@Mail.COM " -> "me@mail.com". Anything that is not text becomes '' (and fails the "required" rule).
function cleanEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

module.exports = cleanEmail;
