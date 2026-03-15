class CursorOverlay {
  constructor() {
    this.cursor = null;
    this.cursorTrail = [];
    this.maxTrailLength = 5;
    this.initialize();
  }

  initialize() {
    this.cursor = document.getElementById('virtual-cursor');
    if (!this.cursor) {
      this.createCursor();
    }
    console.log('CursorOverlay initialized');
  }

  createCursor() {
    this.cursor = document.createElement('div');
    this.cursor.id = 'virtual-cursor';
    this.cursor.style.cssText = `
      position: fixed;
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(0,255,255,0.9) 0%, rgba(0,217,255,0.5) 50%, rgba(0,217,255,0.2) 100%);
      border: 2px solid rgba(255,255,255,0.8);
      box-shadow: 0 0 15px rgba(0,255,255,0.8), 0 0 30px rgba(0,217,255,0.4);
      pointer-events: none;
      z-index: 99999;
      transform: translate(-50%, -50%);
      transition: transform 0.05s ease-out;
      display: none;
    `;
    document.body.appendChild(this.cursor);

    for (let i = 0; i < this.maxTrailLength; i++) {
      const trail = document.createElement('div');
      trail.className = 'cursor-trail';
      trail.style.cssText = `
        position: fixed;
        width: ${16 - i * 2}px;
        height: ${16 - i * 2}px;
        border-radius: 50%;
        background: rgba(0,217,255,${0.3 - i * 0.05});
        pointer-events: none;
        z-index: 99998;
        transform: translate(-50%, -50%);
        transition: all 0.1s ease-out;
        display: none;
      `;
      document.body.appendChild(trail);
      this.cursorTrail.push(trail);
    }
  }

  show() {
    if (this.cursor) {
      this.cursor.style.display = 'block';
      this.cursorTrail.forEach(t => t.style.display = 'block');
    }
  }

  hide() {
    if (this.cursor) {
      this.cursor.style.display = 'none';
      this.cursorTrail.forEach(t => t.style.display = 'none');
    }
  }

  move(x, y) {
    if (!this.cursor) return;

    this.show();

    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;
    const canvasX = x * screenWidth / 100;
    const canvasY = y * screenHeight / 100;

    this.cursor.style.left = canvasX + 'px';
    this.cursor.style.top = canvasY + 'px';

    for (let i = 0; i < this.cursorTrail.length; i++) {
      setTimeout(() => {
        this.cursorTrail[i].style.left = canvasX + 'px';
        this.cursorTrail[i].style.top = canvasY + 'px';
      }, i * 30);
    }
  }

  click() {
    if (!this.cursor) return;
    this.cursor.style.transform = 'translate(-50%, -50%) scale(0.7)';
    setTimeout(() => {
      this.cursor.style.transform = 'translate(-50%, -50%) scale(1)';
    }, 100);
  }

  drag(isDragging) {
    if (!this.cursor) return;
    if (isDragging) {
      this.cursor.style.boxShadow = '0 0 20px rgba(255,100,100,0.8), 0 0 40px rgba(255,100,100,0.4)';
    } else {
      this.cursor.style.boxShadow = '0 0 15px rgba(0,255,255,0.8), 0 0 30px rgba(0,217,255,0.4)';
    }
  }
}

window.cursorOverlay = new CursorOverlay();
