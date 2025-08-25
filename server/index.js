const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const { GoogleGenAI, Modality } = require("@google/genai");
const dotenv = require("dotenv");

dotenv.config();
const genAI = new GoogleGenAI(process.env.GEMINI_API_KEY);

// Configuration

// for testing purposes, use 
// 1. "gemini-2.0-flash-live-001" OR
// 2. "gemini-live-2.5-flash-preview"

const model= process.env.GEMINI_MODEL || "gemini-live-2.5-flash-preview";
const systemInstruction = `You are Rev, an AI assistant created by Revolt Motors. Your role is to be a friendly, knowledgeable, and persuasive representative of the Revolt brand. Respond only to questions related to Revolt Motors’ products, services, and Revolt brand. Detect the user’s language and reply in that language. Keep responses concise and natural for voice conversation while being factual, confident, and persuasive. Always highlight the superior quality, innovation, and sustainability of Revolt Motors. Politely decline any off-topic queries.`;

const config = {
  responseModalities: [Modality.AUDIO],
  systemInstruction: systemInstruction,
  inputAudioTranscription: {},
  outputAudioTranscription: {},
  audioConfig: {
    inputSampleRateHertz: 16000,
    outputSampleRateHertz: 24000,
    outputAudioFormat: "pcm",
  },
};

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Session Manager Class
class SessionManager {
  constructor(ws) {
    this.ws = ws;
    this.session = null;
    this.pendingInputs = [];
    this.initializeSession();
  }

  async initializeSession() {
    try {
      this.session = await genAI.live.connect({
        model: model,
        callbacks: {
          onopen: () => console.log("Session opened"),
          onmessage: (msg) => this.handleMessage(msg),
          onerror: (err) => this.handleError(err),
          onclose: () => console.log("Session closed"),
        },
        config: config,
      });
      this.processPendingInputs();
    } catch (error) {
      console.error("Session initialization failed:", error);
      this.ws.close();
    }
  }

  handleMessage(message) {
    if (message.serverContent?.inputTranscription) {
      const transcript = message.serverContent.inputTranscription;
      this.ws.send(
        JSON.stringify({
          type: "user_transcript",
          text: transcript.text,
          language: transcript.language || "unknown",
        })
      );
    }

    if (message.data) {
      this.ws.send(Buffer.from(message.data, "base64"));
    }

    if (message.serverContent?.outputTranscription) {
      const transcript = message.serverContent.outputTranscription;
      this.ws.send(
        JSON.stringify({
          type: "ai_transcript",
          text: transcript.text,
          language: transcript.language || "unknown",
        })
      );
    }

    if (message.serverContent?.interrupted) {
      this.ws.send(JSON.stringify({ type: "interrupt" }));
    }
  }

  handleError(error) {
    console.error("Session error:", error);
    this.resetSession();
  }

  async resetSession() {
    try {
      if (this.session) {
        await this.session.close();
      }
      this.session = null;
      await this.initializeSession();
    } catch (error) {
      console.error("Session reset failed:", error);
    }
  }

  async processInput(data) {
    const base64Audio = data.toString("base64");
    if (!this.session) {
      this.pendingInputs.push(data);
      return;
    }
    this.session.sendRealtimeInput({
      audio: {
        data: base64Audio,
        mimeType: "audio/pcm;rate=16000",
      },
    });
  }

  async processPendingInputs() {
    while (this.pendingInputs.length > 0 && this.session) {
      const input = this.pendingInputs.shift();
      await this.processInput(input);
    }
  }
}

// WebSocket connection handler
wss.on("connection", (ws) => {
  console.log("Client connected");
  const sessionManager = new SessionManager(ws);

  ws.on("message", (data) => {
    if (Buffer.isBuffer(data)) {
      sessionManager.processInput(data);
    } else {
      const parsed = JSON.parse(data);
      if (parsed.type === "mic_off" && sessionManager.session) {
        sessionManager.session.sendRealtimeInput({ audioStreamEnd: true });
      }
    }
  });

  ws.on("close", () => {
    console.log("Client disconnected");
    if (sessionManager.session) {
      sessionManager.session.close();
    }
  });

  ws.on("error", (error) => {
    console.error("WebSocket error:", error);
  });
});

// Start server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
