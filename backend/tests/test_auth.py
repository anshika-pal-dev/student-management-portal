from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_health_check(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_login_and_me_for_all_roles(client: TestClient):
    admin_hdrs = auth_headers(client, "admin@portal.edu", "Admin@123")
    me_admin = client.get("/auth/me", headers=admin_hdrs)
    assert me_admin.status_code == 200
    assert me_admin.json()["role"] == "admin"

    teacher_hdrs = auth_headers(client, "vikram@portal.edu", "Teacher@123")
    me_teacher = client.get("/auth/me", headers=teacher_hdrs)
    assert me_teacher.status_code == 200
    assert me_teacher.json()["role"] == "teacher"

    student_hdrs = auth_headers(client, "aarav@portal.edu", "Student@123")
    me_student = client.get("/auth/me", headers=student_hdrs)
    assert me_student.status_code == 200
    body = me_student.json()
    assert body["role"] == "student"
    assert body["roll_no"] == "CS-101"
    assert body["student_id"] is not None


def test_login_rejects_wrong_password_and_unauthenticated_me(client: TestClient):
    bad_login = client.post(
        "/auth/login",
        json={"email": "admin@portal.edu", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    no_auth = client.get("/auth/me")
    assert no_auth.status_code == 401


def test_role_based_access_control(client: TestClient):
    student_hdrs = auth_headers(client, "aarav@portal.edu", "Student@123")
    teacher_hdrs = auth_headers(client, "vikram@portal.edu", "Teacher@123")

    # Student cannot hit admin overview or create students
    assert client.get("/admin/overview", headers=student_hdrs).status_code == 403
    assert client.get("/admin/overview", headers=teacher_hdrs).status_code == 403

    create_res = client.post(
        "/students",
        headers=student_hdrs,
        json={
            "name": "Blocked User",
            "email": "blocked@portal.edu",
            "password": "Password@123",
            "roll_no": "CS-999",
        },
    )
    assert create_res.status_code == 403
