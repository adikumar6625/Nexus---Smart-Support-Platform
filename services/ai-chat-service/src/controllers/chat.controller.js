const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function sendMessage(req, res) {
  try {
    const { message } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "A 'message' string is required." });
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-3.6-flash",
      systemInstruction: "You are a helpful, concise customer support assistant for an online store.",
    });

    const result = await model.generateContent(message);
    const replyText = result.response.text();

    res.json({ reply: replyText });
  } catch (err) {
    console.error("Chat error:", err);
    res.status(500).json({ error: "Something went wrong talking to the AI." });
  }
}

module.exports = { sendMessage };