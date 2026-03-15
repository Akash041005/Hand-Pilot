class HandTracker {
  constructor() {
    this.hands = null;
    this.isInitialized = false;
  }

  async initialize() {
    this.hands = new Hands({
      locateFile: (file) => {
        return `lib/${file}`;
      }
    });

    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5
    });

    this.isInitialized = true;
    console.log('HandTracker initialized');
  }

  onResults(callback) {
    if (this.hands) {
      this.hands.onResults(callback);
    }
  }

  async send(image) {
    if (this.hands && this.isInitialized) {
      await this.hands.send({ image: image });
    }
  }
}

window.handTracker = new HandTracker();
