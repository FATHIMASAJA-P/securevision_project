from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from .models import User, Camera, VideoUpload, Alert, DetectionResult, AuditLog


# ─── Auth Serializers ─────────────────────────────────────────────────────────
class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password2', 'first_name', 'last_name', 'phone', 'role']
        extra_kwargs = {'role': {'required': False}}

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({'password': 'Passwords do not match.'})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password2')
        role = validated_data.pop('role', 'viewer')
        user = User.objects.create_user(**validated_data)
        user.role = role
        user.save()
        return user


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name',
                  'phone', 'role', 'is_verified', 'avatar', 'date_joined']
        read_only_fields = ['date_joined', 'is_verified']


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, validators=[validate_password])


class OTPVerifySerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.CharField(max_length=6)


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.CharField(max_length=6)
    new_password = serializers.CharField(validators=[validate_password])


# ─── Camera Serializer ────────────────────────────────────────────────────────
class CameraSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Camera
        fields = ['id', 'name', 'location', 'description', 'status',
                  'created_by', 'created_by_name', 'created_at', 'updated_at']
        read_only_fields = ['created_by', 'created_at', 'updated_at']

    def get_created_by_name(self, obj):
        return obj.created_by.get_full_name() or obj.created_by.username


# ─── Alert Serializer ─────────────────────────────────────────────────────────
class AlertSerializer(serializers.ModelSerializer):
    video_title = serializers.SerializerMethodField()

    class Meta:
        model = Alert
        fields = ['id', 'video', 'video_title', 'alert_type', 'severity', 'description',
                  'confidence', 'frame_number', 'timestamp_in_video', 'snapshot',
                  'is_read', 'is_false_positive', 'created_at']
        read_only_fields = ['created_at']

    def get_video_title(self, obj):
        return obj.video.title


# ─── Detection Result Serializer ──────────────────────────────────────────────
class DetectionResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = DetectionResult
        fields = '__all__'


# ─── Video Upload Serializer ──────────────────────────────────────────────────
class VideoUploadSerializer(serializers.ModelSerializer):
    uploaded_by_name = serializers.SerializerMethodField()
    alerts_count = serializers.SerializerMethodField()
    alerts = AlertSerializer(many=True, read_only=True)

    class Meta:
        model = VideoUpload
        fields = ['id', 'title', 'file', 'thumbnail', 'camera', 'uploaded_by',
                  'uploaded_by_name', 'status', 'duration', 'file_size',
                  'uploaded_at', 'processed_at', 'alerts_count', 'alerts']
        read_only_fields = ['uploaded_by', 'uploaded_at', 'processed_at', 'status',
                            'duration', 'file_size']

    def get_uploaded_by_name(self, obj):
        return obj.uploaded_by.get_full_name() or obj.uploaded_by.username

    def get_alerts_count(self, obj):
        return obj.alerts.count()


# ─── Audit Log Serializer ─────────────────────────────────────────────────────
class AuditLogSerializer(serializers.ModelSerializer):
    username = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ['id', 'user', 'username', 'action', 'details', 'ip_address', 'timestamp']

    def get_username(self, obj):
        return obj.user.username if obj.user else 'System'


# ─── Dashboard Stats Serializer ───────────────────────────────────────────────
class DashboardStatsSerializer(serializers.Serializer):
    total_videos = serializers.IntegerField()
    total_alerts = serializers.IntegerField()
    unread_alerts = serializers.IntegerField()
    total_cameras = serializers.IntegerField()
    active_cameras = serializers.IntegerField()
    critical_alerts = serializers.IntegerField()
    high_alerts = serializers.IntegerField()
    recent_alerts = AlertSerializer(many=True)
    processing_videos = serializers.IntegerField()
