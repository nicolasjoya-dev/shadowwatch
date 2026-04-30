class MotionDetector {
  constructor({ sensitivity = 30, onMotion }) {
    this.sensitivity = sensitivity;
    this.onMotion = onMotion;
    this.previousFrame = null;
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.active = false;
    this.cooldown = false;
  }

  start(videoElement) {
    this.video = videoElement;
    this.active = true;
    this._detect();
  }

  stop() { this.active = false; }

  setSensitivity(value) { this.sensitivity = value; }

  _detect() {
    if (!this.active) return;

    const { video, canvas, ctx } = this;
    if (video.readyState < 2) {
      requestAnimationFrame(() => this._detect());
      return;
    }

    canvas.width = 160;  // Low res for perf
    canvas.height = 90;
    ctx.drawImage(video, 0, 0, 160, 90);

    const current = ctx.getImageData(0, 0, 160, 90);

    if (this.previousFrame) {
      const score = this._diff(this.previousFrame.data, current.data);
      const threshold = 100 - this.sensitivity; // invert: higher sens = lower threshold

      if (score > threshold && !this.cooldown) {
        this.cooldown = true;
        this.onMotion(this._snapshot());
        setTimeout(() => { this.cooldown = false; }, 5000); // 5s cooldown
      }
    }

    this.previousFrame = current;
    setTimeout(() => this._detect(), 200); // 5fps analysis
  }

  _diff(a, b) {
    let changed = 0;
    for (let i = 0; i < a.length; i += 4) {
      const dr = Math.abs(a[i] - b[i]);
      const dg = Math.abs(a[i+1] - b[i+1]);
      const db = Math.abs(a[i+2] - b[i+2]);
      if ((dr + dg + db) / 3 > 25) changed++;
    }
    return (changed / (a.length / 4)) * 100;
  }

  _snapshot() {
    // Full res snapshot
    const snap = document.createElement('canvas');
    snap.width = this.video.videoWidth;
    snap.height = this.video.videoHeight;
    snap.getContext('2d').drawImage(this.video, 0, 0);
    return snap.toDataURL('image/jpeg', 0.8);
  }
}