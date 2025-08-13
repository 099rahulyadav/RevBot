# RevBot - Revolt Motors Voice Chatbot

RevBot is a real-time conversational voice interface that replicates the functionality of the Revolt Motors chatbot using the Gemini Live API. It features a Next.js frontend with Tailwind CSS and TypeScript, and a Node.js/Express backend with WebSocket for real-time audio streaming.

## Features

- **Real-time Voice Interaction**: Engage in natural, low-latency conversations with the AI.
- **Interruptions**: Users can interrupt the AI mid-response, and the system will stop and process new input.
- **Multilingual Support**: Automatically detects and responds in the user's language.
- **Responsive UI**: Simple and clean interface with dark mode toggle and audio feedback for mic on/off.
- **Revolt Motors Focus**: AI responses are limited to Revolt Motors' products, services, and brand, emphasizing quality, innovation, and sustainability.

## Tech Stack

- **Frontend**: Next.js, TypeScript, Tailwind CSS, WebSocket, Web Audio API
- **Backend**: Node.js, Express, WebSocket, Gemini Live API
- **API**: Gemini Live API (`gemini-2.5-flash-preview-native-audio-dialog` for production, `gemini-2.0-flash-live-001` or `gemini-live-2.5-flash-preview` for testing)

## Folder Structure

```
RevBot/
├── frontend/
│   ├── public/
│   │   ├── audio-processor.js        # Audio worklet for processing mic input
│   │   ├── mic-off.mp3              # Sound for mic off
│   │   ├── mic-on.mp3               # Sound for mic on
│   │   ├── Rev.gif                  # Animated bot icon
│   │   ├── revolt_logo.svg          # Revolt Motors logo
│   ├── src/
│   │   └── app/
│   │       ├── globals.css          # Global styles with Tailwind
│   │       ├── layout.tsx           # Root layout
│   │       ├── page.tsx             # Main voice chat interface
│   ├── next.config.ts               # Next.js configuration
│   ├── tsconfig.json                # TypeScript configuration
│   ├── package.json                 # Frontend dependencies
│   ├── postcss.config.mjs           # PostCSS/Tailwind configuration
├── server/
│   ├── index.js                     # Express server with WebSocket
│   ├── package.json                 # Backend dependencies
├── Readme.md                        # This file
```

## Prerequisites

- Node.js (v18 or higher)
- npm
- Gemini Live API key from AI Studio
- Browser with WebSocket and Web Audio API support (e.g., Chrome, Firefox)

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <repository-url>
cd RevBot
```

### 2. Backend Setup

1. Navigate to the `server` directory:

   ```bash
   cd server
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the `server` directory and add your Gemini Live API key:

   ```env
   GEMINI_API_KEY=your-api-key-here
   ```

4. Start the backend server:

   ```bash
   node index.js
   ```

   The server will run on `http://localhost:3001`.

### 3. Frontend Setup

1. Navigate to the `frontend` directory:

   ```bash
   cd frontend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the Next.js development server:

   ```bash
   npm run dev
   ```

   The frontend will run on `http://localhost:3000`.

### 4. Testing

- For development, update the `model` variable in `server/index.js` to use `gemini-2.0-flash-live-001` or `gemini-live-2.5-flash-preview` to avoid rate limits.
- For production, use `gemini-2.5-flash-preview-native-audio-dialog` as specified.

### 5. Usage

1. Open `http://localhost:3000` in your browser.
2. Click the microphone button to start/stop recording.
3. Speak to interact with the AI, which responds in real-time.
4. Interrupt the AI by clicking the microphone button and speaking again.
5. Toggle dark mode using the switch in the top-right corner.

## System Instructions

The AI is configured with the following system prompt to ensure responses are focused on Revolt Motors:

```
You are Rev, an AI assistant created by Revolt Motors. Your role is to be a friendly, knowledgeable, and persuasive representative of the Revolt brand. Respond only to questions related to Revolt Motors’ products, services, and Revolt brand. Detect the user’s language and reply in that language. Keep responses concise and natural for voice conversation while being factual, confident, and persuasive. Always highlight the superior quality, innovation, and sustainability of Revolt Motors. Politely decline any off-topic queries.
```

## Notes

- Ensure your microphone is enabled and browser permissions are granted for audio access.
- The application uses WebSocket for real-time audio streaming between the frontend and backend.
- Audio is processed at 16kHz input and 24kHz output to match Gemini Live API requirements.

## Resources

- Revolt Motors Live App: https://live.revoltmotors.com/

- Gemini Live API Documentation: https://ai.google.dev/gemini-api/docs/live

- Gemini Live Interactive Playground: https://aistudio.google.com/live