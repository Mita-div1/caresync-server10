require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { MongoClient } = require("mongodb");

const app = express();
const port = process.env.PORT || 5000;

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:3000").split(",").map((url) => url.trim());
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

const client = new MongoClient(process.env.MONGODB_URI);
const db = client.db("caresync");
app.use("/api/auth", require("./auth")(db));
app.use("/api/slots", require("./slots")(db));
app.use("/api/appointments", require("./appointments")(db));
app.use("/api/ai", require("./ai")(db));
app.use("/api/analytics", require("./analytics")(db));
app.use("/api/contact", require("./contact")(db));
app.use("/api/admin", require("./admin")(db));
app.use("/api/profile", require("./profile")(db));


const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

app.get("/", (req, res) => {
  res.send("CareSync server is running");
});

app.get("/api/doctors", async (req, res) => {
  try {
    const { department, city, minFee, maxFee, sort } = req.query;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 6, 1), 50);

    const filter = { verified: true };
    if (department) filter.department = { $regex: escapeRegex(department), $options: "i" };
    if (city) filter.city = { $regex: escapeRegex(city), $options: "i" };
    if (minFee || maxFee) {
      filter.fee = {};
      if (minFee) filter.fee.$gte = Number(minFee);
      if (maxFee) filter.fee.$lte = Number(maxFee);
    }

    const sorts = { fee_asc: { fee: 1 }, fee_desc: { fee: -1 }, rating: { rating: -1 } };

    const doctors = await db
      .collection("doctors")
      .find(filter)
      .sort({ ...(sorts[sort] || sorts.rating), _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    const total = await db.collection("doctors").countDocuments(filter);

    res.json({ doctors, total, page, totalPages: Math.ceil(total / limit) });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Could not load doctors" });
  }
});

async function start() {
  try {
    await client.connect();
    console.log("MongoDB connected");
    app.listen(port, () => console.log(`Server running on port ${port}`));
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
  }
}

start();