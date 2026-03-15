class HandPilot {
  constructor() {
    this.video = document.getElementById('video');
    this.canvas = document.getElementById('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.fpsDisplay = document.getElementById('fps');
    this.gestureDisplay = document.getElementById('gesture');
    this.errorOverlay = document.getElementById('error');
    this.errorMessage = document.getElementById('error-message');
    
    this.isTracking = true;
    this.hands = null;
    this.lastFrameTime = 0;
    this.frameCount = 0;
    this.fps = 0;
    
    this.previousX = 50;
    this.previousY = 50;
    
    this.pinchState = { isPinching: false, wasDragging: false, startTime: 0 };
    
    this.lastActionTime = 0;
    this.lastScrollY = 0;
    this.scrollActive = false;
    this.scrollHistory = [];
    
    this.waveHistoryX = [];
    this.waveHistoryY = [];
    this.lastAltTabTime = 0;
    this.lastWinTabTime = 0;
    
    this.zoomStartDistance = 0;
    this.zoomActive = false;
    this.zoomCooldown = 0;
    
    this.screenshotCooldown = 0;
    
    this.ACTION_DEBOUNCE = 350;
    this.SCREENSHOT_COOLDOWN = 2500;
    this.SMOOTHING_FACTOR = 0.12;
    this.PINCH_HOLD_MS = 300;
    this.ALTTAB_COOLDOWN = 1000;
    this.WINTAB_COOLDOWN = 1000;
    
    this.init();
  }

  async init() {
    this.setupEventListeners();
    await this.initializeHandTracking();
    await this.startCamera();
  }

  setupEventListeners() {
    document.getElementById('tracking-btn').addEventListener('click', (e) => {
      this.isTracking = !this.isTracking;
      e.target.classList.toggle('active', this.isTracking);
      e.target.textContent = this.isTracking ? 'Tracking' : 'Paused';
      window.handpilot.setTrackingState(this.isTracking);
    });

    document.getElementById('close-btn').addEventListener('click', () => window.close());

    window.handpilot.onTrackingStateChanged((state) => {
      this.isTracking = state;
      const btn = document.getElementById('tracking-btn');
      btn.classList.toggle('active', state);
      btn.textContent = state ? 'Tracking' : 'Paused';
    });
  }

  async initializeHandTracking() {
    this.hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    this.hands.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.5
    });

    this.hands.onResults((results) => this.onResults(results));
  }

  async startCamera() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      });
      this.video.srcObject = stream;
      this.video.onloadedmetadata = () => {
        this.video.play();
        this.setupCanvas();
        this.startProcessing();
        this.errorOverlay.classList.add('hidden');
      };
    } catch (error) {
      this.errorMessage.textContent = `Camera error: ${error.message}`;
      this.errorOverlay.classList.remove('hidden');
    }
  }

  setupCanvas() {
    this.canvas.width = this.video.videoWidth || 640;
    this.canvas.height = this.video.videoHeight || 480;
  }

  startProcessing() {
    const processFrame = async () => {
      if (this.isTracking && this.video.readyState >= 2) {
        await this.hands.send({ image: this.video });
      }
      this.updateFPS();
      requestAnimationFrame(processFrame);
    };
    processFrame();
  }

  updateFPS() {
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastFrameTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this.lastFrameTime = now;
      this.fpsDisplay.textContent = `${this.fps} FPS`;
    }
  }

  canPerformAction() {
    const now = performance.now();
    if (now - this.lastActionTime < this.ACTION_DEBOUNCE) return false;
    this.lastActionTime = now;
    return true;
  }

  onResults(results) {
    this.ctx.save();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(results.image, 0, 0, this.canvas.width, this.canvas.height);
    
    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      this.processHands(results.multiHandLandmarks, results.multiHandedness);
    } else {
      this.handleNoHand();
      this.gestureDisplay.textContent = 'No hand';
    }
    
    this.ctx.restore();
  }

  handleNoHand() {
    if (this.pinchState.wasDragging) {
      window.handpilot.leftClickUp();
      if (window.cursorOverlay) window.cursorOverlay.drag(false);
      this.pinchState.wasDragging = false;
    }
    this.pinchState.isPinching = false;
    this.scrollActive = false;
    this.scrollHistory = [];
    this.waveHistoryX = [];
    this.waveHistoryY = [];
  }

  processHands(landmarks, handedness) {
    if (!this.isTracking) return;

    const rightHand = this.findHand(landmarks, handedness, 'Right');
    const leftHand = this.findHand(landmarks, handedness, 'Left');

    if (landmarks.length === 2 && rightHand && leftHand) {
      this.handleTwoHands(rightHand, leftHand);
      return;
    }

    if (landmarks.length === 1) {
      const activeHand = rightHand || leftHand;
      if (activeHand) this.processSingleHand(activeHand);
    }
  }

  findHand(landmarks, handedness, targetHand) {
    if (!handedness) return landmarks[0];
    for (let i = 0; i < handedness.length; i++) {
      if (handedness[i].label === targetHand) return landmarks[i];
    }
    return null;
  }

  handleTwoHands(rightHand, leftHand) {
    const now = performance.now();
    const isRightClosed = this.isFist(rightHand);
    const isLeftClosed = this.isFist(leftHand);
    
    if (isRightClosed || isLeftClosed) {
      const openHand = isRightClosed ? leftHand : rightHand;
      
      const winTabDir = this.detectVerticalWave(openHand);
      if (winTabDir && now - this.lastWinTabTime > this.WINTAB_COOLDOWN) {
        this.lastWinTabTime = now;
        console.log('WIN+TAB:', winTabDir);
        this.gestureDisplay.textContent = `Task View`;
        window.handpilot.winTab();
        return;
      }
      
      const altTabDir = this.detectHorizontalWave(openHand);
      if (altTabDir && now - this.lastAltTabTime > this.ALTTAB_COOLDOWN) {
        this.lastAltTabTime = now;
        console.log('ALT+TAB:', altTabDir);
        this.gestureDisplay.textContent = `Alt+Tab ${altTabDir}`;
        window.handpilot.altTab(altTabDir);
        return;
      }
    }
    
    const distance = this.getDistance(rightHand[8], leftHand[8]);
    if (!this.zoomActive) {
      this.zoomStartDistance = distance;
      this.zoomActive = true;
    } else {
      const delta = distance - this.zoomStartDistance;
      if (now - this.zoomCooldown > this.ACTION_DEBOUNCE) {
        if (delta > 0.15) {
          this.zoomCooldown = now;
          console.log('Zoom in');
          this.gestureDisplay.textContent = 'Zoom in';
          window.handpilot.zoom('in');
        } else if (delta < -0.15) {
          this.zoomCooldown = now;
          console.log('Zoom out');
          this.gestureDisplay.textContent = 'Zoom out';
          window.handpilot.zoom('out');
        }
      }
    }
  }

  isFist(landmarks) {
    const tips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
    const pips = [landmarks[6], landmarks[10], landmarks[14], landmarks[18]];
    return tips.every((tip, i) => tip.y > pips[i].y + 0.03);
  }

  detectVerticalWave(landmarks) {
    const indexTip = landmarks[8];
    this.waveHistoryY.push(indexTip.y);
    if (this.waveHistoryY.length > 20) this.waveHistoryY.shift();
    
    if (this.waveHistoryY.length >= 12) {
      const recent = this.waveHistoryY.slice(-6);
      const older = this.waveHistoryY.slice(0, 6);
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
      
      if (olderAvg - recentAvg > 0.1) {
        this.waveHistoryY = [];
        return 'up';
      }
    }
    return null;
  }

  detectHorizontalWave(landmarks) {
    const indexTip = landmarks[8];
    this.waveHistoryX.push(indexTip.x);
    if (this.waveHistoryX.length > 20) this.waveHistoryX.shift();
    
    if (this.waveHistoryX.length >= 12) {
      const recent = this.waveHistoryX.slice(-6);
      const older = this.waveHistoryX.slice(0, 6);
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
      
      if (recentAvg - olderAvg > 0.1) {
        this.waveHistoryX = [];
        return 'next';
      } else if (olderAvg - recentAvg > 0.1) {
        this.waveHistoryX = [];
        return 'prev';
      }
    }
    return null;
  }

  processSingleHand(landmarks) {
    const now = performance.now();
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const middleTip = landmarks[12];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];

    const indexPIP = landmarks[6];
    const middlePIP = landmarks[10];
    const ringPIP = landmarks[14];
    const pinkyPIP = landmarks[18];

    const pinchDistance = this.getDistance(thumbTip, indexTip);
    const isPinching = pinchDistance < 0.07;

    const indexExtended = indexTip.y < indexPIP.y;
    const middleExtended = middleTip.y < middlePIP.y;
    const ringExtended = ringTip.y < ringPIP.y;
    const pinkyExtended = pinkyTip.y < pinkyPIP.y;
    
    const fingersExtended = [indexExtended, middleExtended, ringExtended, pinkyExtended].filter(Boolean).length;

    if (fingersExtended >= 4 && pinchDistance > 0.25) {
      if (now - this.screenshotCooldown > this.SCREENSHOT_COOLDOWN) {
        this.screenshotCooldown = now;
        console.log('Screenshot');
        this.gestureDisplay.textContent = 'Screenshot';
        window.handpilot.screenshot();
        return;
      }
    }

    const isClosed = this.isFist(landmarks);
    
    if (isClosed) {
      this.gestureDisplay.textContent = 'Fist';
      return;
    }

    if (isPinching) {
      if (!this.pinchState.isPinching) {
        this.pinchState.isPinching = true;
        this.pinchState.startTime = now;
      }
      
      const pinchDuration = now - this.pinchState.startTime;
      
      if (pinchDuration > this.PINCH_HOLD_MS && !this.pinchState.wasDragging) {
        this.pinchState.wasDragging = true;
        console.log('Drag start');
        this.gestureDisplay.textContent = 'Dragging';
        window.handpilot.leftClickDown();
        if (window.cursorOverlay) window.cursorOverlay.drag(true);
      }
      
      if (this.pinchState.wasDragging) {
        this.gestureDisplay.textContent = 'Dragging';
        this.moveCursor({ x: indexTip.x, y: indexTip.y });
        return;
      }
      
      this.gestureDisplay.textContent = 'Pinch';
      return;
    }
    
    if (this.pinchState.isPinching && !isPinching) {
      const pinchDuration = now - this.pinchState.startTime;
      this.pinchState.isPinching = false;
      
      if (this.pinchState.wasDragging) {
        console.log('Drag end');
        this.gestureDisplay.textContent = 'Drag end';
        window.handpilot.leftClickUp();
        if (window.cursorOverlay) window.cursorOverlay.drag(false);
        this.pinchState.wasDragging = false;
        return;
      }
      
      if (pinchDuration < this.PINCH_HOLD_MS && this.canPerformAction()) {
        console.log('Click');
        this.gestureDisplay.textContent = 'Click';
        window.handpilot.leftClick();
        if (window.cursorOverlay) window.cursorOverlay.click();
        return;
      }
    }

    if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
      this.handleScroll(indexTip.y, now);
      return;
    } else {
      this.scrollActive = false;
      this.scrollHistory = [];
      this.lastScrollY = 0;
    }

    if (indexExtended && !this.pinchState.wasDragging) {
      this.moveCursor({ x: indexTip.x, y: indexTip.y });
      this.gestureDisplay.textContent = 'Cursor';
      return;
    }

    this.gestureDisplay.textContent = 'Idle';
  }

  handleScroll(currentY, now) {
    this.scrollHistory.push(currentY);
    if (this.scrollHistory.length > 8) this.scrollHistory.shift();
    
    if (!this.scrollActive) {
      this.scrollActive = true;
      this.lastScrollY = currentY;
      this.gestureDisplay.textContent = 'Scroll mode';
      return;
    }
    
    if (this.scrollHistory.length >= 5) {
      const recent = this.scrollHistory.slice(-3);
      const older = this.scrollHistory.slice(0, 3);
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
      
      const delta = (olderAvg - recentAvg) * 500;
      
      if (Math.abs(delta) > 5 && this.canPerformAction()) {
        console.log('Scroll:', delta > 0 ? 'up' : 'down');
        this.gestureDisplay.textContent = `Scroll ${delta > 0 ? 'up' : 'down'}`;
        window.handpilot.scroll(delta > 0 ? 3 : -3);
      }
    }
    
    this.lastScrollY = currentY;
  }

  getDistance(p1, p2) {
    return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
  }

  moveCursor(position) {
    const x = (1 - position.x) * 100;
    const y = position.y * 100;
    const smoothX = this.previousX * (1 - this.SMOOTHING_FACTOR) + x * this.SMOOTHING_FACTOR;
    const smoothY = this.previousY * (1 - this.SMOOTHING_FACTOR) + y * this.SMOOTHING_FACTOR;
    this.previousX = smoothX;
    this.previousY = smoothY;
    window.handpilot.moveCursor(smoothX, smoothY);
    if (window.cursorOverlay) window.cursorOverlay.move(smoothX, smoothY);
  }
}

document.addEventListener('DOMContentLoaded', () => new HandPilot());
