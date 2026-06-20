from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_signup_accepts_long_browser_user_agent():
    unique = uuid4().hex[:12]
    headers = {
        "Content-Type": "application/json",
        "Origin": "http://localhost:5173",
        "Referer": "http://localhost:5173/",
        "User-Agent": (
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Code/1.125.0 Chrome/148.0.7778.97 Electron/42.2.0 Safari/537.36"
        ),
    }
    payload = {
        "username": f"browser_long_agent_{unique}",
        "email": f"browser_long_agent_{unique}@example.com",
        "password": "StrongPass1!",
        "role": "admin",
    }

    response = client.post("/api/auth/signup", json=payload, headers=headers)

    assert response.status_code == 200, response.text
    data = response.json()
    assert data["username"] == payload["username"]
    assert data["role"] == "admin"
