# **Blurb – AI-Powered Video Captioning Platform**

## **Full-Stack Project Proposal**

---

## **1\. Project Title**

**Blurb** – An AI-Powered Video Captioning Platform

---

## **2\. Problem Statement**

Content creators, businesses, and educators often struggle with making videos accessible to diverse audiences. Creating manual captions is time-consuming and expensive, while many existing captioning tools lack flexibility in language support or styling options. Blurb aims to solve this by providing an automated, user-friendly platform that generates accurate captions in multiple languages with customizable styles, making video content more accessible and globally reach-able without requiring technical expertise or significant investment.

---

## **3\. System Architecture**

### **Architecture Details**

* **Frontend → Backend**: RESTful API with tRPC for type-safe communication  
* **Backend → AI Processing**: Local Whisper AI integration for speech-to-text  
* **Backend → Storage**: PostgreSQL for database hosted on Neon and Prisma for ORM.  
* **Video Processing**: FFmpeg for caption overlay and video output generation

---

## **4\. Key Features**

| Category | Features |
| ----- | ----- |
| **Authentication & Authorization** | User registration, email verification, login, logout, password reset, role-based access (user/admin) |
| **Video Upload & Management** | Drag-and-drop video upload, video preview, video history, delete videos, storage usage tracking |
| **Speech-to-Text Processing** | Automatic transcription using Whisper AI, multi-language support (99 languages), accuracy adjustment |
| **Caption Generation & Customization** | Auto-generate captions with timestamps, edit captions manually, adjust timing, delete/add captions |
| **Caption Styling** | Customize font, size, color, background, position, opacity, animation effects (fade in/out, pop-in, etc.) |
| **Multi-Language Support** | Generate captions in 99 languages, translate captions using LibreTranslate, switch languages dynamically |
| **Video Preview & Export** | Real-time preview with captions, download captioned video (MP4/WebM), share video link, embed code |
| **Dashboard & Analytics** | Upload history, processing status, export history, storage usage, processing time tracking |
| **CRUD Operations** | Create/read/update/delete captions, projects, user settings |
| **Hosting & Deployment** | Frontend deployed on Vercel, backend on Render/Railway, database on managed PostgreSQL (Neon) |

---

## **5\. Tech Stack**

| Layer | Technologies |
| ----- | ----- |
| **Frontend** | Next.js 15, JavaScript, Tailwind CSS, shadcn/ui, React Player |
| **Backend** | Node.js, Express.js, JavaScript |
| **AI/ML** | Whisper AI (local speech-to-text), LibreTranslate (open-source translation) |
| **Video Processing** | FFmpeg (open-source), fluent-ffmpeg (Node.js wrapper) |
| **Database** | PostgreSQL (relational) |
| **Authentication** | JWT (JSON Web Tokens), bcrypt for password hashing |
| **Storage** | Local Storage |
| **Hosting** | Vercel (frontend), Render/Railway (backend), Neon |

---

## **6\. API Overview**

| Endpoint | Method | Description | Access |
| ----- | ----- | ----- | ----- |
| `/api/auth/signup` | POST | Register new user with email and password | Public |
| `/api/auth/login` | POST | Authenticate user and return JWT token | Public |
| `/api/auth/logout` | POST | Invalidate user session | Authenticated |
| `/api/auth/verify-email` | POST | Verify email address | Public |
| `/api/videos` | GET | Retrieve all uploaded videos for the user | Authenticated |
| `/api/videos` | POST | Upload and create a new video project | Authenticated |
| `/api/videos/:id` | GET | Retrieve specific video details and metadata | Authenticated |
| `/api/videos/:id` | DELETE | Delete a video and its associated data | Authenticated |
| `/api/videos/:id/transcribe` | POST | Start transcription process using Whisper AI | Authenticated |
| `/api/videos/:id/captions` | GET | Get all captions for a specific video | Authenticated |
| `/api/videos/:id/captions` | POST | Create new caption entry | Authenticated |
| `/api/captions/:captionId` | PUT | Update caption text, timing, or metadata | Authenticated |
| `/api/captions/:captionId` | DELETE | Delete a specific caption | Authenticated |
| `/api/videos/:id/styles` | POST | Apply caption styling (font, color, position, etc.) | Authenticated |
| `/api/videos/:id/export` | POST | Generate and export final video with captions | Authenticated |
| `/api/videos/:id/preview` | GET | Get preview URL with captions applied | Authenticated |
| `/api/user/profile` | GET | Get current user profile information | Authenticated |
| `/api/user/profile` | PUT | Update user profile (name, email, preferences) | Authenticated |

