// frontend/public/audio-processor.js
class AudioProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
  }

  process(inputs, outputs, parameters) {
    const inputData = inputs[0][0]; // First channel (mono)
    if (inputData) {
      // Convert float32 to int16
      const int16Array = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        int16Array[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32768));
      }
      // Send to main thread
      this.port.postMessage(int16Array.buffer);
    }
    return true; // Keep processor alive
  }
}

registerProcessor('audio-processor', AudioProcessor);