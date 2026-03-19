// Khởi tạo các biến global
let audioContext;
let audioBuffer;
let sourceNode;
let pannerNode;
let gainNode;
let isPlaying = false;
let animationFrame;

// DOM elements
const audioFile = document.getElementById("audioFile");
const playBtn = document.getElementById("playBtn");
const pauseBtn = document.getElementById("pauseBtn");
const stopBtn = document.getElementById("stopBtn");
const effectToggle = document.getElementById("effectToggle");
const rotationSpeed = document.getElementById("rotationSpeed");
const speedValue = document.getElementById("speedValue");
const canvas = document.getElementById("visualizer");
const ctx = canvas.getContext("2d");
const currentSong = document.getElementById("currentSong");

// Khởi tạo Audio Context khi user tương tác
function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// Xử lý khi chọn file nhạc
audioFile.addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (file) {
    currentSong.textContent = `Đang chọn: ${file.name}`;
    await loadAudioFile(file);
    playBtn.disabled = false;
  }
});

// Load file audio
async function loadAudioFile(file) {
  try {
    initAudioContext();

    // Đọc file thành ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();

    // Giải mã audio data
    audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    console.log("Đã load file:", audioBuffer);
  } catch (error) {
    console.error("Lỗi load file:", error);
    alert("Không thể đọc file audio. Vui lòng thử file khác.");
  }
}

// Tạo hiệu ứng 8D
function create8DEffect() {
  // Tạo panner node để xoay âm thanh
  pannerNode = audioContext.createPanner();
  pannerNode.panningModel = "HRTF"; // Sử dụng mô hình âm thanh 3D
  pannerNode.distanceModel = "linear"; // Thay đổi thành linear để mượt hơn
  pannerNode.refDistance = 1;
  pannerNode.maxDistance = 10;
  pannerNode.rolloffFactor = 0.5; // Giảm rolloff để âm thanh không bị méo
  pannerNode.coneInnerAngle = 360;
  pannerNode.coneOuterAngle = 360;
  pannerNode.coneOuterGain = 1;

  // Đặt vị trí listener ở giữa
  if (audioContext.listener.setPosition) {
    audioContext.listener.setPosition(0, 0, 0);
  }
  if (audioContext.listener.setOrientation) {
    audioContext.listener.setOrientation(0, 0, -1, 0, 1, 0);
  }

  // Tạo gain node để điều chỉnh âm lượng
  gainNode = audioContext.createGain();
  gainNode.gain.value = 0.8; // Giảm âm lượng một chút để tránh méo
}

// Cập nhật vị trí xoay
function updateRotation() {
  if (!isPlaying || !effectToggle.checked) return;

  const time = audioContext.currentTime;
  const speed = parseFloat(rotationSpeed.value);

  // Tạo chuyển động xoay tròn
  const x = Math.sin(time * speed * 2) * 2; // Xoay trái phải
  const y = Math.sin(time * speed) * 1; // Lên xuống nhẹ
  const z = Math.cos(time * speed) * 1; // Trước sau

  pannerNode.setPosition(x, y, z);

  // Vẽ visualizer
  drawVisualizer();

  // Tiếp tục vòng lặp
  animationFrame = requestAnimationFrame(updateRotation);
}

// Vẽ visualizer
function drawVisualizer() {
  if (!audioContext || !sourceNode) return;

  const width = canvas.width;
  const height = canvas.height;

  ctx.clearRect(0, 0, width, height);

  // Vẽ background
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, width, height);

  if (effectToggle.checked) {
    // Vẽ đường tròn thể hiện chuyển động 8D
    const time = audioContext.currentTime;
    const speed = parseFloat(rotationSpeed.value);

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.3;

    // Vẽ đường tròn quỹ đạo
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#764ba2";
    ctx.setLineDash([5, 5]);
    ctx.stroke();

    // Vẽ vị trí hiện tại - cập nhật để khớp với logic âm thanh mới
    const angle = time * speed;
    const dotX = centerX + Math.sin(angle) * radius;
    const dotY = centerY + Math.cos(angle * 0.7) * radius * 0.3;

    ctx.beginPath();
    ctx.arc(dotX, dotY, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#667eea";
    ctx.shadowBlur = 10;
    ctx.shadowColor = "#667eea";
    ctx.fill();

    // Reset shadow
    ctx.shadowBlur = 0;

    // Vẽ text
    ctx.fillStyle = "white";
    ctx.font = "12px Arial";
    ctx.fillText("Âm thanh đang xoay 8D", 10, 20);
  } else {
    // Vẽ mode stereo thường
    ctx.fillStyle = "#667eea";
    ctx.fillRect(width / 2 - 50, height / 2 - 10, 100, 20);
    ctx.fillStyle = "white";
    ctx.font = "12px Arial";
    ctx.fillText("Stereo thường", 10, 20);
  }
}

// Play nhạc
playBtn.addEventListener("click", async () => {
  if (!audioBuffer) {
    alert("Vui lòng chọn file nhạc trước!");
    return;
  }

  try {
    initAudioContext();

    // Resume AudioContext nếu đang suspended
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    // Tạo source node mới
    sourceNode = audioContext.createBufferSource();
    sourceNode.buffer = audioBuffer;

    // Tạo hiệu ứng 8D
    create8DEffect();

    // Kết nối các node
    if (effectToggle.checked) {
      sourceNode.connect(pannerNode);
      pannerNode.connect(gainNode);
      gainNode.connect(audioContext.destination);
    } else {
      sourceNode.connect(audioContext.destination);
    }

    // Bắt đầu phát
    sourceNode.start(0);
    isPlaying = true;

    // Bắt đầu hiệu ứng xoay
    if (effectToggle.checked) {
      startRotationLoop();
    }

    // Cập nhật UI
    playBtn.disabled = true;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;
  } catch (error) {
    console.error("Lỗi phát nhạc:", error);
  }
});

// Pause nhạc
pauseBtn.addEventListener("click", async () => {
  if (audioContext && isPlaying) {
    await audioContext.suspend();
    isPlaying = false;
    playBtn.disabled = false;
    pauseBtn.disabled = true;
    cancelAnimationFrame(animationFrame);
    if (rotationInterval) {
      clearInterval(rotationInterval);
    }
  }
});

// Stop nhạc
stopBtn.addEventListener("click", async () => {
  if (sourceNode) {
    sourceNode.stop();
    sourceNode.disconnect();
    await audioContext.close();
    audioContext = null;
    isPlaying = false;
    cancelAnimationFrame(animationFrame);
    if (rotationInterval) {
      clearInterval(rotationInterval);
    }

    // Cập nhật UI
    playBtn.disabled = false;
    pauseBtn.disabled = true;
    stopBtn.disabled = true;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
});

// Toggle hiệu ứng 8D
effectToggle.addEventListener("change", () => {
  speedValue.textContent = rotationSpeed.value + "x";
});

// Cập nhật tốc độ xoay
rotationSpeed.addEventListener("input", (e) => {
  speedValue.textContent = e.target.value + "x";
});

// Xử lý khi chuyển tab để duy trì hiệu ứng 8D
let rotationInterval;

// Sử dụng setInterval thay vì requestAnimationFrame để duy trì hiệu ứng khi chuyển tab
function startRotationLoop() {
  if (rotationInterval) {
    clearInterval(rotationInterval);
  }

  rotationInterval = setInterval(() => {
    if (isPlaying && effectToggle.checked && pannerNode) {
      const time = audioContext.currentTime;
      const speed = parseFloat(rotationSpeed.value);

      // Tạo chuyển động xoay tròn mượt mà hơn
      const radius = 3; // Giảm bán kính để âm thanh không quá xa
      const x = Math.sin(time * speed) * radius;
      const y = Math.cos(time * speed * 0.7) * (radius * 0.3); // Chuyển động dọc nhẹ hơn
      const z = Math.cos(time * speed) * (radius * 0.5); // Chuyển động trước sau nhẹ hơn

      // Sử dụng rampToValueAtTime để làm mượt chuyển động
      const currentTime = audioContext.currentTime;
      const rampTime = 0.05; // 50ms để làm mượt

      pannerNode.positionX.setValueAtTime(
        pannerNode.positionX.value,
        currentTime,
      );
      pannerNode.positionY.setValueAtTime(
        pannerNode.positionY.value,
        currentTime,
      );
      pannerNode.positionZ.setValueAtTime(
        pannerNode.positionZ.value,
        currentTime,
      );

      pannerNode.positionX.linearRampToValueAtTime(x, currentTime + rampTime);
      pannerNode.positionY.linearRampToValueAtTime(y, currentTime + rampTime);
      pannerNode.positionZ.linearRampToValueAtTime(z, currentTime + rampTime);
    }
  }, 50); // Giảm tần số xuống 20fps để mượt hơn

  // Vẫn dùng requestAnimationFrame cho visualizer khi tab đang active
  updateVisualizerLoop();
}

function updateVisualizerLoop() {
  if (!isPlaying || !effectToggle.checked) return;

  drawVisualizer();
  animationFrame = requestAnimationFrame(updateVisualizerLoop);
}

// Xử lý khi tab được ẩn/hiện
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    // Tab bị ẩn - dừng visualizer nhưng giữ hiệu ứng âm thanh
    if (animationFrame) {
      cancelAnimationFrame(animationFrame);
    }
  } else {
    // Tab được hiện lại - khởi động lại visualizer
    if (isPlaying && effectToggle.checked) {
      updateVisualizerLoop();
    }
  }
});

// Cleanup khi tắt trang
window.addEventListener("beforeunload", () => {
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
  }
  if (rotationInterval) {
    clearInterval(rotationInterval);
  }
  if (audioContext) {
    audioContext.close();
  }
});
