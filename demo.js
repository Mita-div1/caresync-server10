
require("dotenv").config();
const bcrypt = require("bcryptjs");
const { MongoClient } = require("mongodb");

async function run() {
  if (!process.env.DEMO_PASSWORD) throw new Error("Add DEMO_PASSWORD to .env");
  const client = new MongoClient(process.env.MONGODB_URI);
  try {
    const db = client.db("caresync");
    const password = await bcrypt.hash(process.env.DEMO_PASSWORD, 10);

    const addUser = (name, email, role) =>
      db.collection("users").findOneAndUpdate(
        { email },
        { $set: { name, email, role, password }, $setOnInsert: { image: "", createdAt: new Date() } },
        { upsert: true, returnDocument: "after" }
      );

    await addUser("CareSync Admin", "admin@caresync.test", "admin");
    const operator = await addUser("Dr. Farzana Karim", "doctor@caresync.test", "operator");

    await db.collection("doctors").updateOne(
      { name: "Dr. Farzana Karim" },
      { $set: { userId: String(operator._id), clinic: "Gopalganj Care Clinic" } }
    );

    const slots = db.collection("slots");
    if ((await slots.countDocuments()) === 0) {
      const doctors = await db.collection("doctors").find().toArray();
      const rows = [];
      for (const doctor of doctors) {
        for (let day = 1; day <= 14; day++) {
          const date = new Date(Date.now() + day * 86400000).toISOString().slice(0, 10);
          rows.push({
            doctorId: String(doctor._id),
            doctorName: doctor.name,
            clinic: doctor.clinic || "",
            date,
            startTime: "17:00",
            endTime: "17:30",
            fee: doctor.fee,
            mode: day % 2 ? "Online" : "In-Person",
          });
        }
      }
      await slots.insertMany(rows);
      console.log(`${rows.length} slots added`);
    }
    console.log("Demo accounts ready");
  } finally {
    await client.close();
  }
}

run().catch((error) => console.error(error.message));