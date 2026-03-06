from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, Float, DateTime
from sqlalchemy.orm import relationship
from .database import Base
import datetime

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    full_name = Column(String)
    hashed_password = Column(String)
    role = Column(String) # "patient", "driver", "hospital"
    is_active = Column(Boolean, default=True)

    patient_profile = relationship("Patient", back_populates="user", uselist=False)
    driver_profile = relationship("Driver", back_populates="user", uselist=False)
    hospital_profile = relationship("Hospital", back_populates="user", uselist=False)

class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    medical_history = Column(String, nullable=True)
    emergency_contact = Column(String, nullable=True)

    user = relationship("User", back_populates="patient_profile")
    emergencies = relationship("Emergency", back_populates="patient")

class Driver(Base):
    __tablename__ = "drivers"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    vehicle_details = Column(String)
    license_number = Column(String)
    is_available = Column(Boolean, default=False)
    current_lat = Column(Float, nullable=True)
    current_lng = Column(Float, nullable=True)

    user = relationship("User", back_populates="driver_profile")
    assignments = relationship("Emergency", back_populates="driver")

class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    hospital_name = Column(String)
    location_lat = Column(Float)
    location_lng = Column(Float)
    capacity = Column(Integer, default=100)

    user = relationship("User", back_populates="hospital_profile")

class Emergency(Base):
    __tablename__ = "emergencies"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"))
    driver_id = Column(Integer, ForeignKey("drivers.id"), nullable=True)
    
    status = Column(String, default="pending") # pending, assigned, picked_up, completed, cancelled
    severity = Column(Integer, default=0) # 0-3 (Low to Critical)
    
    # Location
    location_lat = Column(Float)
    location_lng = Column(Float)
    
    # Vitals
    vitals_description = Column(String, nullable=True) 
    age = Column(Integer, nullable=True)
    heart_rate = Column(Integer, nullable=True)
    systolic_bp = Column(Integer, nullable=True)
    diastolic_bp = Column(Integer, nullable=True)
    spo2 = Column(Integer, nullable=True)
    pain_level = Column(Integer, nullable=True) 
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    assigned_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)

    patient = relationship("Patient", back_populates="emergencies")
    driver = relationship("Driver", back_populates="assignments")
