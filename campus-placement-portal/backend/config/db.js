const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/campus-placement';

  await mongoose.connect(uri, {
    autoIndex: true
  });

  console.log('MongoDB connected successfully.');
}

module.exports = connectDB;
