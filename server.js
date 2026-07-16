const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/bunckoff';

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB successfully.'))
  .catch(err => console.error('MongoDB connection error:', err));

// Database Schema & Model
const CounterSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, default: 'global' },
  count: { type: Number, required: true, default: 0 }
});
const Counter = mongoose.model('Counter', CounterSchema);

// Helper to get or create the global counter
async function getOrCreateCounter() {
  try {
    const counter = await Counter.findOneAndUpdate(
      { id: 'global' },
      { $setOnInsert: { id: 'global', count: 0 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    return counter;
  } catch (error) {
    console.error('Error fetching/creating counter:', error);
    return { count: 0 };
  }
}

// API Endpoints
// 1. Get current counter
app.get('/api/counter', async (req, res) => {
  const counter = await getOrCreateCounter();
  res.json({ count: counter.count });
});

// 2. Increment counter (once per session)
app.post('/api/counter/increment', async (req, res) => {
  try {
    const isCounted = req.cookies.bunkmate_session_counted;
    const counter = await getOrCreateCounter();

    if (!isCounted) {
      // Not counted in this session, increment and set session cookie
      // Using { new: true, upsert: true } to safely update
      const updatedCounter = await Counter.findOneAndUpdate(
        { id: 'global' },
        { $inc: { count: 1 } },
        { new: true, upsert: true }
      );

      // Set cookie without maxAge/expires so it expires when the browser session ends
      res.cookie('bunkmate_session_counted', 'true', {
        httpOnly: true,
        sameSite: 'strict',
        path: '/'
      });

      return res.json({ count: updatedCounter.count, incremented: true });
    }

    // Already counted in this session, just return current count
    res.json({ count: counter.count, incremented: false });
  } catch (error) {
    console.error('Error incrementing counter:', error);
    res.status(500).json({ error: 'Internal Server Error', count: 0 });
  }
});

// Fallback for SPA (Single Page Application) - serve index.html for any other route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
