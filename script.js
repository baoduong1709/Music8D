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
const youtubeUrl = document.getElementById("youtubeUrl");
const downloadBtn = document.getElementById("downloadBtn");

// Debug: Kiểm tra elements
console.log("Script loaded. Elements check:", {
  downloadBtn: downloadBtn ? "OK" : "MISSING",
  youtubeUrl: youtubeUrl ? "OK" : "MISSING",
});

// Biến global cho playlist
let currentPlaylist = [];
let currentTrackIndex = -1;

// Khởi tạo Audio Context khi user tương tác
function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
}

// Xử lý tải nhạc từ YouTube
downloadBtn.addEventListener("click", async () => {
  console.log("Download button clicked!");

  const url = youtubeUrl.value.trim();
  console.log("YouTube URL:", url);

  if (!url) {
    alert("Vui lòng nhập link YouTube!");
    return;
  }

  // Kiểm tra link YouTube hợp lệ
  const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/;
  if (!youtubeRegex.test(url)) {
    alert("Link YouTube không hợp lệ!");
    return;
  }

  try {
    downloadBtn.classList.add("loading");
    downloadBtn.textContent = "Đang tải";
    downloadBtn.disabled = true;
    currentSong.textContent = "Đang tải nhạc từ YouTube...";

    console.log("Fetching from API...");

    // Gọi API backend để tải nhạc
    const response = await fetch("http://localhost:3002/api/download-audio", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ url }),
    });

    console.log("API response status:", response.status);

    const data = await response.json();
    console.log("API response data:", data);

    // Kiểm tra status 501 - không thể tải trực tiếp
    if (response.status === 501) {
      showNotification("⚠️ Không thể tải trực tiếp từ YouTube", "info");
      showAlternativeDownloadOptions(url);
      currentSong.textContent = "Vui lòng sử dụng phương pháp thay thế";
      return;
    }

    if (data.success) {
      currentSong.textContent = `${data.cached ? "📁" : "⬇️"} ${data.title}`;

      // Load audio từ server
      const audioUrl = `http://localhost:3002${data.audioUrl}`;
      await loadAudioFromUrl(audioUrl);

      playBtn.disabled = false;
      youtubeUrl.value = "";

      // Hiển thị thông báo thành công
      showNotification(
        data.cached ? "✅ Đã load từ cache!" : "✅ Tải thành công!",
        "success",
      );

      // Reload playlist
      loadPlaylist();
    } else {
      throw new Error(data.error || "Không thể tải nhạc");
    }
  } catch (error) {
    console.error("Lỗi tải YouTube:", error);

    if (error.message.includes("fetch")) {
      showNotification(
        "❌ Không thể kết nối server. Hãy chạy backend trước!",
        "error",
      );
      showBackendInstructions();
    } else {
      showNotification(`❌ ${error.message}`, "error");
    }

    currentSong.textContent = "Lỗi tải nhạc";
  } finally {
    downloadBtn.classList.remove("loading");
    downloadBtn.textContent = "📥 Tải về";
    downloadBtn.disabled = false;
  }
});

// Hiển thị thông báo
function showNotification(message, type = "info") {
  // Tạo notification element nếu chưa có
  let notification = document.getElementById("notification");
  if (!notification) {
    notification = document.createElement("div");
    notification.id = "notification";
    notification.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 15px 20px;
      border-radius: 8px;
      color: white;
      font-weight: bold;
      z-index: 1000;
      max-width: 300px;
      opacity: 0;
      transform: translateX(100%);
      transition: all 0.3s ease;
    `;
    document.body.appendChild(notification);
  }

  // Set style theo type
  const colors = {
    success: "#4CAF50",
    error: "#f44336",
    info: "#2196F3",
  };

  notification.style.backgroundColor = colors[type] || colors.info;
  notification.textContent = message;

  // Show animation
  notification.style.opacity = "1";
  notification.style.transform = "translateX(0)";

  // Auto hide after 4 seconds
  setTimeout(() => {
    notification.style.opacity = "0";
    notification.style.transform = "translateX(100%)";
  }, 4000);
}

// Hiển thị các tùy chọn tải thay thế
function showAlternativeDownloadOptions(url) {
  const videoId = extractYouTubeVideoId(url);

  const instructions = `🎵 Tải nhạc từ YouTube:

Do hạn chế API, vui lòng sử dụng:

1. 🌐 Tools online:
   • y2mate.com
   • ytmp3.cc
   • savefrom.net

2. 🔧 Cài đặt yt-dlp:
   • Cài Python: python.org
   • Chạy: pip install yt-dlp
   • Restart server

3. 📁 Upload file local:
   • Tải MP3 về máy
   • Drag & drop vào app

Video ID: ${videoId}`;

  alert(instructions);

  // Mở tool tải nhạc
  const toolUrl = `https://y2mate.com/youtube/${videoId}`;
  window.open(toolUrl, "_blank");
}
function showBackendInstructions() {
  const instructions = `🔧 Để sử dụng tính năng tải YouTube:

1. Mở terminal/command prompt
2. Chạy lệnh:
   cd server
   npm install
   npm run dev

3. Server sẽ chạy trên http://localhost:3002
4. Quay lại web app và thử lại

📝 Xem file server/README.md để biết thêm chi tiết.`;

  alert(instructions);
}

// Load audio từ URL (cập nhật để hoạt động với backend)
async function loadAudioFromUrl(audioUrl) {
  try {
    initAudioContext();

    // Fetch audio data với proper headers
    const response = await fetch(audioUrl, {
      mode: "cors",
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();

    // Decode audio data
    audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

    console.log("Đã load audio từ URL:", audioBuffer);
  } catch (error) {
    console.error("Lỗi load audio từ URL:", error);
    throw error;
  }
}
// Xử lý khi chọn file nhạc
function extractYouTubeVideoId(url) {
  const regExp =
    /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[7].length === 11 ? match[7] : null;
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

// Thêm drag & drop support cho file audio
function setupDragAndDrop() {
  const dropZone = document.querySelector(".file-input");

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.style.backgroundColor = "#e8f4fd";
    dropZone.style.borderColor = "#667eea";
  });

  dropZone.addEventListener("dragleave", (e) => {
    e.preventDefault();
    dropZone.style.backgroundColor = "#f9f9f9";
    dropZone.style.borderColor = "#764ba2";
  });

  dropZone.addEventListener("drop", async (e) => {
    e.preventDefault();
    dropZone.style.backgroundColor = "#f9f9f9";
    dropZone.style.borderColor = "#764ba2";

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type.startsWith("audio/")) {
        currentSong.textContent = `Đang chọn: ${file.name}`;
        await loadAudioFile(file);
        playBtn.disabled = false;
      } else {
        alert("Vui lòng chọn file audio!");
      }
    }
  });
}

// Khởi tạo drag & drop khi trang load
document.addEventListener("DOMContentLoaded", () => {
  setupDragAndDrop();
});

// Load playlist từ server
async function loadPlaylist() {
  try {
    const response = await fetch("http://localhost:3002/api/playlist");
    const data = await response.json();

    if (data.success) {
      currentPlaylist = data.playlist;
      renderPlaylist();
    }
  } catch (error) {
    console.error("Error loading playlist:", error);
  }
}

// Render playlist UI
function renderPlaylist() {
  const playlistEl = document.getElementById("playlist");

  if (currentPlaylist.length === 0) {
    playlistEl.innerHTML = `
      <div class="playlist-empty">
        <div class="playlist-empty-icon">🎵</div>
        <p>Chưa có bài hát nào</p>
        <p style="font-size: 12px;">Tải nhạc từ YouTube để thêm vào playlist</p>
      </div>
    `;
    return;
  }

  playlistEl.innerHTML = currentPlaylist
    .map(
      (track, index) => `
    <div class="playlist-item ${index === currentTrackIndex ? "active" : ""}" 
         data-index="${index}"
         onclick="playTrack(${index})">
      <div class="playlist-item-icon">${index === currentTrackIndex && isPlaying ? "🔊" : "🎵"}</div>
      <div class="playlist-item-info">
        <div class="playlist-item-title">${track.title}</div>
        <div class="playlist-item-meta">
          ${formatFileSize(track.size)} • ${formatDate(track.addedAt)}
        </div>
      </div>
    </div>
  `,
    )
    .join("");
}

// Play track từ playlist
async function playTrack(index) {
  try {
    const track = currentPlaylist[index];
    currentTrackIndex = index;

    // Stop bài hiện tại nếu đang phát
    if (sourceNode) {
      sourceNode.stop();
      sourceNode.disconnect();
    }

    // Load audio từ server
    const audioUrl = `http://localhost:3002${track.url}`;
    currentSong.textContent = `🎵 ${track.title}`;

    await loadAudioFromUrl(audioUrl);

    // Auto play
    initAudioContext();
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    sourceNode = audioContext.createBufferSource();
    sourceNode.buffer = audioBuffer;

    create8DEffect();

    if (effectToggle.checked) {
      sourceNode.connect(pannerNode);
      pannerNode.connect(gainNode);
      gainNode.connect(audioContext.destination);
    } else {
      sourceNode.connect(audioContext.destination);
    }

    sourceNode.start(0);
    isPlaying = true;

    if (effectToggle.checked) {
      startRotationLoop();
    }

    playBtn.disabled = true;
    pauseBtn.disabled = false;
    stopBtn.disabled = false;

    // Update UI
    renderPlaylist();

    // Auto play next khi kết thúc
    sourceNode.onended = () => {
      if (currentTrackIndex < currentPlaylist.length - 1) {
        playTrack(currentTrackIndex + 1);
      } else {
        isPlaying = false;
        playBtn.disabled = false;
        pauseBtn.disabled = true;
        currentTrackIndex = -1;
        renderPlaylist();
      }
    };
  } catch (error) {
    console.error("Error playing track:", error);
    showNotification(`❌ Lỗi phát nhạc: ${error.message}`, "error");
  }
}

// Format file size
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

// Format date
function formatDate(date) {
  const d = new Date(date);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return "Vừa xong";
  if (diff < 3600000) return Math.floor(diff / 60000) + " phút trước";
  if (diff < 86400000) return Math.floor(diff / 3600000) + " giờ trước";

  return d.toLocaleDateString("vi-VN");
}

// Load playlist khi trang load
document.addEventListener("DOMContentLoaded", () => {
  loadPlaylist();
  setupDragAndDrop();

  // Reload playlist mỗi 30 giây
  setInterval(loadPlaylist, 30000);
});
