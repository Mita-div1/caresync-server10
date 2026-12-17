
const express = require("express");
const { verifyToken, requireRole } = require("./middleware");

module.exports = (db) => {
  const router = express.Router();

  router.get("/operator", verifyToken, requireRole("operator"), async (req, res) => {
    try {
      const doctor = await db.collection("doctors").findOne({ userId: req.user.id });
      if (!doctor) return res.status(404).json({ message: "Doctor profile not found" });

      const match = { $match: { doctorId: String(doctor._id), status: { $ne: "Cancelled" } } };
      const sums = {
        appointments: { $sum: 1 },
        revenue: { $sum: { $cond: [{ $eq: ["$paymentStatus", "Paid"] }, "$fee", 0] } },
        averageRating: { $avg: "$rating" },
      };
      const shape = { _id: 0, appointments: 1, revenue: 1, averageRating: 1 };
      const collection = db.collection("appointments");

      const [total] = await collection
        .aggregate([match, { $group: { _id: "$doctorId", ...sums } }, { $project: shape }])
        .toArray();

      const monthly = await collection
        .aggregate([
          match,
          { $group: { _id: { $substrCP: ["$date", 0, 7] }, ...sums } },
          { $project: { ...shape, month: "$_id" } },
          { $sort: { month: 1 } },
        ])
        .toArray();

      res.json({ total: total || { appointments: 0, revenue: 0, averageRating: null }, monthly });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "Could not load analytics" });
    }
  });

  return router;
};