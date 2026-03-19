const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const { promisify } = require("util");

const execAsync = promisify(exec);
const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());
app.use("/downloads", express.static(path.join(__dirname, "downloads")));

const downloadsDir = path.join(__dirname, "downloads");
if (!fs.existsSync(downloadsDir)) {
  fs.mkdirSync(downloadsDir);
}

async function checkYtDlp() {
  try {
    const { stdout } = await execAsync("python -m yt_dlp --version");
    console.log("✅ yt-dlp version:", stdout.trim());
    return true;
  } catch (error) {
    try {
      const { stdout } = await execAsync("yt-dlp --version");
      console.log("✅ yt-dlp version:", stdout.trim());
      return true;
    } catch (error2) {
      console.log("❌ yt-dlp not found");
      return false;
    }
  }
}

function extractVideoId(url) {
  const regExp =
    /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[7].length === 11 ? match[7] : null;
}

app.post("/api/video-info", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });

    const videoId = extractVideoId(url);
    if (!videoId) return res.status(400).json({ error: "Invalid YouTube URL" });

    const hasYtDlp = await checkYtDlp();

    if (hasYtDlp) {
      const command = `python -m yt_dlp --dump-json --no-download "${url}"`;
      const { stdout } = await execAsync(command);
      const info = JSON.parse(stdout);
      res.json({
        success: true,
        title: info.title,
        author: info.uploader,
        duration: info.duration,
        thumbnail: info.thumbnail,
        videoId: info.id,
      });
    } else {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
      const response = await fetch(oembedUrl);
      const data = await response.json();
      res.json({
        success: true,
        title: data.title,
        author: data.author_name,
        thumbnail: data.thumbnail_url,
        videoId: videoId,
      });
    }
  } catch (error) {
    console.error("Error getting video info:", error);
    res.status(500).json({
      error: "Failed to get video information",
      details: error.message,
    });
  }
});

app.post("/api/download-audio", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });

    const videoId = extractVideoId(url);
    if (!videoId) return res.status(400).json({ error: "Invalid YouTube URL" });

    const hasYtDlp = await checkYtDlp();

    if (!hasYtDlp) {
      return res.status(501).json({
        error: "Direct download not available",
        message: "yt-dlp is not installed. Please use external tools.",
        suggestions: [
          "Install yt-dlp: pip install yt-dlp",
          "Use y2mate.com",
          "Use ytmp3.cc",
          "Upload local file",
        ],
        videoId: videoId,
        title: "YouTube Video",
      });
    }

    const infoCommand = `python -m yt_dlp --dump-json --no-download "${url}"`;
    const { stdout: infoOutput } = await execAsync(infoCommand);
    const videoInfo = JSON.parse(infoOutput);

    // Giữ tiếng Việt và Unicode, chỉ xóa ký tự không an toàn cho filename
    const safeTitle = videoInfo.title
      .replace(/[<>:"/\\|?*\x00-\x1F]/g, "") // Xóa ký tự không hợp lệ
      .replace(/\s+/g, " ") // Giữ space, không đổi thành dash
      .trim()
      .substring(0, 100);
    const filename = `${safeTitle}-${videoInfo.id}.webm`;
    const filepath = path.join(downloadsDir, filename);

    if (fs.existsSync(filepath)) {
      console.log("📁 Serving from cache:", filename);
      return res.json({
        success: true,
        title: videoInfo.title,
        audioUrl: `/downloads/${filename}`,
        cached: true,
      });
    }

    console.log("⬇️ Downloading:", videoInfo.title);
    const downloadCommand = `python -m yt_dlp -f bestaudio -o "${filepath}" "${url}"`;
    await execAsync(downloadCommand, { timeout: 120000 });

    if (!fs.existsSync(filepath))
      throw new Error("Download completed but file not found");

    console.log("✅ Downloaded:", filename);
    res.json({
      success: true,
      title: videoInfo.title,
      audioUrl: `/downloads/${filename}`,
      cached: false,
    });
  } catch (error) {
    console.error("Error downloading audio:", error);
    const videoId = extractVideoId(req.body.url);
    if (videoId) {
      const files = fs
        .readdirSync(downloadsDir)
        .filter((f) => f.includes(videoId));
      files.forEach((f) => {
        try {
          fs.unlinkSync(path.join(downloadsDir, f));
        } catch (e) {}
      });
    }
    res
      .status(500)
      .json({ error: "Failed to download audio", details: error.message });
  }
});

app.delete("/api/cleanup/:filename", (req, res) => {
  try {
    const filepath = path.join(downloadsDir, req.params.filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
      res.json({ success: true, message: "File deleted" });
    } else {
      res.status(404).json({ error: "File not found" });
    }
  } catch (error) {
    res
      .status(500)
      .json({ error: "Failed to delete file", details: error.message });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

// API để lấy danh sách file đã tải
app.get("/api/playlist", (req, res) => {
  try {
    const files = fs.readdirSync(downloadsDir);
    const playlist = files
      .filter(
        (file) =>
          file.endsWith(".webm") ||
          file.endsWith(".mp3") ||
          file.endsWith(".mp4"),
      )
      .map((file) => {
        const filepath = path.join(downloadsDir, file);
        const stats = fs.statSync(filepath);

        // Parse tên file để lấy title và videoId
        const match = file.match(/^(.+)-([a-zA-Z0-9_-]{11})\.(webm|mp3|mp4)$/);
        const title = match ? match[1] : file.replace(/\.(webm|mp3|mp4)$/, "");
        const videoId = match ? match[2] : null;

        return {
          filename: file,
          title: title,
          videoId: videoId,
          url: `/downloads/${file}`,
          size: stats.size,
          addedAt: stats.mtime,
        };
      })
      .sort((a, b) => b.addedAt - a.addedAt);

    res.json({ success: true, playlist: playlist, count: playlist.length });
  } catch (error) {
    console.error("Error getting playlist:", error);
    res
      .status(500)
      .json({ error: "Failed to get playlist", details: error.message });
  }
});

setInterval(
  () => {
    try {
      const files = fs.readdirSync(downloadsDir);
      const now = Date.now();
      const maxAge = 60 * 60 * 1000;
      files.forEach((file) => {
        const filepath = path.join(downloadsDir, file);
        const stats = fs.statSync(filepath);
        if (now - stats.mtime.getTime() > maxAge) {
          fs.unlinkSync(filepath);
          console.log(`🗑️ Cleaned up old file: ${file}`);
        }
      });
    } catch (error) {
      console.error("Cleanup error:", error);
    }
  },
  60 * 60 * 1000,
);

app.listen(PORT, async () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📁 Downloads folder: ${downloadsDir}`);
  const hasYtDlp = await checkYtDlp();
  if (hasYtDlp) {
    console.log(`✅ yt-dlp is available - Direct YouTube download enabled!`);
  } else {
    console.log(`⚠️  yt-dlp not found - Using fallback methods`);
    console.log(`   Install with: pip install yt-dlp`);
  }
});
