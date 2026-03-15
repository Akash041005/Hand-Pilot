class Smoother {
  constructor(factor = 0.2) {
    this.factor = factor;
    this.lastX = null;
    this.lastY = null;
  }

  smooth(x, y) {
    if (this.lastX === null || this.lastY === null) {
      this.lastX = x;
      this.lastY = y;
      return { x, y };
    }

    const smoothX = this.lastX * (1 - this.factor) + x * this.factor;
    const smoothY = this.lastY * (1 - this.factor) + y * this.factor;

    this.lastX = smoothX;
    this.lastY = smoothY;

    return { x: smoothX, y: smoothY };
  }

  reset() {
    this.lastX = null;
    this.lastY = null;
  }
}

window.smoother = new Smoother(0.2);
