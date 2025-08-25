"use client";

import { useState, useEffect, useRef } from "react";
import { FaMicrophone, FaMicrophoneSlash } from "react-icons/fa";

export default function Home() {
  const [isMicOn, setIsMicOn] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isAIResponding, setIsAIResponding] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<AudioBufferSourceNode[]>([]);
  const lastEndTimeRef = useRef<number>(0);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const audioBufferRef = useRef<Int16Array[]>([]);

  // 🔊 Helper to play sound effect
  const playSound = (src: string) => {
    const audio = new Audio(src);
    audio.play();
  };

  // WebSocket connection
  useEffect(() => {
    wsRef.current = new WebSocket(process.env.NEXT_PUBLIC_BACKEND_WS_URL || "ws://localhost:8000/ws");

    wsRef.current.onmessage = (event) => {
      if (typeof event.data === "string") {
        const data = JSON.parse(event.data);
        if (data.type === "interrupt") {
          audioQueueRef.current.forEach((source) => source.stop());
          audioQueueRef.current = [];
          lastEndTimeRef.current = audioContextRef.current?.currentTime || 0;
          setIsAIResponding(false);
          return;
        }
        if (data.type === "ai_transcript") {
          setIsAIResponding(true);
        }
      } else if (event.data instanceof Blob) {
        event.data.arrayBuffer().then((arrayBuffer) => {
          playAudioChunk(new Uint8Array(arrayBuffer));
        });
      }
    };

    return () => {
      wsRef.current?.close();
    };
  }, []);

  const playAudioChunk = async (audioData: Uint8Array) => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
    }
    const audioContext = audioContextRef.current;
    const int16Array = new Int16Array(audioData.buffer);
    const float32Array = new Float32Array(int16Array.length);
    for (let i = 0; i < int16Array.length; i++) {
      float32Array[i] = int16Array[i] / 32768;
    }
    const audioBuffer = audioContext.createBuffer(
      1,
      float32Array.length,
      24000
    );
    audioBuffer.copyToChannel(float32Array, 0);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    const startTime = Math.max(
      audioContext.currentTime,
      lastEndTimeRef.current
    );
    source.start(startTime);
    lastEndTimeRef.current = startTime + audioBuffer.duration;
    audioQueueRef.current.push(source);
    source.onended = () => {
      audioQueueRef.current = audioQueueRef.current.filter((s) => s !== source);
      if (audioQueueRef.current.length === 0) {
        setIsAIResponding(false);
      }
    };
  };

  const toggleMic = async () => {
    if (!isMicOn) {
      playSound("/mic-on.mp3");
      try {
        mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        const audioContext = new AudioContext({ sampleRate: 16000 });
        await audioContext.audioWorklet.addModule("/audio-processor.js");
        const source = audioContext.createMediaStreamSource(
          mediaStreamRef.current
        );
        workletNodeRef.current = new AudioWorkletNode(
          audioContext,
          "audio-processor"
        );
        workletNodeRef.current.port.onmessage = (e) => {
          const chunk = new Int16Array(e.data);
          audioBufferRef.current.push(chunk);
          if (audioBufferRef.current.reduce((acc, c) => acc + c.length, 0) >= 8000) {
            const combined = new Int16Array(audioBufferRef.current.reduce((acc, c) => acc + c.length, 0));
            let offset = 0;
            audioBufferRef.current.forEach((c) => {
              combined.set(c, offset);
              offset += c.length;
            });
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
              wsRef.current.send(combined.buffer);
            }
            audioBufferRef.current = [];
          }
        };
        source.connect(workletNodeRef.current);
        workletNodeRef.current.connect(audioContext.destination);
      } catch (error) {
        console.error("Mic access error:", error);
      }
    } else {
      playSound("/mic-off.mp3");
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
      workletNodeRef.current?.disconnect();
      audioContextRef.current?.close();
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "mic_off" }));
      }
      audioBufferRef.current = [];
      window.location.reload(); // Refresh page on mic-off
    }
    setIsMicOn((prev) => !prev);
  };

  return (
    <div
      className={`min-h-screen  flex flex-col items-center justify-center transition-colors duration-300 ${
        isDarkMode ? "bg-black text-white" : "bg-gray-100 text-gray-900"
      }`}
    >
      {/* Header with Logo and Dark Mode Toggle */}
      <div className="absolute m-1.5 top-6 left-6 ">
        <img
          src="/revolt_logo.svg"
          alt="Revolt Logo"
          className={`w-14 ${isDarkMode ? "filter invert" : ""}`}
        />
      </div>

      <div className="absolute m-1.5 top-4 right-4">
        <label className="relative inline-flex items-center cursor-pointer">
          <input
            type="checkbox"
            checked={isDarkMode}
            onChange={() => setIsDarkMode((prev) => !prev)}
            className="sr-only"
          />
          <div
            className={`w-13.5 h-6.5 rounded-full transition-colors duration-200 ${
              isDarkMode ? "bg-blue-500" : "bg-gray-300"
            }`}
          >
            <div
              className={`absolute w-5.5 h-5.5 rounded-full top-0.5 transition-transform duration-200 ${
                isDarkMode ? "translate-x-6 bg-gray-700" : "translate-x-1 bg-white"
              }`}
            />
          </div>
        </label>
      </div>

      {/* Main Content */}
      <div className="flex flex-col items-center justify-center px-6 py-auto">
        {/* Bot & Title */}
        <div className="flex items-center mb-10 mt-16 space-x-6">
          <img src="/Rev.gif" alt="Bot" className="w-22 h-22" />
          <h1 className="text-5xl font-bold">Talk to Rev</h1>
        </div>

        {/* Mic Button and Loading Indicator */}
        <div className="flex flex-col items-center">
          <button
            onClick={toggleMic}
            className={`mt-6 w-18 h-18 rounded-full flex items-center justify-center shadow-lg focus:outline-none 
              transition-all duration-300 ease-in-out transform
              ${
                isMicOn
                  ? "bg-red-500 hover:bg-red-600 hover:scale-110"
                  : "bg-blue-500 hover:bg-blue-600 hover:scale-110"
              }`}
          >
            {isMicOn ? (
              <FaMicrophoneSlash className="w-6 h-6 text-white animate-pulse" />
            ) : (
              <FaMicrophone className="w-6 h-6 text-white" />
            )}
          </button>
          {isAIResponding && (
            <div className="mt-4 text-sm animate-pulse">AI is responding...</div>
          )}
        </div>
      </div>

      {/* Bottom spacing */}
      <div className="pb-20"></div>
    </div>
  );
}
