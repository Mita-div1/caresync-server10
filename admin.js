
const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken, requireRole } = require("./middleware");

module.exports = (db) => {
  const router = express.Router();
  router.use(verifyToken, requireRole("admin"));

  const doctors = db.collection("doctors");
  const users = db.collection("users");
  const appointments = db.collection("appointments");

  router.get("/overview", async (req, res) => {
    try {
      const [revenue] = await appointments
        .aggregate([
          { $match: { paymentStatus: "Paid" } },
          { $group: { _id: null, total: { $sum: "$fee" } } },
          { $project: { _id: 0, total: 1 } },
        ])
        .toArray();

      const topSpecialties = await appointments
        .aggregate([
          { $match: { status: { $ne: "Cancelled" } } },
          { $addFields: { doctorOid: { $toObjectId: "$doctorId" } } },
          { $lookup: { from: "doctors", localField: "doctorOid", foreignField: "_id", as: "doctor" } },
          { $unwind: "$doctor" },
          { $group: { _id: "$doctor.department", appointments: { $sum: 1 } } },
          { $project: { _id: 0, department: "$_id", appointments: 1 } },
          { $sort: { appointments: -1 } },
          { $limit: 5 },
        ])
        .toArray();

      res.json({
        revenue: revenue?.total || 0,
        users: await users.countDocuments(),
        activeAppointments: await appointments.countDocuments({ status: { $in: ["Pending", "Confirmed", "In-Progress"] } }),
        topSpecialties,
      });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "Could not load overview" });
    }
  });

  router.get("/doctors", async (req, res) => {
    res.json(await doctors.find().sort({ verified: 1, createdAt: -1 }).toArray());
  });

  router.patch("/doctors/:id", async (req, res) => {
    if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Doctor not found" });
    const changes = {
      approve: { verified: true, suspended: false, status: "approved" },
      reject: { verified: false, status: "rejected" },
      suspend: { verified: false, suspended: true },
      reactivate: { verified: true, suspended: false },
    }[req.body.action];
    if (!changes) return res.status(400).json({ message: "Unknown action" });

    const doctor = await doctors.findOneAndUpdate({ _id: new ObjectId(req.params.id) }, { $set: changes });
    if (!doctor) return res.status(404).json({ message: "Doctor not found" });

    if (doctor.userId && ObjectId.isValid(doctor.userId)) {
      await users.updateOne({ _id: new ObjectId(doctor.userId) }, { $set: { suspended: Boolean(changes.suspended) } });
    }
    res.json({ message: "Doctor updated" });
  });

  router.get("/users", async (req, res) => {
    res.json(await users.find({}, { projection: { password: 0 } }).sort({ createdAt: -1 }).toArray());
  });

  router.patch("/users/:id/role", async (req, res) => {
    const { role } = req.body;
    if (!ObjectId.isValid(req.params.id) || !["patient", "operator", "admin"].includes(role)) {
      return res.status(400).json({ message: "Invalid request" });
    }
    if (req.params.id === req.user.id) return res.status(400).json({ message: "You cannot change your own role" });
    await users.updateOne({ _id: new ObjectId(req.params.id) }, { $set: { role } });
    res.json({ message: "Role updated" });
  });

  router.get("/transactions", async (req, res) => {
    res.json(await appointments.find().sort({ createdAt: -1 }).limit(100).toArray());
  });

  return router;
};