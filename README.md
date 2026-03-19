# 🎧 Music 8D Web App

Ứng dụng web chuyển đổi nhạc thường thành nhạc 8D với khả năng tải trực tiếp từ YouTube.

## ✨ Tính năng

- 🎵 Chuyển đổi nhạc thành hiệu ứng 8D
- 📥 Tải nhạc trực tiếp từ YouTube
- 🎛️ Điều chỉnh tốc độ xoay âm thanh
- 📁 Drag & drop file audio
- 🎨 Visualizer hiệu ứng 8D
- 💾 Cache nhạc đã tải

## 🚀 Cài đặt và chạy

### 1. Clone project

```bash
git clone <repository-url>
cd music-8d-app
```

### 2. Cài đặt backend

```bash
cd server
npm install
```

### 3. Chạy backend server

```bash
npm run dev
```

Server sẽ chạy trên `http://localhost:3001`

### 4. Chạy frontend

Mở file `index.html` trong trình duyệt hoặc sử dụng live server.

## 📁 Cấu trúc project

```
music-8d-app/
├── index.html          # Frontend HTML
├── script.js           # Frontend JavaScript
├── style.css           # Frontend CSS
├── server/             # Backend API
│   ├── server.js       # Express server
│   ├── package.json    # Dependencies
│   ├── downloads/      # Cached audio files
│   └── README.md       # Backend docs
└── README.md           # Project docs
```

## 🎯 Cách sử dụng

### Tải từ YouTube:

1. Paste link YouTube vào ô input
2. Click "📥 Tải về"
3. Đợi tải xong và click "▶ Play"

### Upload file local:

1. Click "📁 Chọn file nhạc" hoặc drag & drop
2. Chọn file audio (.mp3, .wav, etc.)
3. Click "▶ Play"

### Điều chỉnh hiệu ứng:

- Bật/tắt hiệu ứng 8D bằng toggle switch
- Điều chỉnh tốc độ xoay bằng slider

## 🔧 API Endpoints

### Backend API (`http://localhost:3001`)

- `POST /api/video-info` - Lấy thông tin video YouTube
- `POST /api/download-audio` - Tải audio từ YouTube
- `GET /api/health` - Health check
- `DELETE /api/cleanup/:filename` - Xóa file cache

## 📋 Requirements

- Node.js 16+
- NPM hoặc Yarn
- Trình duyệt hỗ trợ Web Audio API
- Internet connection (để tải từ YouTube)

## ⚠️ Lưu ý

- Backend server phải chạy trước khi sử dụng tính năng YouTube
- File audio tự động xóa sau 1 giờ để tiết kiệm dung lượng
- Chỉ hỗ trợ tải audio (không có video)
- Tuân thủ bản quyền khi sử dụng

## 🐛 Troubleshooting

### Lỗi "Cannot connect to server"

- Kiểm tra backend server đã chạy chưa
- Chạy `npm run dev` trong thư mục `server/`

### Lỗi "Invalid YouTube URL"

- Kiểm tra link YouTube có đúng format không
- Thử với link khác

### Hiệu ứng 8D không hoạt động

- Kiểm tra toggle switch đã bật chưa
- Thử refresh trang và chọn lại file

## 📄 License

MIT License - Xem file LICENSE để biết thêm chi tiết.
