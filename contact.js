
const express = require("express");

module.exports = (db) => {
  const router = express.Router();

  router.post("/", async (req, res) => {
    try {
      const [name, email, subject, message] = ["name", "email", "subject", "message"].map((key) =>
        String(req.body[key] || "").trim().slice(0, 2000)
      );
      if (!name || !email || !subject || !message) {
        return res.status(400).json({ message: "Please fill in all fields" });
      }
      await db.collection("tickets").insertOne({ name, email, subject, message, status: "Open", createdAt: new Date() });
      res.status(201).json({ message: "Your support ticket has been submitted" });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "Could not submit your message" });
    }
  });

  return router;
};