const mongoose = require('mongoose');
const { MAX_SET_ITEMS } = require('../config/constants');
const sendError = require('../utils/sendError');
const { ITEM_FIELDS, pickItem, itemProblem, titleKey, findSet } = require('../utils/setItems');

// The questions inside a problem set: add, change and remove one.
// This changes the set only. Problems that users already received keep what they were given.

// POST /api/admin/sets/:id/items  { title, topic, level, ... } -> 201 the new item
async function addItem(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  if (set.items.length >= MAX_SET_ITEMS) {
    return sendError(res, 400, `A set can have at most ${MAX_SET_ITEMS} items`);
  }

  const item = pickItem(req.body ?? {});
  const problem = await itemProblem(item);
  if (problem) {
    return sendError(res, 400, problem);
  }
  if (set.items.some((i) => titleKey(i.title) === titleKey(item.title))) {
    return sendError(res, 409, 'This set already has an item with that title');
  }

  set.items.push(item);
  await set.save();
  res.status(201).json(set.items[set.items.length - 1]);
}

// Finds one item of a set, or sends 404. Returns null when it already answered.
function findItem(set, req, res) {
  const item = mongoose.isValidObjectId(req.params.itemId) ? set.items.id(req.params.itemId) : null;
  if (!item) {
    sendError(res, 404, 'Item not found');
    return null;
  }
  return item;
}

// PUT /api/admin/sets/:id/items/:itemId -> change an item.
// This changes the set only. Problems that users already received keep what they were given.
async function updateItem(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  const item = findItem(set, req, res);
  if (!item) return;

  // Fields sent as "" or null are cleared (the form sends them when a box is emptied).
  const body = req.body ?? {};
  const changes = pickItem(body);
  const merged = {};
  for (const field of ITEM_FIELDS) {
    merged[field] = field in body ? changes[field] : item[field];
  }
  const problem = await itemProblem(pickItem(merged));
  if (problem) {
    return sendError(res, 400, problem);
  }
  if (set.items.some((i) => !i._id.equals(item._id) && titleKey(i.title) === titleKey(merged.title))) {
    return sendError(res, 409, 'This set already has an item with that title');
  }

  for (const field of ITEM_FIELDS) {
    item[field] = merged[field];
  }
  await set.save();
  res.json(item);
}

// DELETE /api/admin/sets/:id/items/:itemId -> 204. Users keep the copies they already have.
async function deleteItem(req, res) {
  const set = await findSet(req, res);
  if (!set) return;
  const item = findItem(set, req, res);
  if (!item) return;
  set.items.pull(item._id);
  await set.save();
  res.status(204).send();
}

module.exports = { addItem, updateItem, deleteItem };
