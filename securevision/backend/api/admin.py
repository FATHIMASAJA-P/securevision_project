from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User, Camera, VideoUpload, Alert, DetectionResult, AuditLog


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['username', 'email', 'role', 'is_verified', 'is_active', 'date_joined']
    list_filter = ['role', 'is_verified', 'is_active']
    fieldsets = BaseUserAdmin.fieldsets + (
        ('SecureVision', {'fields': ('role', 'phone', 'is_verified', 'otp', 'avatar')}),
    )


@admin.register(Camera)
class CameraAdmin(admin.ModelAdmin):
    list_display = ['name', 'location', 'status', 'created_by', 'created_at']
    list_filter = ['status']


@admin.register(VideoUpload)
class VideoUploadAdmin(admin.ModelAdmin):
    list_display = ['title', 'uploaded_by', 'camera', 'status', 'uploaded_at']
    list_filter = ['status']
    readonly_fields = ['uploaded_at', 'processed_at']


@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ['video', 'alert_type', 'severity', 'confidence', 'is_read', 'created_at']
    list_filter = ['severity', 'alert_type', 'is_read']


@admin.register(DetectionResult)
class DetectionResultAdmin(admin.ModelAdmin):
    list_display = ['video', 'label', 'confidence', 'frame_number', 'timestamp']
    list_filter = ['label']


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ['user', 'action', 'ip_address', 'timestamp']
    readonly_fields = ['timestamp']
