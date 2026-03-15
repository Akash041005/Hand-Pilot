class CameraHandler {
  constructor() {
    this.video = null;
    this.stream = null;
  }

  async initialize(videoElement) {
    this.video = videoElement;
    
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        }
      });

      this.video.srcObject = this.stream;
      
      return new Promise((resolve, reject) => {
        this.video.onloadedmetadata = () => {
          this.video.play();
          console.log('Camera initialized');
          resolve(true);
        };
        this.video.onerror = (e) => {
          console.error('Video element error:', e);
          reject(new Error('Video element error'));
        };
      });
    } catch (error) {
      console.error('Camera error details:', error.name, error.message, error.stack);
      throw error;
    }
  }

  isReady() {
    return this.video && this.video.readyState >= 2;
  }

  stop() {
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
    }
  }
}

window.cameraHandler = new CameraHandler();
