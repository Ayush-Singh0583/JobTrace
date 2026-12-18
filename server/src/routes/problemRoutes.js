const express = require('express');
const {
  getProblems,
  getProblemStats,
  createProblem,
  updateProblem,
  deleteProblem,
} = require('../controllers/problemController');

const router = express.Router();

router.get('/', getProblems);
// There is no GET "/:id" for problems, so "/stats" cannot be mistaken for an id here.
// (Compare driveRoutes.js, where "/upcoming" has to come before "/:id".)
router.get('/stats', getProblemStats);
router.post('/', createProblem);
router.put('/:id', updateProblem);
router.delete('/:id', deleteProblem);

module.exports = router;
