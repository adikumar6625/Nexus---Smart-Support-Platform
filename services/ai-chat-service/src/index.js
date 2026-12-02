require("dotenv").config();
const express = require("express");
const chatRoutes = require("./routes/chat.routes");

const app = express();
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok", service: "ai-chat-service" }));
app.use("/", chatRoutes);

const PORT = process.env.PORT || 4004;
app.listen(PORT, () => console.log(`ai-chat-service listening on port ${PORT}`));