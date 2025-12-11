"""
Sample FastAPI application for testing the FastAPI parser
"""

from fastapi import FastAPI, Query, Path
from pydantic import BaseModel
from typing import Optional, List

app = FastAPI()


# Pydantic models
class User(BaseModel):
    """User model"""
    id: int
    name: str
    email: str
    age: Optional[int] = None


class CreateUserRequest(BaseModel):
    """Request body for creating a user"""
    name: str
    email: str
    age: Optional[int] = None


class UpdateUserRequest(BaseModel):
    """Request body for updating a user"""
    name: Optional[str] = None
    email: Optional[str] = None
    age: Optional[int] = None


# Routes
@app.get("/")
def read_root():
    """Root endpoint"""
    return {"message": "Hello World"}


@app.get("/users")
def list_users(skip: int = 0, limit: int = 10):
    """List all users with pagination"""
    return {"users": [], "skip": skip, "limit": limit}


@app.get("/users/{user_id}")
def get_user(user_id: int = Path(..., description="User ID")):
    """Get a user by ID"""
    return {"user_id": user_id}


@app.post("/users")
def create_user(user: CreateUserRequest):
    """Create a new user"""
    return {"id": 1, **user.dict()}


@app.put("/users/{user_id}")
def update_user(user_id: int, user: UpdateUserRequest):
    """Update a user by ID"""
    return {"user_id": user_id, **user.dict()}


@app.delete("/users/{user_id}")
def delete_user(user_id: int):
    """Delete a user by ID"""
    return {"deleted": user_id}


@app.get("/search")
def search_users(
    q: str = Query(..., description="Search query"),
    category: Optional[str] = Query(None, description="Category filter")
):
    """Search users by query and optional category"""
    return {"query": q, "category": category}


@app.get("/users/{user_id}/posts/{post_id}")
def get_user_post(
    user_id: int = Path(..., description="User ID"),
    post_id: int = Path(..., description="Post ID")
):
    """Get a specific post from a user"""
    return {"user_id": user_id, "post_id": post_id}


# Router example
from fastapi import APIRouter

router = APIRouter(prefix="/api/v1")


@router.get("/health")
def health_check():
    """Health check endpoint"""
    return {"status": "healthy"}


@router.post("/webhook")
def webhook(data: dict):
    """Webhook endpoint"""
    return {"received": True}


app.include_router(router)
