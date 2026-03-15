class CoordinateMapper {
  constructor() {
    this.screenWidth = 1920;
    this.screenHeight = 1080;
  }

  async initialize() {
    const size = await window.handpilot.getScreenSize();
    this.screenWidth = size.width;
    this.screenHeight = size.height;
    console.log('Screen size:', this.screenWidth, this.screenHeight);
  }

  toScreenCoords(normalizedX, normalizedY) {
    return {
      x: normalizedX * this.screenWidth,
      y: normalizedY * this.screenHeight
    };
  }

  toPercentCoords(screenX, screenY) {
    return {
      x: (screenX / this.screenWidth) * 100,
      y: (screenY / this.screenHeight) * 100
    };
  }
}

window.coordinateMapper = new CoordinateMapper();
