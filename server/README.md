# Music 8D Backend API

Backend server để tải nhạc từ YouTube cho Music 8D Web App.

## ⚠️ Lưu ý quan trọng

Do các hạn chế của YouTube API và chính sách bảo mật, việc tải trực tiếp từ YouTube có thể không hoạt động. Server cung cấp các giải pháp thay thế.

## Cài đặt

```bash
cd server
npm install
```

## Chạy server

```bash
# Development mode
npm run dev

# Production mode
npm start
```

Server sẽ chạy trên `http://localhost:3002`

## Tính năng

- ✅ Lấy thông tin video YouTube
- ✅ Thử tải audio (có thể bị giới hạn)
- ✅ Cache file đã tải
- ✅ Hướng dẫn sử dụng tools thay thế
- ✅ CORS enabled cho frontend
- ✅ Error handling tốt

## API Endpoints

### 1. Lấy thông tin video

```
POST /api/video-info
Content-Type: application/json

{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

### 2. Tải audio (có thể bị giới hạn)

```
POST /api/download-audio
Content-Type: application/json

{
  "url": "https://www.youtube.com/watch?v=VIDEO_ID"
}
```

### 3. Health check

```
GET /api/health
```

## Giải pháp thay thế

Nếu không thể tải trực tiếp từ YouTube:

### 1. Sử dụng tools online:

- y2mate.com
- ytmp3.cc
- savefrom.net

### 2. Cài đặt yt-dlp (khuyến nghị):

```bash
# Cài Python từ python.org
# Sau đó chạy:
pip install yt-dlp

# Server sẽ tự động sử dụng yt-dlp nếu có
```

### 3. Upload file local:

- Tải MP3 về máy
- Sử dụng drag & drop trong web app

## Lưu ý

- File audio được lưu trong thư mục `downloads/`
- File tự động xóa sau 1 giờ
- Server hoạt động tốt nhất với yt-dlp được cài đặt
- Luôn tuân thủ bản quyền khi sử dụng
