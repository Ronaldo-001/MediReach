# MediReach: Emergency Mobility Network

MediReach is a technology-driven emergency mobility and coordination platform designed to improve healthcare access in rural and semi-urban regions. The system enables rapid emergency response by connecting patients in distress with nearby volunteer drivers, ambulances, and medical facilities through intelligent routing, AI-based triage, and real-time communication.

## 🚀 Key Features

*   **One-Tap SOS**: Immediate emergency request initiation for patients.
*   **AI-Driven Triage**: Automatic severity classification (Low, Medium, High, Critical) based on patient vitals using Machine Learning and heuristic fallbacks.
*   **Road-AI Guardian**: Driver monitoring system using computer vision to detect drowsiness, distraction, and potential hazards.
*   **Real-Time Navigation**:
    *   **Driver Dashboard**: Simulated real-time navigation from driver to patient (Blue Route) and patient to hospital (Green Route).
    *   **OSRM Integration**: Accurate ETA and distance calculations using Open Source Routing Machine.
    *   **Status Updates**: Live ride status tracking (Assigned, Picked Up, Completed).
*   **Hospital Dashboard**: Real-time visibility of incoming patients for better preparedness.
*   **Volunteer Network**: Decentralized network of volunteer drivers with real-time availability.

## 🛠 Tech Stack

*   **Frontend**: React, Vite, Leaflet (Maps), Vanilla CSS
*   **Backend**: FastAPI, SQLAlchemy, SQLite (Dev) / PostgreSQL (Prod)
*   **Machine Learning**:
    *   **Triage**: PyTorch, Scikit-learn (RandomForest/XGBoost logic)
    *   **Computer Vision**: MediaPipe (Face Mesh, Pose), OpenCV for driver monitoring
*   **Routing**: OSRM (Open Source Routing Machine) API
*   **Real-time**: Polling (status updates, location sync)

## 📂 Project Structure

```
MediReach/
├── backend/            # FastAPI Application
│   ├── models/         # Trained ML models (.pth)
│   ├── routes/         # API endpoints
│   ├── main.py         # Entry point
│   └── ...
├── frontend/           # React Application
│   ├── src/
│   │   ├── pages/      # Dashboards (Driver, Patient, Hospital)
│   │   ├── components/ # Maps, Charts, UI Elements
│   │   └── ...
│   └── ...
├── notebooks/          # Kaggle Training Notebooks
│   ├── triage_training.ipynb
│   └── eta_training.ipynb
└── model_training_requirements.txt
```

## ⚡ Quick Start Guide

### Prerequisites
*   Python 3.8+
*   Node.js & npm

### 1. Backend Setup
```bash
# Navigate to project root
cd medi-reach

# Install Python dependencies
pip install -r backend/requirements.txt

# Seed the database with test users
python -m backend.seed

# Start the server
uvicorn backend.main:app --reload
```
The API will be available at `http://localhost:8000`.

### 2. Frontend Setup
```bash
# Open a new terminal and navigate to frontend
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```
The app will open at `http://localhost:5173`.

### 3. ML Model Setup
To enable AI features, you need to train the models:
1.  Upload notebooks from `notebooks/` to Kaggle.
2.  Run them to generate `.pth` and `.pkl` files.
3.  Place the downloaded files into `backend/models/`.

*Note: The system includes fallback logic if models are not present.*

## 📖 Usage Logins
The seeding script creates these default accounts (Password: `password`):

| Role | Username | Password |
|------|----------|----------|
| **Patient** | `patient` | `password` |
| **Driver** | `driver` | `password` |
| **Hospital** | `hospital` | `password` |

## Recent Updates
*   **Fixed Driver Navigation**: Driver now correctly routes to the hospital after picking up the patient.
*   **Fixed Accept Ride Button**: functionality restored in Driver Dashboard.
*   **Enhanced Map Visualization**: Clear distinction between pickup (Blue) and hospital (Green) routes.

## 🛡 Disclaimer
This project is a prototype designed for demonstration purposes. It uses synthetic data for ML training and basic heuristic fallbacks.
