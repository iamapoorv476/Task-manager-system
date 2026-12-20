/**
 * Optional demo data: `npm run seed`
 * Creates one demo user with a handful of tasks so the dashboard isn't empty.
 *   email: demo@taskflow.dev   password: demo1234
 */
require('dotenv').config();
const connectDB = require('./config/db');
const mongoose = require('mongoose');
const User = require('./models/User');
const Task = require('./models/Task');

const day = 24 * 60 * 60 * 1000;
const inDays = (n) => new Date(Date.now() + n * day);

async function seed() {
  await connectDB();

  // start clean
  const existing = await User.findOne({ email: 'demo@taskflow.dev' });
  if (existing) {
    await Task.deleteMany({ user: existing._id });
    await User.deleteOne({ _id: existing._id });
  }

  const user = await User.create({
    name: 'Demo User',
    email: 'demo@taskflow.dev',
    password: 'demo1234',
  });

  await Task.insertMany([
    { user: user._id, title: 'Submit capstone project repo', category: 'Study', priority: 'high', dueDate: inDays(2) },
    { user: user._id, title: 'Write API documentation', description: 'Cover every /api/tasks route.', category: 'Work', priority: 'medium', dueDate: inDays(5) },
    { user: user._id, title: 'Pay electricity bill', category: 'Personal', priority: 'high', dueDate: inDays(-1) },
    { user: user._id, title: 'Buy groceries', description: 'Milk, oats, fruit.', category: 'Shopping', priority: 'low', dueDate: inDays(1) },
    { user: user._id, title: '30 minute run', category: 'Health', priority: 'medium', completed: true },
    { user: user._id, title: 'Revise JWT middleware notes', category: 'Study', priority: 'low' },
  ]);

  console.log('[seed] Demo user ready — demo@taskflow.dev / demo1234');
  await mongoose.connection.close();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] failed:', err.message);
  process.exit(1);
});
