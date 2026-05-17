from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from . import views

urlpatterns = [
    # ── Auth ────────────────────────────────────────────────────────────────
    path('auth/register/',        views.RegisterView.as_view(),       name='register'),
    path('auth/verify-otp/',      views.VerifyOTPView.as_view(),      name='verify-otp'),
    path('auth/login/',           views.LoginView.as_view(),          name='login'),
    path('auth/token/refresh/',   TokenRefreshView.as_view(),         name='token-refresh'),
    path('auth/forgot-password/', views.ForgotPasswordView.as_view(), name='forgot-password'),
    path('auth/reset-password/',  views.ResetPasswordView.as_view(),  name='reset-password'),
    path('auth/change-password/', views.ChangePasswordView.as_view(), name='change-password'),

    # ── Profile ──────────────────────────────────────────────────────────────
    path('profile/',              views.ProfileView.as_view(),         name='profile'),

    # ── Dashboard ────────────────────────────────────────────────────────────
    path('dashboard/',            views.DashboardView.as_view(),       name='dashboard'),

    # ── Cameras ──────────────────────────────────────────────────────────────
    path('cameras/',              views.CameraListCreateView.as_view(),  name='camera-list'),
    path('cameras/<int:pk>/',     views.CameraDetailView.as_view(),      name='camera-detail'),

    # ── Videos ───────────────────────────────────────────────────────────────
    path('videos/',               views.VideoListCreateView.as_view(),   name='video-list'),
    path('videos/<int:pk>/',      views.VideoDetailView.as_view(),       name='video-detail'),
    path('videos/<int:pk>/reanalyse/', views.reanalyse_video,           name='reanalyse'),
    path('videos/<int:video_id>/detections/', views.DetectionListView.as_view(), name='detections'),

    # ── Alerts ───────────────────────────────────────────────────────────────
    path('alerts/',               views.AlertListView.as_view(),         name='alert-list'),
    path('alerts/<int:pk>/',      views.AlertDetailView.as_view(),       name='alert-detail'),
    path('alerts/<int:pk>/read/', views.mark_alert_read,                 name='alert-read'),
    path('alerts/read-all/',      views.mark_all_alerts_read,            name='alerts-read-all'),

    # ── Audit Logs ───────────────────────────────────────────────────────────
    path('audit-logs/',           views.AuditLogListView.as_view(),      name='audit-logs'),

    # ── User Management (admin) ───────────────────────────────────────────────
    path('users/',                views.UserListView.as_view(),           name='user-list'),
    path('users/<int:pk>/',       views.UserDetailView.as_view(),         name='user-detail'),
]
