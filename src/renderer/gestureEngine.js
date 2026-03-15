class GestureEngine {
  constructor() {
    this.isTracking = true;
    
    this.state = {
      previousGesture: null,
      currentGesture: null,
      gestureStartTime: 0,
      gestureDuration: 0
    };

    this.pinchState = {
      isPinching: false,
      startTime: 0,
      pinchCount: 0,
      lastPinchEndTime: 0,
      isDragging: false
    };

    this.lastActionTime = 0;
    this.lastScrollY = 0;
    this.screenshotCooldown = 0;
    this.waveHistory = [];
    this.zoomStartDistance = 0;
    this.zoomActive = false;
    
    this.actionCooldown = 250;
    this.screenshotCooldownTime = 2000;
    this.lastCursorX = 50;
    this.lastCursorY = 50;
  }

  process(results) {
    if (!this.isTracking) return;

    const { multiHandLandmarks, multiHandedness } = results;
    
    if (!multiHandLandmarks || multiHandLandmarks.length === 0) {
      window.cursorOverlay.hide();
      this.handleNoHand();
      return;
    }

    const rightHand = this.findHand(multiHandLandmarks, multiHandedness, 'Right');
    const leftHand = this.findHand(multiHandLandmarks, multiHandedness, 'Left');

    if (rightHand) {
      this.processRightHand(rightHand);
    }

    if (leftHand) {
      this.processLeftHand(leftHand);
    }

    if (multiHandLandmarks.length === 2) {
      this.processTwoHands(multiHandLandmarks[0], multiHandLandmarks[1]);
    }

    this.drawLandmarks(rightHand || leftHand);
  }

  findHand(landmarks, handedness, targetHand) {
    if (!handedness) return landmarks[0];
    
    for (let i = 0; i < handedness.length; i++) {
      if (handedness[i].label === targetHand) {
        return landmarks[i];
      }
    }
    return landmarks[0];
  }

  updateGestureState(newGesture) {
    const now = performance.now();
    
    if (newGesture !== this.state.currentGesture) {
      this.state.previousGesture = this.state.currentGesture;
      this.state.currentGesture = newGesture;
      this.state.gestureStartTime = now;
      this.state.gestureDuration = 0;
      
      return true;
    }
    
    this.state.gestureDuration = now - this.state.gestureStartTime;
    return false;
  }

  handleNoHand() {
    if (this.pinchState.isDragging) {
      this.endDrag('hand_lost');
    }
    
    this.pinchState.isPinching = false;
    this.updateGestureState('none');
  }

  processRightHand(landmarks) {
    const now = performance.now();
    const isCurrentlyPinching = gestureUtils.isPinching(landmarks);
    
    if (gestureUtils.detectScreenshot(landmarks)) {
      if (now - this.screenshotCooldown > this.screenshotCooldownTime) {
        this.screenshotCooldown = now;
        this.log('GESTURE: Screenshot');
        window.handpilot.screenshot();
        this.lastActionTime = now;
        return;
      }
    }

    if (isCurrentlyPinching) {
      if (!this.pinchState.isPinching) {
        this.pinchState.isPinching = true;
        this.pinchState.startTime = now;
        this.log('PINCH: Started');
      }
      
      const pinchDuration = now - this.pinchState.startTime;
      
      if (!this.pinchState.isDragging && pinchDuration > gestureUtils.PINCH_HOLD_DURATION) {
        this.log('DRAG: Start');
        window.handpilot.leftClickDown();
        window.cursorOverlay.drag(true);
        this.pinchState.isDragging = true;
        this.lastActionTime = now;
        this.updateGestureState('drag');
      }
      
      this.updateGestureState('pinch_hold');
      return;
    }
    
    if (this.pinchState.isPinching && !isCurrentlyPinching) {
      const pinchDuration = now - this.pinchState.startTime;
      const timeSinceLastPinch = now - this.pinchState.lastPinchEndTime;
      
      this.log(`PINCH: Ended (duration: ${pinchDuration}ms)`);
      
      if (this.pinchState.isDragging) {
        this.endDrag('release');
      } else if (pinchDuration < gestureUtils.PINCH_HOLD_DURATION) {
        if (timeSinceLastPinch < gestureUtils.TRIPLE_PINCH_MAX_DELAY && this.pinchState.pinchCount > 0) {
          this.pinchState.pinchCount++;
        } else {
          this.pinchState.pinchCount = 1;
        }
        
        this.pinchState.lastPinchEndTime = now;
        
        if (this.pinchState.pinchCount >= gestureUtils.TRIPLE_PINCH_COUNT) {
          if (now - this.lastActionTime > this.actionCooldown) {
            this.log('RIGHT CLICK: Triple pinch triggered');
            window.handpilot.rightClick();
            window.cursorOverlay.click();
            this.lastActionTime = now;
            this.pinchState.pinchCount = 0;
          }
        } else {
          if (now - this.lastActionTime > this.actionCooldown) {
            this.log('CLICK: Single pinch triggered');
            window.handpilot.leftClick();
            window.cursorOverlay.click();
            this.lastActionTime = now;
          }
        }
      }
      
      this.pinchState.isPinching = false;
    }

    if (gestureUtils.detectScrollGesture(landmarks)) {
      const indexTip = landmarks[8];
      const delta = gestureUtils.getScrollDelta(indexTip.y, this.lastScrollY);
      if (delta !== 0 && now - this.lastActionTime > this.actionCooldown) {
        this.log('SCROLL:', delta);
        window.handpilot.scroll(delta);
        this.lastActionTime = now;
      }
      this.lastScrollY = indexTip.y;
      this.updateGestureState('scroll');
      return;
    }
    this.lastScrollY = 0;

    const cursorPos = gestureUtils.detectCursorMovement(landmarks);
    if (cursorPos) {
      const smoothed = smoother.smooth(cursorPos.x, cursorPos.y);
      this.lastCursorX = smoothed.x;
      this.lastCursorY = smoothed.y;
      
      this.log('CURSOR:', smoothed.x.toFixed(2), smoothed.y.toFixed(2));
      window.handpilot.moveCursor(smoothed.x, smoothed.y);
      window.cursorOverlay.move(smoothed.x, smoothed.y);
      this.updateGestureState('cursor_move');
    }
  }

  endDrag(reason) {
    if (this.pinchState.isDragging) {
      this.log('DRAG: End (' + reason + ')');
      window.handpilot.leftClickUp();
      window.cursorOverlay.drag(false);
      this.pinchState.isDragging = false;
      this.lastActionTime = performance.now();
    }
  }

  processLeftHand(landmarks) {
    const now = performance.now();
    const indexTip = landmarks[8];
    const currentX = indexTip.x;

    this.waveHistory.push(currentX);
    if (this.waveHistory.length > 20) {
      this.waveHistory.shift();
    }

    if (this.waveHistory.length >= 10) {
      const recent = this.waveHistory.slice(-5);
      const older = this.waveHistory.slice(0, 5);
      const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
      const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;

      if (recentAvg - olderAvg > 0.12) {
        this.log('GESTURE: Wave left (ALT+TAB)');
        window.handpilot.altTab('next');
        this.waveHistory = [];
        this.lastActionTime = now;
      } else if (olderAvg - recentAvg > 0.12) {
        this.log('GESTURE: Wave right (ALT+SHIFT+TAB)');
        window.handpilot.altTab('prev');
        this.waveHistory = [];
        this.lastActionTime = now;
      }
    }
  }

  processTwoHands(hand1, hand2) {
    const index1 = hand1[8];
    const index2 = hand2[8];
    
    const distance = Math.sqrt(
      Math.pow(index1.x - index2.x, 2) + 
      Math.pow(index1.y - index2.y, 2)
    );

    const now = performance.now();

    if (!this.zoomActive) {
      this.zoomStartDistance = distance;
      this.zoomActive = true;
    } else {
      const delta = distance - this.zoomStartDistance;
      
      if (delta > 0.1 && now - this.lastActionTime > this.actionCooldown) {
        this.log('GESTURE: Zoom in');
        window.handpilot.zoom('in');
        this.zoomStartDistance = distance;
        this.lastActionTime = now;
      } else if (delta < -0.1 && now - this.lastActionTime > this.actionCooldown) {
        this.log('GESTURE: Zoom out');
        window.handpilot.zoom('out');
        this.zoomStartDistance = distance;
        this.lastActionTime = now;
      }
    }
  }

  log(message, ...args) {
    const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
    console.log(`[${timestamp}] ${message}`, ...args);
  }

  drawLandmarks(landmarks) {
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!landmarks) return;

    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0, 217, 255, 0.8)';
    ctx.fillStyle = 'rgba(0, 255, 136, 0.8)';

    for (const landmark of landmarks) {
      const x = landmark.x * canvas.width;
      const y = landmark.y * canvas.height;
      
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 2 * Math.PI);
      ctx.fill();
    }

    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4],
      [0, 5], [5, 6], [6, 7], [7, 8],
      [0, 9], [9, 10], [10, 11], [11, 12],
      [0, 13], [13, 14], [14, 15], [15, 16],
      [0, 17], [17, 18], [18, 19], [19, 20],
      [5, 9], [9, 13], [13, 17]
    ];

    ctx.beginPath();
    for (const [start, end] of connections) {
      const startPoint = landmarks[start];
      const endPoint = landmarks[end];
      
      ctx.moveTo(startPoint.x * canvas.width, startPoint.y * canvas.height);
      ctx.lineTo(endPoint.x * canvas.width, endPoint.y * canvas.height);
    }
    ctx.stroke();
  }

  setTracking(state) {
    this.isTracking = state;
    if (!state) {
      window.cursorOverlay.hide();
      this.endDrag('tracking_disabled');
    }
  }
}

window.gestureEngine = new GestureEngine();
