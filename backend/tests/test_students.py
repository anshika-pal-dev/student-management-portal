from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_admin_student_crud_and_subject_assignment(client: TestClient):
    admin_hdrs = auth_headers(client, "admin@portal.edu", "Admin@123")

    classes = client.get("/classes", headers=admin_hdrs).json()
    subjects = client.get("/subjects", headers=admin_hdrs).json()
    class_10a = next(c for c in classes if c["name"] == "Grade 10 - A")
    math_subj = next(s for s in subjects if s["name"] == "Mathematics")
    cs_subj = next(s for s in subjects if s["name"] == "Computer Science")

    # Create student with class & subjects
    created = client.post(
        "/students",
        headers=admin_hdrs,
        json={
            "name": "Neha Joshi",
            "email": "neha@portal.edu",
            "password": "Student@123",
            "roll_no": "CS-199",
            "class_id": class_10a["id"],
            "subject_ids": [math_subj["id"], cs_subj["id"]],
        },
    )
    assert created.status_code == 201, created.text
    student = created.json()
    assert student["name"] == "Neha Joshi"
    assert student["roll_no"] == "CS-199"
    assert len(student["subjects"]) == 2

    # Update student details & reassign subjects
    updated = client.put(
        f"/students/{student['id']}",
        headers=admin_hdrs,
        json={
            "name": "Neha Sharma",
            "subject_ids": [math_subj["id"]],
        },
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Neha Sharma"
    assert [s["id"] for s in updated.json()["subjects"]] == [math_subj["id"]]

    # New student can log in with created password
    neha_hdrs = auth_headers(client, "neha@portal.edu", "Student@123")
    assert client.get("/auth/me", headers=neha_hdrs).status_code == 200

    # Delete student cleans up user as well
    deleted = client.delete(f"/students/{student['id']}", headers=admin_hdrs)
    assert deleted.status_code == 204
    assert client.get(f"/students/{student['id']}", headers=admin_hdrs).status_code == 404


def test_student_cannot_view_other_students_report_card(client: TestClient):
    aarav_hdrs = auth_headers(client, "aarav@portal.edu", "Student@123")
    riya_hdrs = auth_headers(client, "riya@portal.edu", "Student@123")

    aarav_me = client.get("/auth/me", headers=aarav_hdrs).json()
    riya_me = client.get("/auth/me", headers=riya_hdrs).json()

    own_rc = client.get(f"/students/{aarav_me['student_id']}/report-card", headers=aarav_hdrs)
    assert own_rc.status_code == 200

    other_rc = client.get(f"/students/{riya_me['student_id']}/report-card", headers=aarav_hdrs)
    assert other_rc.status_code == 403
