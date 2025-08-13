const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const { GoogleGenAI, Modality } = require('@google/genai');
const dotenv = require('dotenv');

dotenv.config();
const genAI = new GoogleGenAI(process.env.GEMINI_API_KEY);

// Configuration
const model = 'gemini-2.5-flash-preview-native-audio-dialog';
const systemInstruction = `You are the official Revolt Motors AI assistant. 
Answer only about Revolt Motors products and services in the user's language. 
Keep responses concise and natural for voice conversation.`;

const config = {
  responseModalities: [Modality.AUDIO],
  systemInstruction: systemInstruction,
  inputAudioTranscription: { language: 'auto' },
  outputAudioTranscription: { language: 'auto' },
  audioConfig: {
    inputSampleRateHertz: 16000,
    outputSampleRateHertz: 24000,
    outputAudioFormat: 'pcm',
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
    this.isResponding = false;
    this.lastInputTime = 0;
    this.pendingInputs = [];
    this.initializeSession();
  }

  async initializeSession() {
    try {
      this.session = await genAI.live.connect({
        model: model,
        callbacks: {
          onopen: () => console.log('Session opened'),
          onmessage: (msg) => this.handleMessage(msg),
          onerror: (err) => this.handleError(err),
          onclose: () => console.log('Session closed')
        },
        config: config
      });
      this.processPendingInputs();
    } catch (error) {
      console.error('Session initialization failed:', error);
      this.ws.close();
    }
  }

  handleMessage(message) {
    // Handle user transcript
    if (message.serverContent?.inputTranscription) {
      const transcript = message.serverContent.inputTranscription;
      this.ws.send(JSON.stringify({
        type: 'user_transcript',
        text: transcript.text,
        language: transcript.language || 'unknown'
      }));
      this.lastInputTime = Date.now();
    }

    // Handle AI audio response
    if (message.data) {
      this.isResponding = true;
      this.ws.send(Buffer.from(message.data, 'base64'));
    }

    // Handle AI transcript
    if (message.serverContent?.outputTranscription) {
      const transcript = message.serverContent.outputTranscription;
      this.ws.send(JSON.stringify({
        type: 'ai_transcript',
        text: transcript.text,
        language: transcript.language || 'unknown'
      }));
    }

    // Handle turn completion
    if (message.serverContent?.turnComplete) {
      this.isResponding = false;
    }
  }

  handleError(error) {
    console.error('Session error:', error);
    this.resetSession();
  }

  async resetSession() {
    try {
      if (this.session) {
        await this.session.close();
      }
      this.session = null;
      this.isResponding = false;
      await this.initializeSession();
    } catch (error) {
      console.error('Session reset failed:', error);
    }
  }

  async processInput(data) {
    const base64Audio = data.toString('base64');
    const currentTime = Date.now();

    // If session isn't ready, queue the input
    if (!this.session) {
      this.pendingInputs.push(data);
      return;
    }

    // If AI is responding, handle interruption
    if (this.isResponding && (currentTime - this.lastInputTime > 100)) {
      console.log('Interruption detected - resetting session');
      await this.resetSession();
      this.pendingInputs.push(data); // Queue the interrupting input
      return;
    }

    // Send the input to the session
    this.lastInputTime = currentTime;
    this.session.sendRealtimeInput({
      audio: {
        data: base64Audio,
        mimeType: 'audio/pcm;rate=16000'
      }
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
wss.on('connection', (ws) => {
  console.log('Client connected');
  const sessionManager = new SessionManager(ws);

  ws.on('message', (data) => {
    if (Buffer.isBuffer(data)) {
      sessionManager.processInput(data);
    }
  });

  ws.on('close', () => {
    console.log('Client disconnected');
    if (sessionManager.session) {
      sessionManager.session.close();
    }
  });
});

// Start server
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});