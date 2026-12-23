const mongoose = require('mongoose');

// Makes the indexes in the database match the models. Runs once, when the server starts.
// New indexes are made first and old ones removed after that. So when old data breaks a new rule (two
// profiles with the same USN, for example), the old index is still there to protect the data.
// That must not take the whole site down, so it is only reported: fix the double entries and restart.
async function syncIndexes() {
  for (const model of Object.values(mongoose.models)) {
    try {
      await model.createIndexes();
      await model.cleanIndexes(); // removes the ones no model asks for any more
    } catch (err) {
      console.warn(`WARNING: could not update the indexes of "${model.collection.name}": ${err.message}`);
    }
  }
}

module.exports = syncIndexes;
