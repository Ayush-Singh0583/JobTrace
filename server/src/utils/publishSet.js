const Problem = require('../models/Problem');
const ProblemSet = require('../models/ProblemSet');
const User = require('../models/User');

const USERS_PER_BATCH = 200; // users handled at a time, so a big user list does not fill the memory

// Copies the items of one set to users as "todo" problems. Each copy remembers where it came from
// (source.setId and source.itemId). For each user and each item:
//   - the user already has a copy of this item  -> nothing happens (progress is never touched)
//   - the user has a problem with the same title (any capitals) -> skipped
//   - otherwise a new todo problem is created
// So publishing again later only adds the items that are new.
//   userIds       the users to give the set to
//   saveProgress  called after every batch with { usersDone, added, skipped } (optional)
async function publishSetToUsers(set, userIds, saveProgress = async () => {}) {
  let added = 0;
  let skipped = 0;

  for (let start = 0; start < userIds.length; start += USERS_PER_BATCH) {
    const batch = userIds.slice(start, start + USERS_PER_BATCH);

    // What each user in this batch already has: their titles, and the set items they were given.
    const existing = await Problem.find({ user: { $in: batch } }, 'user title source.itemId').lean();
    const have = new Map(batch.map((id) => [String(id), { titles: new Set(), itemIds: new Set() }]));
    for (const problem of existing) {
      const entry = have.get(String(problem.user));
      entry.titles.add(problem.title.trim().toLowerCase());
      if (problem.source && problem.source.itemId) {
        entry.itemIds.add(String(problem.source.itemId));
      }
    }

    const toCreate = [];
    for (const userId of batch) {
      const entry = have.get(String(userId));
      for (const item of set.items) {
        if (entry.itemIds.has(String(item._id))) continue; // already given, leave it alone
        if (entry.titles.has(item.title.trim().toLowerCase())) {
          skipped += 1; // the user already has this question, in their own words
          continue;
        }
        toCreate.push({
          user: userId,
          title: item.title,
          link: item.link,
          topic: item.topic,
          level: item.level,
          number: item.number,
          companies: item.companies,
          notes: item.notes,
          status: 'todo', // a todo has no date
          source: { setId: set._id, itemId: item._id },
        });
      }
    }

    if (toCreate.length > 0) {
      try {
        const inserted = await Problem.insertMany(toCreate, { ordered: false });
        added += inserted.length;
      } catch (err) {
        // Only "duplicate key" (11000) is expected here: a user who registers during a publish gets the set
        // from both sides, and the unique index refuses the second copy. Anything else is a real error.
        const failures = err.writeErrors?.length > 0 ? err.writeErrors : [err];
        if (failures.some((failure) => failure.code !== 11000)) throw err;
        added += err.insertedDocs?.length ?? 0;
      }
    }
    await saveProgress({ usersDone: start + batch.length, added, skipped });
  }
}

// ----- Publishing to every user -----
// With many users this takes longer than a request may take. So the admin gets an answer at once, the
// work goes on in the background, and its progress is saved on the set (publishJob), where the page reads it.

// Marks the set as published and its job as running. Returns the updated set, or null when a publish is
// already running. It is one step in the database, so two clicks at the same moment cannot both start one.
async function startPublishJob(set) {
  return ProblemSet.findOneAndUpdate(
    { _id: set._id, 'publishJob.status': { $ne: 'running' } },
    {
      isPublished: true,
      publishedAt: set.isPublished ? set.publishedAt : new Date(),
      publishJob: { status: 'running', usersTotal: await User.countDocuments(), usersDone: 0, added: 0, skipped: 0 },
    },
    { returnDocument: 'after' }
  );
}

// Does the work of a running job. It never throws: nobody is waiting for it, so a problem is logged and the
// job is marked as failed. Publishing again is always safe.
async function runPublishJob(set) {
  const update = (fields) => ProblemSet.updateOne({ _id: set._id }, { $set: fields });
  const addedBefore = set.publishJob.added; // more than 0 only after a restart (see below)
  try {
    const users = await User.find({}, '_id').lean();
    await update({ 'publishJob.usersTotal': users.length });
    await publishSetToUsers(
      set,
      users.map((user) => user._id),
      ({ usersDone, added, skipped }) =>
        update({ 'publishJob.usersDone': usersDone, 'publishJob.added': addedBefore + added, 'publishJob.skipped': skipped })
    );
    await update({ 'publishJob.status': 'done' });
  } catch (err) {
    console.error(`Publishing the set "${set.name}" failed:`, err.message);
    await update({ 'publishJob.status': 'failed' }).catch(() => {}); // the database itself may be the problem
  }
}

// Runs when the server starts. A job that still says "running" was cut off when the server stopped. It is
// done again from the first user: whoever already has the problems gets nothing new.
async function resumePublishJobs() {
  const sets = await ProblemSet.find({ 'publishJob.status': 'running' });
  for (const set of sets) {
    await runPublishJob(set);
  }
}

// A new account gets every published set that has "auto-assign new users" switched on.
async function assignPublishedSets(userId) {
  const sets = await ProblemSet.find({ isPublished: true, autoAssignNewUsers: true });
  for (const set of sets) {
    await publishSetToUsers(set, [userId]);
  }
}

module.exports = { publishSetToUsers, startPublishJob, runPublishJob, resumePublishJobs, assignPublishedSets };
