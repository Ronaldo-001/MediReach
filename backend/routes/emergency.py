from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas, database
from ..ml_service import ml_service
from datetime import datetime

router = APIRouter(prefix="/emergency", tags=["Emergency"])

@router.post("/", response_model=schemas.EmergencyResponse)
def create_emergency(emergency: schemas.EmergencyCreate, user_id: int, db: Session = Depends(database.get_db)):
    # 1. Check if patient exists
    patient = db.query(models.Patient).filter(models.Patient.user_id == user_id).first()
    if not patient:
        raise HTTPException(status_code=400, detail="User is not a patient")
    
    # 2. ML Triage
    features = [
        emergency.age,
        emergency.heart_rate,
        emergency.systolic_bp,
        emergency.diastolic_bp,
        emergency.spo2,
        emergency.pain_level
    ]
    severity_score = ml_service.predict_severity(features)
    
    # 3. Create Record
    new_emergency = models.Emergency(
        patient_id=patient.id,
        location_lat=emergency.location_lat,
        location_lng=emergency.location_lng,
        severity=severity_score,
        status="pending",
        vitals_description=f"HR:{emergency.heart_rate}, BP:{emergency.systolic_bp}/{emergency.diastolic_bp}, SPO2:{emergency.spo2}",
        age=emergency.age,
        heart_rate=emergency.heart_rate,
        systolic_bp=emergency.systolic_bp,
        diastolic_bp=emergency.diastolic_bp,
        spo2=emergency.spo2,
        pain_level=emergency.pain_level
    )
    db.add(new_emergency)
    db.commit()
    db.refresh(new_emergency)
    return new_emergency

@router.get("/active", response_model=list[schemas.EmergencyResponse])
def get_active_emergencies(db: Session = Depends(database.get_db)):
    return db.query(models.Emergency).filter(models.Emergency.status == "pending").all()

@router.get("/patient/{patient_user_id}/active", response_model=list[schemas.EmergencyResponse])
def get_patient_active_emergencies(patient_user_id: int, db: Session = Depends(database.get_db)):
    patient = db.query(models.Patient).filter(models.Patient.user_id == patient_user_id).first()
    if not patient:
        return []
            
    return db.query(models.Emergency).filter(
        models.Emergency.patient_id == patient.id,
        models.Emergency.status.in_(["pending", "assigned", "picked_up"])
    ).all()

@router.get("/driver/{driver_user_id}/active", response_model=list[schemas.EmergencyResponse])
def get_driver_active_emergencies(driver_user_id: int, db: Session = Depends(database.get_db)):
    driver = db.query(models.Driver).filter(models.Driver.user_id == driver_user_id).first()
    if not driver:
        # Fallback if ID is passed directly
        driver = db.query(models.Driver).filter(models.Driver.id == driver_user_id).first()
        if not driver:
            raise HTTPException(status_code=404, detail="Driver not found")
            
    return db.query(models.Emergency).filter(
        models.Emergency.driver_id == driver.id,
        models.Emergency.status.in_(["assigned", "picked_up"])
    ).all()

@router.get("/driver/{driver_user_id}/history", response_model=list[schemas.EmergencyResponse])
def get_driver_history(driver_user_id: int, db: Session = Depends(database.get_db)):
    driver = db.query(models.Driver).filter(models.Driver.user_id == driver_user_id).first()
    if not driver:
        driver = db.query(models.Driver).filter(models.Driver.id == driver_user_id).first()
        if not driver:
             raise HTTPException(status_code=404, detail="Driver not found")
             
    return db.query(models.Emergency).filter(
        models.Emergency.driver_id == driver.id,
        models.Emergency.status == "completed"
    ).order_by(models.Emergency.completed_at.desc()).all()

@router.get("/all", response_model=list[schemas.EmergencyResponse])
def get_all_emergencies(db: Session = Depends(database.get_db)):
    # Return all requests, ordered by newest first
    return db.query(models.Emergency).order_by(models.Emergency.created_at.desc()).all()

@router.get("/hospitals", response_model=list[schemas.HospitalResponse])
def get_hospitals(db: Session = Depends(database.get_db)):
    return db.query(models.Hospital).all()

@router.put("/{emergency_id}/accept", response_model=schemas.EmergencyResponse)
def accept_emergency(emergency_id: int, driver_id: int, db: Session = Depends(database.get_db)):
    emergency = db.query(models.Emergency).filter(models.Emergency.id == emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency not found")
    
    if emergency.status != "pending":
        raise HTTPException(status_code=400, detail="Emergency already assigned")

    # Get driver
    driver = db.query(models.Driver).filter(models.Driver.user_id == driver_id).first()
    if not driver:
         # Try finding by driver ID directly if frontend sends driver.id instead of user_id
         driver = db.query(models.Driver).filter(models.Driver.id == driver_id).first()
         if not driver:
            raise HTTPException(status_code=400, detail="Driver not found")
    
    emergency.driver_id = driver.id
    emergency.status = "assigned"
    emergency.assigned_at = datetime.utcnow()
    
    # Calculate ETA (Optional info for response)
    # dist_km = haversine(driver_loc, emergency_loc)
    # eta = ml_service.predict_eta([dist_km, 1, 0, 0]) # dummy conditions
    
    db.commit()
    db.refresh(emergency)
    return emergency

@router.put("/{emergency_id}/pickup", response_model=schemas.EmergencyResponse)
def pickup_emergency(emergency_id: int, db: Session = Depends(database.get_db)):
    emergency = db.query(models.Emergency).filter(models.Emergency.id == emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency not found")
    
    if emergency.status != "assigned":
        raise HTTPException(status_code=400, detail="Emergency is not in assigned state")

    emergency.status = "picked_up"
    db.commit()
    db.refresh(emergency)
    return emergency

@router.put("/{emergency_id}/complete", response_model=schemas.EmergencyResponse)
def complete_emergency(emergency_id: int, db: Session = Depends(database.get_db)):
    emergency = db.query(models.Emergency).filter(models.Emergency.id == emergency_id).first()
    if not emergency:
        raise HTTPException(status_code=404, detail="Emergency not found")
    
    emergency.status = "completed"
    emergency.completed_at = datetime.utcnow()
    db.commit()
    return emergency

@router.put("/driver/{driver_user_id}/location", response_model=schemas.DriverResponse)
def update_driver_location(driver_user_id: int, location: schemas.DriverLocationUpdate, db: Session = Depends(database.get_db)):
    driver = db.query(models.Driver).filter(models.Driver.user_id == driver_user_id).first()
    if not driver:
         driver = db.query(models.Driver).filter(models.Driver.id == driver_user_id).first()
         if not driver:
            raise HTTPException(status_code=404, detail="Driver not found")
            
    driver.current_lat = location.current_lat
    driver.current_lng = location.current_lng
    db.commit()
    db.refresh(driver)
    return driver

@router.get("/driver/{driver_id}/details", response_model=schemas.DriverResponse)
def get_driver_details(driver_id: int, db: Session = Depends(database.get_db)):
    driver = db.query(models.Driver).filter(models.Driver.id == driver_id).first()
    if not driver:
        # Try user_id as fallback
        driver = db.query(models.Driver).filter(models.Driver.user_id == driver_id).first()
        if not driver:
            raise HTTPException(status_code=404, detail="Driver not found")
    return driver
