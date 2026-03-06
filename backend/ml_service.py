import torch
import torch.nn as nn
import numpy as np
import joblib
import os

# --- Model Definitions (Must match Training Notebooks) ---
class TriageModel(nn.Module):
    def __init__(self):
        super(TriageModel, self).__init__()
        self.fc1 = nn.Linear(6, 64)
        self.fc2 = nn.Linear(64, 32)
        self.fc3 = nn.Linear(32, 4) 
        self.relu = nn.ReLU()
        
    def forward(self, x):
        x = self.relu(self.fc1(x))
        x = self.relu(self.fc2(x))
        x = self.fc3(x)
        return x

class ETAModel(nn.Module):
    def __init__(self):
        super(ETAModel, self).__init__()
        self.fc1 = nn.Linear(4, 64)
        self.fc2 = nn.Linear(64, 32)
        self.fc3 = nn.Linear(32, 1) 
        self.relu = nn.ReLU()
        
    def forward(self, x):
        x = self.relu(self.fc1(x))
        x = self.relu(self.fc2(x))
        x = self.fc3(x)
        return x

# --- Service Class ---
class MLService:
    def __init__(self, model_dir="backend/models"):
        self.model_dir = model_dir
        self.triage_model = None
        self.eta_model = None
        self.triage_scaler = None
        self.eta_scaler = None
        
        self._load_models()

    def _load_models(self):
        # Load Triage Model
        triage_path = os.path.join(self.model_dir, "triage_model.pth")
        if os.path.exists(triage_path):
            try:
                self.triage_model = TriageModel()
                self.triage_model.load_state_dict(torch.load(triage_path))
                self.triage_model.eval()
                print(f"Loaded Triage Model from {triage_path}")
            except Exception as e:
                print(f"Failed to load Triage Model: {e}")
        else:
            print("Triage Model not found. Using heuristics.")

        # Load Triage Scaler
        scaler_path = os.path.join(self.model_dir, "triage_scaler.pkl")
        if os.path.exists(scaler_path):
            self.triage_scaler = joblib.load(scaler_path)

        # Load ETA Model
        eta_path = os.path.join(self.model_dir, "eta_model.pth")
        if os.path.exists(eta_path):
            try:
                self.eta_model = ETAModel()
                self.eta_model.load_state_dict(torch.load(eta_path))
                self.eta_model.eval()
                print(f"Loaded ETA Model from {eta_path}")
            except Exception as e:
                print(f"Failed to load ETA Model: {e}")
        else:
            print("ETA Model not found. Using heuristics.")

        # Load ETA Scaler
        eta_scaler_path = os.path.join(self.model_dir, "eta_scaler.pkl")
        if os.path.exists(eta_scaler_path):
            self.eta_scaler = joblib.load(eta_scaler_path)

    def predict_severity(self, features: list):
        """
        Features: [age, heart_rate, systolic_bp, diastolic_bp, spo2, pain_level]
        Returns: int (0=Low, 1=Medium, 2=High, 3=Critical)
        """
        if self.triage_model and self.triage_scaler:
            try:
                X = np.array([features])
                X_scaled = self.triage_scaler.transform(X)
                X_tensor = torch.FloatTensor(X_scaled)
                with torch.no_grad():
                    output = self.triage_model(X_tensor)
                    _, predicted = torch.max(output, 1)
                    return predicted.item()
            except Exception as e:
                print(f"Inference error (Triage): {e}, falling back.")
        
        # Fallback Heuristic
        # age, hr, sbp, dbp, spo2, pain
        hr, sbp, spo2, pain = features[1], features[2], features[4], features[5]
        score = 0
        if hr > 120 or hr < 50: score += 2
        if sbp > 160 or sbp < 90: score += 2
        if spo2 < 90: score += 3
        elif spo2 < 95: score += 1
        if pain >= 8: score += 2
        
        if score >= 5: return 3
        elif score >= 3: return 2
        elif score >= 1: return 1
        return 0

    def predict_eta(self, features: list):
        """
        Features: [distance_km, traffic_level, weather_condition, is_rush_hour]
        Returns: float (minutes)
        """
        if self.eta_model and self.eta_scaler:
            try:
                X = np.array([features])
                X_scaled = self.eta_scaler.transform(X)
                X_tensor = torch.FloatTensor(X_scaled)
                with torch.no_grad():
                    output = self.eta_model(X_tensor)
                    return max(1.0, output.item())
            except Exception as e:
                print(f"Inference error (ETA): {e}, falling back.")

        # Fallback Heuristic
        dist = features[0]
        return dist * 2.0 # simplified 30km/h assumption

ml_service = MLService()
