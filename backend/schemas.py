from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime

# Auth
class UserBase(BaseModel):
    username: str
    email: str
    role: str # patient, driver, hospital

class UserCreate(UserBase):
    password: str
    full_name: str
    # Specific fields
    vehicle_details: Optional[str] = None
    license_number: Optional[str] = None
    hospital_name: Optional[str] = None
    location_lat: Optional[float] = None
    location_lng: Optional[float] = None
    capacity: Optional[int] = None

class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class UserResponse(UserBase):
    id: int
    full_name: str
    is_active: bool
    class Config:
        orm_mode = True

# Emergency
class EmergencyCreate(BaseModel):
    location_lat: float
    location_lng: float
    # Vitals
    age: int
    heart_rate: int
    systolic_bp: int
    diastolic_bp: int
    spo2: int
    pain_level: int

class EmergencyResponse(BaseModel):
    id: int
    patient_id: int
    driver_id: Optional[int]
    status: str
    severity: int
    location_lat: float
    location_lng: float
    # Vitals
    age: Optional[int]
    heart_rate: Optional[int]
    systolic_bp: Optional[int]
    diastolic_bp: Optional[int]
    spo2: Optional[int]
    pain_level: Optional[int]
    
    created_at: datetime
    assigned_at: Optional[datetime]
    completed_at: Optional[datetime]
    class Config:
        orm_mode = True

# ML Inputs (if needed separately)
class TriageInput(BaseModel):
    age: int
    heart_rate: int
    systolic_bp: int
    diastolic_bp: int
    spo2: int
    pain_level: int

class ETAInput(BaseModel):
    distance_km: float
    traffic_level: int
    weather_condition: int
    is_rush_hour: int

class HospitalResponse(BaseModel):
    id: int
    hospital_name: str
    location_lat: float
    location_lng: float
    user_id: int

    class Config:
        orm_mode = True

class DriverLocationUpdate(BaseModel):
    current_lat: float
    current_lng: float

class DriverResponse(BaseModel):
    id: int
    user_id: int
    vehicle_details: str
    is_available: bool
    current_lat: Optional[float]
    current_lng: Optional[float]
    
    class Config:
        orm_mode = True
