const mongoose = require('mongoose');

const CATEGORIES = ['Work', 'Personal', 'Study', 'Shopping', 'Health', 'Other'];
const PRIORITIES = ['low', 'medium', 'high'];

const taskSchema = new mongoose.Schema(
  {
    // Ownership key: every query in the controllers is scoped by this field,
    // which is what keeps one user's tasks invisible to another.
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    category: {
      type: String,
      enum: { values: CATEGORIES, message: '{VALUE} is not a valid category' },
      default: 'Other',
    },
    priority: {
      type: String,
      enum: { values: PRIORITIES, message: '{VALUE} is not a valid priority' },
      default: 'medium',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    dueDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

/* Fast per-user listing. */
taskSchema.index({ user: 1, createdAt: -1 });

/* True when an incomplete task's due date is in the past. */
taskSchema.virtual('isOverdue').get(function isOverdue() {
  if (!this.dueDate || this.completed) return false;
  return new Date(this.dueDate).getTime() < Date.now();
});

module.exports = mongoose.model('Task', taskSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.PRIORITIES = PRIORITIES;
