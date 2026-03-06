from backend.database import SessionLocal, engine, Base
from backend import models
from backend.routes.auth import get_password_hash

def seed_db():
    print("Creating database tables...")
    Base.metadata.create_all(bind=engine)
    
    db = SessionLocal()
    
    # Check if users exist
    if db.query(models.User).first():
        print("Database already seeded.")
        return

    print("Seeding users...")
    
    # 1. Patient
    patient_user = models.User(
        username="patient", email="patient@medireach.com", full_name="John Doe",
        hashed_password=get_password_hash("password"), role="patient"
    )
    db.add(patient_user)
    db.commit()
    db.refresh(patient_user)
    db.add(models.Patient(user_id=patient_user.id, medical_history="Diabetic"))
    
    # 2. Driver
    driver_user = models.User(
        username="driver", email="driver@medireach.com", full_name="Jane Smith",
        hashed_password=get_password_hash("password"), role="driver"
    )
    db.add(driver_user)
    db.commit()
    db.refresh(driver_user)
    db.add(models.Driver(user_id=driver_user.id, vehicle_details="Toyota Innova", license_number="KA-01-AB-1234", is_available=True))

    # 3. Hospital
    hosp_user = models.User(
        username="hospital", email="admin@cityhospital.com", full_name="City General Hospital",
        hashed_password=get_password_hash("password"), role="hospital"
    )
    db.add(hosp_user)
    db.commit()
    db.refresh(hosp_user)
    db.add(models.Hospital(user_id=hosp_user.id, hospital_name="City General", location_lat=12.97, location_lng=77.59))

    db.commit()
    print("Seeding complete! Users: patient/password, driver/password, hospital/password")
    db.close()

if __name__ == "__main__":
    seed_db()
