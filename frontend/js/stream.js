class ShadowStream {
  constructor({ roomId, socket, isCamera = false }) {
    this.roomId = roomId;
    this.socket = socket;
    this.isCamera = isCamera;
    this.peerConnections = new Map();
    this.localStream = null;

    this.iceConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };
  }

  async startCamera(videoEl) {
    this.localStream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720, facingMode: 'environment' },
      audio: false
    });
    videoEl.srcObject = this.localStream;

    this.socket.emit('register-camera', { roomId: this.roomId });

    // When viewer joins, create offer
    this.socket.on('viewer-joined', async ({ viewerId }) => {
      const pc = this._createPeer(viewerId);
      this.localStream.getTracks().forEach(t => pc.addTrack(t, this.localStream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.socket.emit('offer', { roomId: this.roomId, offer, targetId: viewerId });
    });

    this._setupSignaling();
    return this.localStream;
  }

  async startViewer(videoEl) {
    this.viewerVideo = videoEl;
    this.socket.emit('join-room', { roomId: this.roomId });
    this._setupSignaling();
  }

  _createPeer(peerId) {
    const pc = new RTCPeerConnection(this.iceConfig);
    this.peerConnections.set(peerId, pc);

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) {
        this.socket.emit('ice-candidate', {
          candidate, targetId: peerId, roomId: this.roomId
        });
      }
    };

    pc.ontrack = ({ streams }) => {
      if (this.viewerVideo) this.viewerVideo.srcObject = streams[0];
    };

    return pc;
  }

  _setupSignaling() {
    this.socket.on('offer', async ({ offer, from }) => {
      const pc = this._createPeer(from);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.socket.emit('answer', { answer, targetId: from });
    });

    this.socket.on('answer', async ({ answer, from }) => {
      const pc = this.peerConnections.get(from);
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(answer));
    });

    this.socket.on('ice-candidate', async ({ candidate, from }) => {
      const pc = this.peerConnections.get(from);
      if (pc && candidate) await pc.addIceCandidate(new RTCIceCandidate(candidate));
    });
  }

  stop() {
    this.localStream?.getTracks().forEach(t => t.stop());
    this.peerConnections.forEach(pc => pc.close());
  }
}