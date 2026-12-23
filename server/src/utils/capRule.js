const { PLACEMENT_CAP_LPA } = require('../config/constants');
const sendError = require('./sendError');

// The 8 LPA question. A student who is placed at or above the cap cannot sit later drives at our college,
// so the page asks "are you sure?" before such a drive moves to "applied". It then sends
// confirmAboveCap: true. The server checks that answer, so that no other way in can skip the question.

const CAP_MESSAGE =
  `This drive is at or above the ${PLACEMENT_CAP_LPA} LPA cap: once placed here, you cannot sit later drives. ` +
  'Confirm that you want to apply.';

// The same rule as needsCapConfirm in client/src/utils/cap.js: only moving INTO "applied" needs an answer.
function needsCapConfirm(isAboveCap, oldStage, newStage) {
  return isAboveCap && newStage === 'applied' && oldStage !== 'applied';
}

// Did the request answer the question with yes? Only a real true counts.
function hasConfirmed(req) {
  return req.body?.confirmAboveCap === true;
}

function sendCapQuestion(res) {
  return sendError(res, 409, CAP_MESSAGE, { confirmAboveCap: CAP_MESSAGE });
}

module.exports = { needsCapConfirm, hasConfirmed, sendCapQuestion };
