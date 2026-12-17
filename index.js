require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");

const app = express();
const port = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:3000" }));
app.use(express.json());

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db("caresync");

app.get("/", (req, res) => {
  res.send("CareSync server is running");
});

async function start() {
  try {
    await client.connect();
    await db.command({ ping: 1 });
    console.log("MongoDB connected");
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
  }
}

start();