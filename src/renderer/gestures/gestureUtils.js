const PINCH_THRESHOLD = 0.08;
const PINCH_HOLD_DURATION = 400;
const TRIPLE_PINCH_MAX_DELAY = 300;
const TRIPLE_PINCH_COUNT = 3;

function getPinchDistance(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  return Math.sqrt(
    Math.pow(thumbTip.x - indexTip.x, 2) + 
    Math.pow(thumbTip.y - indexTip.y, 2)
  );
}

function isPinching(landmarks) {
  return getPinchDistance(landmarks) < PINCH_THRESHOLD;
}

function detectClickGesture(landmarks) {
  return isPinching(landmarks);
}

function detectDragStart(landmarks) {
  return isPinching(landmarks);
}

function detectScrollGesture(landmarks) {
  const indexTip = landmarks[8];
  const indexPIP = landmarks[6];
  const middleTip = landmarks[12];
  const middlePIP = landmarks[10];
  
  const indexExtended = indexTip.y < indexPIP.y;
  const middleExtended = middleTip.y < middlePIP.y;
  
  return indexExtended && middleExtended;
}

function getScrollDelta(currentY, lastY) {
  if (lastY === 0) return 0;
  const delta = (lastY - currentY) * 500;
  return Math.abs(delta) > 20 ? delta : 0;
}

function detectCursorMovement(landmarks) {
  const indexTip = landmarks[8];
  const indexPIP = landmarks[6];
  
  const indexExtended = indexTip.y < indexPIP.y;
  
  if (indexExtended) {
    return {
      x: (1 - indexTip.x) * 100,
      y: indexTip.y * 100
    };
  }
  return null;
}

function detectScreenshot(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const indexPIP = landmarks[6];
  const middlePIP = landmarks[10];
  const ringPIP = landmarks[14];
  const pinkyPIP = landmarks[18];

  const pinchDistance = getPinchDistance(landmarks);

  const fingersExtended = [
    indexTip.y < indexPIP.y,
    middleTip.y < middlePIP.y,
    ringTip.y < ringPIP.y,
    pinkyTip.y < pinkyPIP.y
  ].filter(Boolean).length;

  return fingersExtended >= 4 && pinchDistance > 0.25;
}

function detectAllFingersExtended(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const thumbIP = landmarks[3];
  const indexPIP = landmarks[6];
  const middlePIP = landmarks[10];
  const ringPIP = landmarks[14];
  const pinkyPIP = landmarks[18];

  return (
    thumbTip.x < thumbIP.x + 0.05 &&
    indexTip.y < indexPIP.y &&
    middleTip.y < middlePIP.y &&
    ringTip.y < ringPIP.y &&
    pinkyTip.y < pinkyPIP.y
  );
}

window.gestureUtils = {
  getPinchDistance,
  isPinching,
  PINCH_THRESHOLD,
  PINCH_HOLD_DURATION,
  TRIPLE_PINCH_MAX_DELAY,
  TRIPLE_PINCH_COUNT,
  detectClickGesture,
  detectDragStart,
  detectScrollGesture,
  getScrollDelta,
  detectCursorMovement,
  detectScreenshot,
  detectAllFingersExtended
};
