require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const startCronJobs = require('./utils/cronJobs');

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`✅ Server running on http://localhost:${PORT}`);
      startCronJobs();
    });
    server.on('error', (err) => {
      console.error('❌ Server error:', err.message);
      process.exit(1);
    });
  })
  .catch((err) => {
    console.error('❌ Startup failed:', err.message);
    process.exit(1);
  });
