
const express = require("express");
const { GoogleGenAI } = require("@google/genai");

const departments = ["Cardiology", "Neurology", "Pediatrics", "Dermatology", "Orthopedics", "General Medicine"];

const instruction = `You are the CareSync health assistant. Give short, general triage guidance in the user's language.
Never diagnose or prescribe medicine or doses. For emergency signs (chest pain, breathing trouble, stroke signs, heavy bleeding), tell the user to go to a hospital immediately.
Recommend one department from: ${departments.join(", ")}.
Return JSON only: {"reply": "...", "department": "..."}. Use an empty department if the question is not about health symptoms.`;

module.exports = (db) => {
  const router = express.Router();
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  router.post("/", async (req, res) => {
    const message = String(req.body.message || "").trim().slice(0, 1000);
    if (!message) return res.status(400).json({ message: "Please write your question" });

    try {
      const result = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
        contents: message,
        config: { systemInstruction: instruction, responseMimeType: "application/json" },
      });
      const { reply, department } = JSON.parse(result.text);

      const doctors = departments.includes(department)
        ? await db.collection("doctors").find({ department, verified: true }).sort({ rating: -1 }).limit(3).toArray()
        : [];

      res.json({ reply, department, doctors });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "The assistant is busy, please try again" });
    }
  });

  return router;
};