
require("dotenv").config();
const { MongoClient } = require("mongodb");

const rows = [
  ["Dr. Nusrat Jahan", "Cardiology", "Dhaka", 1200, 4.9],
  ["Dr. Tanvir Ahmed", "Neurology", "Dhaka", 1500, 4.8],
  ["Dr. Farzana Karim", "Pediatrics", "Gopalganj", 700, 4.9],
  ["Dr. Sabbir Hossain", "Dermatology", "Khulna", 800, 4.6],
  ["Dr. Mahmud Hasan", "Orthopedics", "Chattogram", 1000, 4.7],
  ["Dr. Rima Das", "General Medicine", "Gopalganj", 500, 4.8],
];

const doctors = rows.map(([name, department, city, fee, rating]) => ({
  name,
  department,
  city,
  fee,
  rating,
  verified: true,
  createdAt: new Date(),
}));

async function seed() {
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    const collection = client.db("caresync").collection("doctors");
    if ((await collection.countDocuments()) > 0) {
      console.log("Doctors already added");
      return;
    }
    await collection.insertMany(doctors);
    console.log(`${doctors.length} doctors added`);
  } finally {
    await client.close();
  }
}

seed().catch((error) => console.error(error.message));