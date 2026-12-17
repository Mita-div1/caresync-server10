
const express = require("express");
const { ObjectId } = require("mongodb");
const { verifyToken, requireRole } = require("./middleware");

module.exports = (db) => {
  const router = express.Router();
  const slots = db.collection("slots");
  const myDoctor = (req) => db.collection("doctors").findOne({ userId: req.user.id, verified: true });
  const operator = [verifyToken, requireRole("operator")];

  const checkSlot = async (body, doctor, ignoreId) => {
    const { date, startTime, endTime, mode } = body;
    const fee = Number(body.fee);
    const time = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !time.test(startTime) || !time.test(endTime) || startTime >= endTime) {
      return { error: "Give a valid date, start time and end time" };
    }
    if (!(fee > 0) || !["In-Person", "Online"].includes(mode)) {
      return { error: "Give a valid fee and mode" };
    }
    const filter = { doctorId: String(doctor._id), date, startTime: { $lt: endTime }, endTime: { $gt: startTime } };
    if (ignoreId) filter._id = { $ne: ignoreId };
    if (await slots.findOne(filter)) return { error: "This time overlaps another slot" };
    return { data: { date, startTime, endTime, fee, mode } };
  };

  router.get("/", async (req, res) => {
    const filter = req.query.doctorId ? { doctorId: String(req.query.doctorId) } : {};
    res.json(await slots.find(filter).sort({ date: 1, startTime: 1 }).toArray());
  });
    router.get("/mine", operator, async (req, res) => {
    const doctor = await myDoctor(req);
    if (!doctor) return res.status(403).json({ message: "Your doctor profile is not verified yet" });
    res.json(await slots.find({ doctorId: String(doctor._id) }).sort({ date: 1, startTime: 1 }).toArray());
  });

  router.post("/", operator, async (req, res) => {
    const doctor = await myDoctor(req);
    if (!doctor) return res.status(403).json({ message: "Your doctor profile is not verified yet" });
    const { data, error } = await checkSlot(req.body, doctor);
    if (error) return res.status(400).json({ message: error });
    const slot = { ...data, doctorId: String(doctor._id), doctorName: doctor.name, clinic: doctor.clinic || "" };
    const result = await slots.insertOne(slot);
    res.status(201).json({ ...slot, _id: result.insertedId });
  });

  router.put("/:id", operator, async (req, res) => {
    const doctor = await myDoctor(req);
    if (!doctor || !ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Slot not found" });
    const _id = new ObjectId(req.params.id);
    const { data, error } = await checkSlot(req.body, doctor, _id);
    if (error) return res.status(400).json({ message: error });
    const result = await slots.updateOne({ _id, doctorId: String(doctor._id) }, { $set: data });
    if (!result.matchedCount) return res.status(404).json({ message: "Slot not found" });
    res.json({ message: "Slot updated" });
  });

  router.delete("/:id", operator, async (req, res) => {
    const doctor = await myDoctor(req);
    if (!doctor || !ObjectId.isValid(req.params.id)) return res.status(404).json({ message: "Slot not found" });
    const result = await slots.deleteOne({ _id: new ObjectId(req.params.id), doctorId: String(doctor._id) });
    if (!result.deletedCount) return res.status(404).json({ message: "Slot not found" });
    res.json({ message: "Slot deleted" });
  });

  return router;
};