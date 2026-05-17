# SecureVision Cloud – AI-Powered CCTV Monitoring System

A full-stack Django + React application with YOLOv8-based anomaly detection, JWT authentication, role-based access control, and cloud-ready architecture.

---

## Project Structure

```
securevision/
├── backend/                  # Django REST API
│   ├── api/
│   │   ├── models.py         # User, Camera, VideoUpload, Alert, DetectionResult, AuditLog
│   │   ├── serializers.py    # DRF serializers
│   │   ├── views.py          # All API views
│   │   ├── urls.py           # API routes
│   │   ├── permissions.py    # Role-based permissions
│   │   ├── yolo_detector.py  # YOLOv8 analysis engine
│   │   └── admin.py          # Django admin config
│   ├── securevision/
│   │   ├── settings.py       # Django settings
│   │   └── urls.py           # Root URL config
│   ├── manage.py
│   └── requirements.txt
│
└── frontend/                 # React app
    └── src/
        ├── pages/
        │   ├── LoginPage.js
        │   ├── RegisterPage.js
        │   ├── ForgotPasswordPage.js
        │   ├── DashboardPage.js
        │   ├── VideosPage.js
        │   ├── VideoDetailPage.js
        │   ├── AlertsPage.js
        │   ├── CamerasPage.js
        │   ├── ProfilePage.js
        │   ├── UsersPage.js        (admin only)
        │   └── AuditLogPage.js     (admin only)
        ├── components/
        │   └── Layout.js
        ├── context/
        │   └── AuthContext.js
        ├── utils/
        │   └── api.js
        └── index.css
```

---

## Quick Start

### 1. Backend Setup

```bash
cd securevision/backend

# Create virtual environment (recommended)
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run migrations
python manage.py makemigrations api
python manage.py migrate

# Create admin superuser
python manage.py createsuperuser

# Start server
python manage.py runserver
# API available at http://localhost:8000
```

### 2. Frontend Setup

```bash
cd securevision/frontend

npm install
npm start
# App available at http://localhost:3000
```

---

## User Roles

| Role             | Permissions                                        |
|------------------|----------------------------------------------------|
| Admin            | Full access – users, cameras, all videos, audit logs |
| Security Officer | View all videos/alerts, manage cameras             |
| Viewer           | View only their own uploaded videos and alerts     |

---

## API Endpoints

### Auth
| Method | Endpoint                   | Description          |
|--------|----------------------------|----------------------|
| POST   | /api/auth/register/        | Register new user    |
| POST   | /api/auth/verify-otp/      | Verify email OTP     |
| POST   | /api/auth/login/           | Login (returns JWT)  |
| POST   | /api/auth/token/refresh/   | Refresh access token |
| POST   | /api/auth/forgot-password/ | Send reset OTP       |
| POST   | /api/auth/reset-password/  | Reset password       |
| POST   | /api/auth/change-password/ | Change password      |

### Core
| Method | Endpoint                      | Description              |
|--------|-------------------------------|--------------------------|
| GET    | /api/dashboard/               | Dashboard stats          |
| GET    | /api/cameras/                 | List cameras             |
| POST   | /api/cameras/                 | Add camera               |
| GET    | /api/videos/                  | List videos              |
| POST   | /api/videos/                  | Upload video (triggers YOLO) |
| GET    | /api/videos/{id}/             | Video detail with alerts |
| POST   | /api/videos/{id}/reanalyse/   | Re-run YOLO analysis     |
| GET    | /api/alerts/                  | List alerts (filterable) |
| POST   | /api/alerts/{id}/read/        | Mark alert read          |
| GET    | /api/audit-logs/              | Audit trail (admin)      |
| GET    | /api/users/                   | List users (admin)       |

---

## How YOLO Detection Works

1. User uploads a video via the dashboard
2. Django saves the file and starts a background thread
3. `yolo_detector.py` opens the video with OpenCV
4. YOLOv8n processes every 5th frame (configurable via `FRAME_STEP`)
5. Detections are saved to `DetectionResult` table
6. Threat labels (knife, gun, crowd, etc.) create `Alert` rows with snapshots
7. Video status updates to `completed`
8. Frontend auto-refreshes and shows alerts with snapshot images

### Detected Threats

| Object    | Alert Type | Severity |
|-----------|------------|----------|
| knife     | violence   | critical |
| gun       | violence   | critical |
| scissors  | violence   | high     |
| fire/smoke| other      | critical |
| 4+ people | crowd      | high     |
| truck     | intrusion  | medium   |
| suitcase  | object     | medium   |

---

## Environment Variables

Create `.env` files (see `.env.example` files in each folder).

### Backend (`backend/.env`)
```
SECRET_KEY=your-secret-key
DEBUG=True
EMAIL_HOST_USER=your-gmail@gmail.com
EMAIL_HOST_PASSWORD=your-app-password

# AWS S3 (optional)
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_STORAGE_BUCKET_NAME=
```

### Frontend (`frontend/.env`)
```
REACT_APP_API_URL=http://localhost:8000/api
REACT_APP_MEDIA_URL=http://localhost:8000
```

---

## Switching to AWS S3

In `backend/securevision/settings.py`, set:

```python
USE_S3 = True
```

Then fill in your AWS credentials in the `.env` file and uncomment `boto3` and `django-storages` in `requirements.txt`.

---

## Deploying to AWS EC2

```bash
# On EC2 (Ubuntu 22.04)
sudo apt update && sudo apt install python3-pip nginx -y

# Clone/upload your project
# Install backend dependencies
pip install -r requirements.txt gunicorn

# Run with gunicorn
gunicorn securevision.wsgi:application --bind 0.0.0.0:8000

# Build React frontend
npm run build

# Configure Nginx to serve React build and proxy /api/ to gunicorn
```

---

## Tech Stack

- **Backend**: Django 4.2, Django REST Framework, SimpleJWT
- **Frontend**: React 18, React Router 6, Recharts, Lucide Icons
- **AI/ML**: YOLOv8 (Ultralytics), OpenCV
- **Database**: SQLite (dev) / PostgreSQL (production)
- **Cloud**: AWS S3 (optional), AWS EC2 (deployment)
- **Auth**: JWT tokens, OTP email verification, bcrypt password hashing

---

## Resume Description

> *"Developed a secure cloud-based CCTV monitoring system using Django REST Framework, React, and YOLOv8 AI detection. Implemented JWT authentication with OTP email verification, role-based access control (Admin/Officer/Viewer), real-time threat detection (violence, intrusion, crowd gathering), encrypted cloud storage via AWS S3, and a full audit trail. Deployed on AWS EC2."*
