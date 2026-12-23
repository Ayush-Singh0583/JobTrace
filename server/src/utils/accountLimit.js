// One account can keep a limited number of drives and problems, so that a script cannot fill up the
// database that everybody shares. The numbers are in config/constants.js.
// (Two requests at the very same moment can both see the last free place. One entry too many does no
// harm, so that is not worth a lock.)

// How many more entries this account may add. Model is Drive or Problem.
async function roomLeft(Model, userId, max) {
  return max - (await Model.countDocuments({ user: userId }));
}

// What to say when there is no room, for example limitMessage(300, 'drives').
function limitMessage(max, what) {
  return `One account can keep at most ${max} ${what}. Delete some that you no longer need.`;
}

module.exports = { roomLeft, limitMessage };
