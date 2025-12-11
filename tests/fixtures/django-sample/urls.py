"""
Sample Django URL configuration for testing the Django parser
"""

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

# Create router and register ViewSets
router = DefaultRouter()
router.register(r'users', views.UserViewSet, basename='user')
router.register(r'posts', views.PostViewSet, basename='post')
router.register(r'comments', views.CommentViewSet, basename='comment')

# URL patterns
urlpatterns = [
    path('api/', include(router.urls)),
]
