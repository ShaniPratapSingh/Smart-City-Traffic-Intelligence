from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_demo_accounts_can_login():
    response = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "admin123"},
    )

    assert response.status_code == 200, response.text
    data = response.json()
    assert data["role"] == "admin"
    assert data["username"] == "admin"
    assert data["access_token"]
    assert data["refresh_token"]
