"""
Sample Django REST Framework views for testing the Django parser
"""

from rest_framework import viewsets, serializers, status
from rest_framework.decorators import action
from rest_framework.response import Response


# Serializers
class UserSerializer(serializers.Serializer):
    """User serializer"""
    id = serializers.IntegerField(read_only=True)
    username = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    first_name = serializers.CharField(max_length=50, required=False)
    last_name = serializers.CharField(max_length=50, required=False)
    is_active = serializers.BooleanField(default=True)
    created_at = serializers.DateTimeField(read_only=True)


class CreateUserSerializer(serializers.Serializer):
    """Serializer for creating a user"""
    username = serializers.CharField(max_length=100)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    first_name = serializers.CharField(max_length=50, required=False)
    last_name = serializers.CharField(max_length=50, required=False)


class PostSerializer(serializers.Serializer):
    """Post serializer"""
    id = serializers.IntegerField(read_only=True)
    title = serializers.CharField(max_length=200)
    content = serializers.CharField()
    author_id = serializers.IntegerField()
    published = serializers.BooleanField(default=False)
    created_at = serializers.DateTimeField(read_only=True)


# ViewSets
class UserViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing users
    Provides standard CRUD operations: list, create, retrieve, update, destroy
    """
    serializer_class = UserSerializer

    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """Activate a user account"""
        return Response({'status': 'user activated'})

    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Deactivate a user account"""
        return Response({'status': 'user deactivated'})

    @action(detail=False, methods=['get'])
    def active_users(self, request):
        """Get list of active users"""
        return Response({'users': []})

    @action(detail=True, methods=['get'])
    def posts(self, request, pk=None):
        """Get all posts by a specific user"""
        return Response({'posts': []})


class PostViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing blog posts
    """
    serializer_class = PostSerializer

    @action(detail=True, methods=['post'])
    def publish(self, request, pk=None):
        """Publish a post"""
        return Response({'status': 'published'})

    @action(detail=True, methods=['post'])
    def unpublish(self, request, pk=None):
        """Unpublish a post"""
        return Response({'status': 'unpublished'})

    @action(detail=False, methods=['get'])
    def published(self, request):
        """Get all published posts"""
        return Response({'posts': []})


class CommentViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only ViewSet for comments
    Provides only list and retrieve operations
    """
    serializer_class = serializers.Serializer  # Placeholder

    @action(detail=False, methods=['get'])
    def recent(self, request):
        """Get recent comments"""
        return Response({'comments': []})
