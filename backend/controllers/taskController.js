const Task = require('../models/Task');
const { asyncHandler } = require('../middleware/errorHandler');

/* Plain .find() sorts. */
const SORTS = {
  created: { createdAt: -1 },
  oldest: { createdAt: 1 },
  title: { title: 1 },
};

/* Sorts that need a computed field, so they go through an aggregation:
   - priority: high > medium > low, which is not alphabetical
   - due:      soonest first, but tasks with NO due date go last
               (a plain ascending sort on dueDate would put nulls first) */
const AGG_SORTS = {
  priority: { priorityRank: -1, createdAt: -1 },
  due: { hasDue: -1, dueDate: 1, createdAt: -1 },
};

const AGG_FIELDS = {
  priority: {
    priorityRank: {
      $switch: {
        branches: [
          { case: { $eq: ['$priority', 'high'] }, then: 3 },
          { case: { $eq: ['$priority', 'medium'] }, then: 2 },
        ],
        default: 1,
      },
    },
  },
  due: {
    hasDue: { $cond: [{ $ifNull: ['$dueDate', false] }, 1, 0] },
  },
};

/** Only these fields can ever be written from the request body. */
function pickWritable(body) {
  const allowed = ['title', 'description', 'category', 'priority', 'completed', 'dueDate'];
  const out = {};
  for (const key of allowed) {
    if (body[key] !== undefined) out[key] = body[key];
  }
  if (out.dueDate === '' || out.dueDate === null) out.dueDate = null;
  return out;
}

/**
 * @route   GET /api/tasks
 * @desc    List the logged-in user's tasks, with filter/search/sort
 * @access  Private
 * @query   status=all|active|completed  category  priority  search  sort
 */
const getTasks = asyncHandler(async (req, res) => {
  const { status, category, priority, search, sort = 'created' } = req.query;

  const filter = { user: req.user._id };

  if (status === 'active') filter.completed = false;
  if (status === 'completed') filter.completed = true;
  if (category && category !== 'all') filter.category = category;
  if (priority && priority !== 'all') filter.priority = priority;

  if (search && search.trim()) {
    // escape regex metacharacters so a search for "c++" can't break the query
    const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rx = new RegExp(safe, 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }

  // priority and due need a computed field to sort correctly
  if (AGG_SORTS[sort]) {
    const docs = await Task.aggregate([
      { $match: filter },
      { $addFields: AGG_FIELDS[sort] },
      { $sort: AGG_SORTS[sort] },
      { $project: { priorityRank: 0, hasDue: 0, __v: 0 } },
    ]);
    const tasks = docs.map(({ _id, ...rest }) => ({ id: _id, ...rest }));
    return res.json({ success: true, count: tasks.length, tasks });
  }

  const tasks = await Task.find(filter).sort(SORTS[sort] || SORTS.created);
  res.json({ success: true, count: tasks.length, tasks });
});

/**
 * @route   GET /api/tasks/stats
 * @desc    Counts for the dashboard cards and category chips
 * @access  Private
 */
const getStats = asyncHandler(async (req, res) => {
  const tasks = await Task.find({ user: req.user._id }).select('completed category dueDate');
  const now = Date.now();

  const stats = {
    total: tasks.length,
    active: 0,
    completed: 0,
    overdue: 0,
    byCategory: {},
  };

  for (const t of tasks) {
    if (t.completed) stats.completed += 1;
    else {
      stats.active += 1;
      if (t.dueDate && new Date(t.dueDate).getTime() < now) stats.overdue += 1;
    }
    stats.byCategory[t.category] = (stats.byCategory[t.category] || 0) + 1;
  }

  res.json({ success: true, stats });
});

/**
 * @route   POST /api/tasks
 * @desc    Create a task owned by the logged-in user
 * @access  Private
 */
const createTask = asyncHandler(async (req, res) => {
  const task = await Task.create({ ...pickWritable(req.body), user: req.user._id });
  res.status(201).json({ success: true, message: 'Task created', task });
});

/**
 * @route   GET /api/tasks/:id
 * @access  Private
 */
const getTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
  res.json({ success: true, task });
});

/**
 * @route   PUT /api/tasks/:id
 * @desc    Update a task the user owns
 * @access  Private
 */
const updateTask = asyncHandler(async (req, res) => {
  // The { user } in the filter is the authorisation check: another user's id
  // simply does not match, so it 404s instead of editing someone else's task.
  const task = await Task.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    pickWritable(req.body),
    { new: true, runValidators: true }
  );

  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
  res.json({ success: true, message: 'Task updated', task });
});

/**
 * @route   PATCH /api/tasks/:id/toggle
 * @desc    Flip completed on/off
 * @access  Private
 */
const toggleTask = asyncHandler(async (req, res) => {
  const task = await Task.findOne({ _id: req.params.id, user: req.user._id });
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

  task.completed = !task.completed;
  await task.save();

  res.json({ success: true, message: 'Task updated', task });
});

/**
 * @route   DELETE /api/tasks/:id
 * @access  Private
 */
const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
  res.json({ success: true, message: 'Task deleted', id: req.params.id });
});

module.exports = {
  getTasks,
  getStats,
  createTask,
  getTask,
  updateTask,
  toggleTask,
  deleteTask,
};
