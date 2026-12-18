
const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken, requireRole } = require("./middleware");

const TAKEN = ["Confirmed", "In-Progress", "Completed"];

module.exports = (db) => {
  const router = express.Router();
  const appointments = db.collection("appointments");
  router.use(verifyToken);

  router.post("/", requireRole("patient"), async (req, res) => {
    const { slotId, symptoms } = req.body;
    if (!ObjectId.isValid(slotId)) return res.status(400).json({ message: "Invalid slot" });

    const slot = await db.collection("slots").findOne({ _id: new ObjectId(slotId) });
    if (!slot) return res.status(404).json({ message: "Slot not found" });

    const { doctorId, doctorName, date, startTime, endTime, fee, mode } = slot;
    const time = { doctorId, date, startTime };

    if (await appointments.findOne({ ...time, status: { $in: TAKEN } })) {
      return res.status(409).json({ message: "This slot is already booked" });
    }
    if (await appointments.findOne({ ...time, patientId: req.user.id, status: "Pending" })) {
      return res.status(409).json({ message: "You already have a pending booking for this slot" });
    }

    const appointment = {
      ...time, endTime, fee, mode, doctorName,
      slotId,
      patientId: req.user.id,
      patientEmail: req.user.email,
      symptoms: String(symptoms || ""),
      status: "Pending",
      paymentStatus: "Unpaid",
      createdAt: new Date(),
    };
    const result = await appointments.insertOne(appointment);
    res.status(201).json({ ...appointment, _id: result.insertedId });
  });

  router.get("/", async (req, res) => {
    let filter = { patientId: req.user.id };
    if (req.user.role === "admin") filter = {};
    if (req.user.role === "operator") {
      const doctor = await db.collection("doctors").findOne({ userId: req.user.id });
      filter = { doctorId: doctor ? String(doctor._id) : "none" };
    }
    res.json(await appointments.find(filter).sort({ date: -1, startTime: -1 }).toArray());
  });

  router.patch("/:id/cancel", requireRole("patient"), async (req, res) => {
    if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Not found" });
    const result = await appointments.updateOne(
      { _id: new ObjectId(req.params.id), patientId: req.user.id, status: "Pending" },
      { $set: { status: "Cancelled" } }
    );
    if (!result.matchedCount) return res.status(400).json({ message: "Only pending appointments can be cancelled" });
    res.json({ message: "Appointment cancelled" });
  });

    const findMine = async (req) => {
    if (!ObjectId.isValid(req.params.id)) return null;
    const doctor = await db.collection("doctors").findOne({ userId: req.user.id });
    if (!doctor) return null;
    return appointments.findOne({ _id: new ObjectId(req.params.id), doctorId: String(doctor._id) });
  };

  router.patch("/:id/status", requireRole("operator"), async (req, res) => {
    const appointment = await findMine(req);
    if (!appointment) return res.status(404).json({ message: "Appointment not found" });

    const steps = { Pending: "In-Progress", Confirmed: "In-Progress", "In-Progress": "Completed" };
    if (steps[appointment.status] !== req.body.status) {
      return res.status(400).json({ message: `Cannot move from ${appointment.status} to ${req.body.status}` });
    }
    const changes = { status: req.body.status };
    if (req.body.status === "In-Progress") changes.attended = true;
    await appointments.updateOne({ _id: appointment._id }, { $set: changes });
    res.json({ message: "Status updated" });
  });

  router.put("/:id/prescription", requireRole("operator"), async (req, res) => {
    const appointment = await findMine(req);
    if (!appointment) return res.status(404).json({ message: "Appointment not found" });
    if (!["In-Progress", "Completed"].includes(appointment.status)) {
      return res.status(400).json({ message: "Start the consultation first" });
    }
    const prescription = String(req.body.prescription || "").trim().slice(0, 3000);
    const notes = String(req.body.notes || "").trim().slice(0, 3000);
    await appointments.updateOne({ _id: appointment._id }, { $set: { prescription, notes } });
    res.json({ message: "Prescription saved" });
  });

  router.patch("/:id/rate", requireRole("patient"), async (req, res) => {
    const rating = Number(req.body.rating);
    if (!ObjectId.isValid(req.params.id) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Give a rating from 1 to 5" });
    }
    const appointment = await appointments.findOne({
      _id: new ObjectId(req.params.id),
      patientId: req.user.id,
      status: "Completed",
    });
    if (!appointment) return res.status(400).json({ message: "You can rate only completed appointments" });

    await appointments.updateOne({ _id: appointment._id }, { $set: { rating } });

    const [stats] = await appointments
      .aggregate([
        { $match: { doctorId: appointment.doctorId, rating: { $exists: true } } },
        { $group: { _id: "$doctorId", average: { $avg: "$rating" } } },
      ])
      .toArray();
    if (stats && ObjectId.isValid(appointment.doctorId)) {
      await db
        .collection("doctors")
        .updateOne({ _id: new ObjectId(appointment.doctorId) }, { $set: { rating: Math.round(stats.average * 10) / 10 } });
    }
    res.json({ message: "Thank you for your rating" });
  });

  return router;
};