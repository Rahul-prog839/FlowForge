
const dns = require('dns');

// Use Google's DNS for MongoDB Atlas SRV resolution
dns.setServers(['8.8.8.8', '8.8.4.4']);

require('dotenv').config({ override: true })

const express = require('express');
const cors = require('cors');
const connectDatabase = require('./config/database');

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173'
}));

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'FlowForge API'
  });
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/diagrams', require('./routes/diagramRoutes'));
app.use('/api/folders', require('./routes/folderRoutes'));
app.use('/api/workspace', require('./routes/workspaceRoutes'));
app.use('/api/events', require('./routes/eventRoutes'));

app.use((error, req, res, next) => {
  res.status(error.status || 500).json({
    message: 'The request could not be completed.'
  });
});

const port = process.env.PORT || 5000;

connectDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`FlowForge API listening on ${port}`);
    });
  })
  .catch(error => {
    console.error('Database connection failed:', error.message);
    process.exit(1);
  });
