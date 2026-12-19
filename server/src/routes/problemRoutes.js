const express = require('express');
const {
  getProblems,
  getProblemStats,
  getMySets,
  createProblem,
  importProblems,
  updateProblem,
  updateProblemStatus,
  deleteProblem,
} = require('../controllers/problemController');

const router = express.Router();

router.get('/', getProblems);
// There is no GET "/:id" for problems, so "/stats" cannot be mistaken for an id here.
// (Compare driveRoutes.js, where "/upcoming" has to come before "/:id".)
router.get('/stats', getProblemStats);
router.get('/sets', getMySets);
router.post('/', createProblem);
router.post('/import', importProblems);
router.put('/:id', updateProblem);
router.patch('/:id/status', updateProblemStatus);
router.delete('/:id', deleteProblem);

module.exports = router;
