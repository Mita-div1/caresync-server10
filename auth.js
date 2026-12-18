
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

module.exports = (db) => {
  const router = express.Router();
  const users = db.collection("users");

  const sendUser = (res, user) => {
    const token = jwt.sign(
      { id: String(user._id), email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );
    const { name, email, role, image } = user;
    res.json({ token, user: { name, email, role, image } });
  };

  router.post("/register", async (req, res) => {
    try {
      const { name, email, password, role, image } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({ message: "Name, email and password are required" });
      }
      if (!/^(?=.*[a-z])(?=.*[A-Z]).{6,}$/.test(password)) {
        return res.status(400).json({ message: "Password needs 6+ characters with uppercase and lowercase letters" });
      }

      const cleanEmail = String(email).trim().toLowerCase();
      if (await users.findOne({ email: cleanEmail })) {
        return res.status(409).json({ message: "This email is already registered" });
      }

      const user = {
        name: String(name).trim(),
        email: cleanEmail,
        password: await bcrypt.hash(String(password), 10),
        role: role === "operator" ? "operator" : "patient",
        image: image ? String(image) : "",
        createdAt: new Date(),
      };
           const result = await users.insertOne(user);
      if (user.role === "operator") {
        await db.collection("doctors").insertOne({
          userId: String(result.insertedId),
          name: user.name,
          department: "General Medicine",
          city: "",
          fee: 0,
          rating: 0,
          verified: false,
          createdAt: new Date(),
        });
      }
      sendUser(res, { ...user, _id: result.insertedId });
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  router.post("/login", async (req, res) => {
    try {
      const email = String(req.body.email || "").trim().toLowerCase();
      const user = await users.findOne({ email });
      const ok = user && (await bcrypt.compare(String(req.body.password || ""), user.password));
      if (!ok) return res.status(401).json({ message: "Wrong email or password" });
            if (user.suspended) return res.status(403).json({ message: "Your account is suspended" });
            


      sendUser(res, user);
    } catch (error) {
      console.error(error.message);
      res.status(500).json({ message: "Login failed" });
    }
  });

  return router;
};