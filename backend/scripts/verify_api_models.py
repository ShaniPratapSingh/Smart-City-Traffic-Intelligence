import sys
import httpx

BASE_URL = "http://127.0.0.1:8000"

def run_verification():
    print("=== Starting API and ML Model Verification ===")
    client = httpx.Client(base_url=BASE_URL, timeout=10.0)

    # 1. Check Root Endpoint
    try:
        res = client.get("/")
        print(f"GET /: Status {res.status_code} -> {res.json()}")
    except Exception as e:
        print(f"CRITICAL: Could not reach backend server: {e}")
        sys.exit(1)

    # 2. Check Health
    res_health = client.get("/health")
    print(f"GET /health: Status {res_health.status_code} -> {res_health.json()}")

    # 3. Log in as admin to get token
    print("\nAuthenticating as admin...")
    login_payload = {"username": "admin", "password": "admin123"}
    res_login = client.post("/api/auth/login", json=login_payload)
    if res_login.status_code != 200:
        print(f"FAILED: Login failed: {res_login.status_code} - {res_login.text}")
        sys.exit(1)
    
    token = res_login.json()["access_token"]
    print("Login successful! Access token acquired.")
    client.headers["Authorization"] = f"Bearer {token}"

    # 4. Verify API Endpoints and Models
    endpoints = [
        ("/api/auth/profile", "GET", None, "User Profile"),
        ("/api/violations", "GET", None, "Violation Records"),
        ("/api/violations/filters", "GET", None, "Violation Filters"),
        ("/api/hotspots", "GET", None, "Hotspots ML Model"),
        ("/api/forecast", "GET", None, "Forecasting ML Model"),
        ("/api/recommendations", "GET", None, "Resource Recommendations"),
        ("/api/alerts", "GET", None, "Alert Center"),
        ("/api/copilot", "GET", None, "Copilot AI Insights"),
        ("/api/models", "GET", None, "Registered Models list"),
        ("/api/analytics/dashboard", "GET", None, "Analytics Summary"),
        ("/api/camera-center", "GET", None, "Live Camera Center"),
    ]

    print("\n--- Querying API & Model Endpoints ---")
    all_passed = True
    for path, method, payload, label in endpoints:
        try:
            if method == "GET":
                r = client.get(path)
            else:
                r = client.post(path, json=payload)
            
            if r.status_code == 200:
                data = r.json()
                item_count = len(data) if isinstance(data, list) else "N/A"
                print(f"✅ {label:<25} ({path}): Status 200 (Items: {item_count})")
            else:
                print(f"❌ {label:<25} ({path}): Failed with status {r.status_code} -> {r.text}")
                all_passed = False
        except Exception as err:
            print(f"💥 {label:<25} ({path}): Exception occurred: {err}")
            all_passed = False

    print("\n=============================================")
    if all_passed:
        print("🎉 Verification complete. ALL APIs and ML models are running successfully!")
    else:
        print("⚠️ Verification complete. Some endpoints returned errors or failures.")

if __name__ == "__main__":
    run_verification()
