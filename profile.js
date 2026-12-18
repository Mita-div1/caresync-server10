
const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken } = require("./middleware");

const departments = ["Cardiology", "Neurology", "Pediatrics", "Dermatology", "Orthopedics", "General Medicine"];

module.exports = (db) => {
  const router = express.Router();
  router.use(verifyToken);

  const users = db.collection("users");
  const doctors = db.collection("doctors");
  const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);

  router.get("/", async (req, res) => {
    const user = await users.findOne({ _id: new ObjectId(req.user.id) }, { projection: { password: 0 } });
    if (!user) return res.status(404).json({ message: "User not found" });
    const doctor = user.role === "operator" ? await doctors.findOne({ userId: req.user.id }) : null;
    res.json({ user, doctor });
  });

  router.put("/", async (req, res) => {
    try {
      const name = clean(req.body.name, 100);
      if (!name) return res.status(400).json({ message: "Name is required" });

      const changes = { name, phone: clean(req.body.phone, 30), bio: clean(req.body.bio, 1000) };
      if (req.body.image !== undefined) changes.image = clean(req.body.image, 500);

      const user = await users.findOneAndUpdate(
        { _id: new ObjectId(req.user.id) },
        { $set: changes },
        { returnDocument: "after", projection: { password: 0 } }
      );

      if (user.role === "operator") {
        const fee = Number(req.body.fee);
        const extra = { name, bio: changes.bio, city: clean(req.body.city, 80), licenseUrl: clean(req.body.licenseUrl, 500) };
        if (departments.includes(req.body.department)) extra.department = req.body.department;
        if (fee > 0) extra.fee = fee;
        await doctors.updateOne({ userId: req.user.id }, { $set: extra });
      }

      const { name: n, email, role, image } = user;
      res.json({ message: "Profile updated", user: { name: n, email, role, image } });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "Could not update profile" });
    }
  });

  return router;
};