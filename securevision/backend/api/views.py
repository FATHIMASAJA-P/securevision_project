import threading
import random
import string
import logging

from django.contrib.auth import authenticate
from django.core.mail import send_mail
from django.utils import timezone
from django.conf import settings
from django.db.models import Count, Q

from rest_framework import generics, status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework_simplejwt.tokens import RefreshToken

from .models import User, Camera, VideoUpload, Alert, DetectionResult, AuditLog
from .serializers import (
    RegisterSerializer, UserSerializer, ChangePasswordSerializer,
    OTPVerifySerializer, ForgotPasswordSerializer, ResetPasswordSerializer,
    CameraSerializer, VideoUploadSerializer, AlertSerializer,
    DetectionResultSerializer, AuditLogSerializer, DashboardStatsSerializer,
)
from .yolo_detector import analyse_video
from .permissions import IsAdminRole, IsSecurityOfficerOrAdmin

logger = logging.getLogger(__name__)


def get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    return x_forwarded_for.split(',')[0] if x_forwarded_for else request.META.get('REMOTE_ADDR')


def log_action(user, action, details='', request=None):
    AuditLog.objects.create(
        user=user,
        action=action,
        details=details,
        ip_address=get_client_ip(request) if request else None,
    )


def generate_otp():
    return ''.join(random.choices(string.digits, k=6))


# ─── Auth Views ───────────────────────────────────────────────────────────────

class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Send OTP for email verification
        otp = generate_otp()
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.save(update_fields=['otp', 'otp_created_at'])

        try:
            send_mail(
                subject='SecureVision – Email Verification OTP',
                message=f'Your OTP is: {otp}\nValid for 10 minutes.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception:
            pass

        log_action(user, 'REGISTER', f'New user registered: {user.username}', request)
        return Response({'message': 'Registered successfully. Check email for OTP.'}, status=201)


class VerifyOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = OTPVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = User.objects.get(email=serializer.validated_data['email'])
        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=404)

        if not user.is_otp_valid() or user.otp != serializer.validated_data['otp']:
            return Response({'error': 'Invalid or expired OTP.'}, status=400)

        user.is_verified = True
        user.otp = None
        user.save(update_fields=['is_verified', 'otp'])
        log_action(user, 'VERIFY_EMAIL', request=request)
        return Response({'message': 'Email verified successfully.'})


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(username=username, password=password)
        if not user:
            return Response({'error': 'Invalid credentials.'}, status=400)

        refresh = RefreshToken.for_user(user)
        log_action(user, 'LOGIN', request=request)
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'user': UserSerializer(user).data,
        })


class ForgotPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = User.objects.get(email=serializer.validated_data['email'])
        except User.DoesNotExist:
            # Don't reveal whether email exists
            return Response({'message': 'If that email exists, an OTP has been sent.'})

        otp = generate_otp()
        user.otp = otp
        user.otp_created_at = timezone.now()
        user.save(update_fields=['otp', 'otp_created_at'])

        send_mail(
            subject='SecureVision – Password Reset OTP',
            message=f'Your OTP is: {otp}\nValid for 10 minutes.',
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=True,
        )
        return Response({'message': 'If that email exists, an OTP has been sent.'})


class ResetPasswordView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            user = User.objects.get(email=serializer.validated_data['email'])
        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=404)

        if not user.is_otp_valid() or user.otp != serializer.validated_data['otp']:
            return Response({'error': 'Invalid or expired OTP.'}, status=400)

        user.set_password(serializer.validated_data['new_password'])
        user.otp = None
        user.save()
        log_action(user, 'RESET_PASSWORD', request=request)
        return Response({'message': 'Password reset successful.'})


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not request.user.check_password(serializer.validated_data['old_password']):
            return Response({'error': 'Old password is incorrect.'}, status=400)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save()
        log_action(request.user, 'CHANGE_PASSWORD', request=request)
        return Response({'message': 'Password changed successfully.'})


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_object(self):
        return self.request.user


# ─── Dashboard ────────────────────────────────────────────────────────────────

class DashboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        qs_videos = VideoUpload.objects.all() if user.role == 'admin' else VideoUpload.objects.filter(uploaded_by=user)
        qs_alerts = Alert.objects.filter(video__in=qs_videos)

        stats = {
            'total_videos': qs_videos.count(),
            'total_alerts': qs_alerts.count(),
            'unread_alerts': qs_alerts.filter(is_read=False).count(),
            'total_cameras': Camera.objects.count(),
            'active_cameras': Camera.objects.filter(status='active').count(),
            'critical_alerts': qs_alerts.filter(severity='critical').count(),
            'high_alerts': qs_alerts.filter(severity='high').count(),
            'recent_alerts': AlertSerializer(qs_alerts[:5], many=True).data,
            'processing_videos': qs_videos.filter(status='processing').count(),
        }
        return Response(stats)


# ─── Camera CRUD ──────────────────────────────────────────────────────────────

class CameraListCreateView(generics.ListCreateAPIView):
    serializer_class = CameraSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Camera.objects.all()

    def perform_create(self, serializer):
        cam = serializer.save(created_by=self.request.user)
        log_action(self.request.user, 'CREATE_CAMERA', f'Camera: {cam.name}', self.request)


class CameraDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CameraSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Camera.objects.all()

    def perform_destroy(self, instance):
        log_action(self.request.user, 'DELETE_CAMERA', f'Camera: {instance.name}', self.request)
        instance.delete()


# ─── Video Upload & Processing ────────────────────────────────────────────────

class VideoListCreateView(generics.ListCreateAPIView):
    serializer_class = VideoUploadSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_queryset(self):
        user = self.request.user
        qs = VideoUpload.objects.all() if user.role in ('admin', 'security_officer') \
            else VideoUpload.objects.filter(uploaded_by=user)
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_create(self, serializer):
        file_obj = self.request.FILES.get('file')
        file_size = file_obj.size if file_obj else None
        video = serializer.save(uploaded_by=self.request.user, file_size=file_size)
        log_action(self.request.user, 'UPLOAD_VIDEO', f'Video: {video.title}', self.request)

        # Kick off async YOLO analysis
        thread = threading.Thread(target=analyse_video, args=(video.id,), daemon=True)
        thread.start()


class VideoDetailView(generics.RetrieveDestroyAPIView):
    serializer_class = VideoUploadSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return VideoUpload.objects.all() if user.role in ('admin', 'security_officer') \
            else VideoUpload.objects.filter(uploaded_by=user)

    def perform_destroy(self, instance):
        log_action(self.request.user, 'DELETE_VIDEO', f'Video: {instance.title}', self.request)
        instance.file.delete(save=False)
        instance.delete()


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def reanalyse_video(request, pk):
    """Re-trigger YOLO analysis on an existing video."""
    try:
        video = VideoUpload.objects.get(pk=pk)
    except VideoUpload.DoesNotExist:
        return Response({'error': 'Video not found.'}, status=404)

    video.alerts.all().delete()
    video.detections.all().delete()
    video.status = 'uploaded'
    video.save(update_fields=['status'])

    thread = threading.Thread(target=analyse_video, args=(video.id,), daemon=True)
    thread.start()
    return Response({'message': 'Re-analysis started.'})


# ─── Alerts ───────────────────────────────────────────────────────────────────

class AlertListView(generics.ListAPIView):
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Alert.objects.all() if user.role in ('admin', 'security_officer') \
            else Alert.objects.filter(video__uploaded_by=user)

        severity = self.request.query_params.get('severity')
        alert_type = self.request.query_params.get('type')
        is_read = self.request.query_params.get('is_read')

        if severity:
            qs = qs.filter(severity=severity)
        if alert_type:
            qs = qs.filter(alert_type=alert_type)
        if is_read is not None:
            qs = qs.filter(is_read=is_read.lower() == 'true')
        return qs


class AlertDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = AlertSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Alert.objects.all()


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def mark_alert_read(request, pk):
    try:
        alert = Alert.objects.get(pk=pk)
        alert.is_read = True
        alert.save(update_fields=['is_read'])
        return Response({'message': 'Alert marked as read.'})
    except Alert.DoesNotExist:
        return Response({'error': 'Alert not found.'}, status=404)


@api_view(['POST'])
@permission_classes([permissions.IsAuthenticated])
def mark_all_alerts_read(request):
    user = request.user
    qs = Alert.objects.all() if user.role in ('admin', 'security_officer') \
        else Alert.objects.filter(video__uploaded_by=user)
    count = qs.filter(is_read=False).update(is_read=True)
    return Response({'message': f'{count} alerts marked as read.'})


# ─── Detections ───────────────────────────────────────────────────────────────

class DetectionListView(generics.ListAPIView):
    serializer_class = DetectionResultSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        video_id = self.kwargs.get('video_id')
        return DetectionResult.objects.filter(video_id=video_id)


# ─── Audit Logs ───────────────────────────────────────────────────────────────

class AuditLogListView(generics.ListAPIView):
    serializer_class = AuditLogSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminRole]
    queryset = AuditLog.objects.all()


# ─── User Management (admin only) ─────────────────────────────────────────────

class UserListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminRole]
    queryset = User.objects.all()


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated, IsAdminRole]
    queryset = User.objects.all()
