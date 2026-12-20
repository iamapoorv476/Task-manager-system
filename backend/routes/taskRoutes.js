const express = require('express');
const { body, param, query } = require('express-validator');
const {
  getTasks,
  getStats,
  createTask,
  getTask,
  updateTask,
  toggleTask,
  deleteTask,
} = require('../controllers/taskController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { CATEGORIES, PRIORITIES } = require('../models/Task');

const router = express.Router();

// Everything below this line requires a valid JWT.
router.use(protect);

/* ---------- reusable rule sets ---------- */

const titleRule = (isUpdate) =>
  (isUpdate ? body('title').optional() : body('title'))
    .trim()
    .isLength({ min: 1, max: 120 })
    .withMessage('Title must be 1-120 characters');

const taskBodyRules = (isUpdate) => [
  titleRule(isUpdate),
  body('description').optional({ nullable: true }).trim().isLength({ max: 1000 })
    .withMessage('Description cannot exceed 1000 characters'),
  body('category').optional().isIn(CATEGORIES).withMessage('Invalid category'),
  body('priority').optional().isIn(PRIORITIES).withMessage('Invalid priority'),
  body('completed').optional().isBoolean().withMessage('completed must be true or false'),
  body('dueDate').optional({ nullable: true, checkFalsy: true }).isISO8601()
    .withMessage('dueDate must be a valid date'),
];

const idRule = [param('id').isMongoId().withMessage('Invalid task id')];

const listRules = [
  query('status').optional().isIn(['all', 'active', 'completed']).withMessage('Invalid status filter'),
  query('category').optional().isIn(['all', ...CATEGORIES]).withMessage('Invalid category filter'),
  query('priority').optional().isIn(['all', ...PRIORITIES]).withMessage('Invalid priority filter'),
  query('sort').optional().isIn(['created', 'oldest', 'due', 'title', 'priority'])
    .withMessage('Invalid sort option'),
];

/* ---------- routes ---------- */

router.route('/')
  .get(listRules, validate, getTasks)
  .post(taskBodyRules(false), validate, createTask);

router.get('/stats', getStats);

router.route('/:id')
  .get(idRule, validate, getTask)
  .put([...idRule, ...taskBodyRules(true)], validate, updateTask)
  .delete(idRule, validate, deleteTask);

router.patch('/:id/toggle', idRule, validate, toggleTask);

module.exports = router;
