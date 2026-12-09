const mongoose = require('mongoose');

let connectionPromise = null;

async function connectToMongo(mongoUri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoUri, {
        dbName: 'reshamkhata',
        serverSelectionTimeoutMS: 10000,
      })
      .then((conn) => {
        connectionPromise = null;
        return conn;
      })
      .catch((err) => {
        connectionPromise = null;
        throw err;
      });
  }

  return connectionPromise;
}

module.exports = { connectToMongo };
