from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_admin_overview_and_teacher_class_subject_exam_crud(client: TestClient):
    admin_hdrs = auth_headers(client, "admin@portal.edu", "Admin@123")

    overview = client.get("/admin/overview", headers=admin_hdrs)
    assert overview.status_code == 200
    data = overview.json()
    assert data["total_students"] == 6
    assert data["total_teachers"] == 2
    assert data["total_classes"] == 2
    assert data["total_subjects"] == 5
    assert data["average_marks_pct"] > 0
    assert data["attendance_rate_pct"] > 0

    # Create teacher
    teacher_res = client.post(
        "/teachers",
        headers=admin_hdrs,
        json={
            "name": "Prof. Arjun Roy",
            "email": "arjun@portal.edu",
            "password": "Teacher@123",
        },
    )
    assert teacher_res.status_code == 201
    teacher = teacher_res.json()

    # Create class
    class_res = client.post(
        "/classes",
        headers=admin_hdrs,
        json={"name": "Grade 11 - A", "year": 2026},
    )
    assert class_res.status_code == 201
    new_class = class_res.json()

    # Create subject assigned to class & teacher
    subj_res = client.post(
        "/subjects",
        headers=admin_hdrs,
        json={
            "name": "Biology",
            "class_id": new_class["id"],
            "teacher_id": teacher["id"],
        },
    )
    assert subj_res.status_code == 201
    assert subj_res.json()["teacher_name"] == "Prof. Arjun Roy"

    # Create exam
    exam_res = client.post(
        "/exams",
        headers=admin_hdrs,
        json={"name": "Pop Quiz", "date": "2026-12-20", "max_marks": 50},
    )
    assert exam_res.status_code == 201
    assert exam_res.json()["max_marks"] == 50

    # Clean up created resources
    assert client.delete(f"/exams/{exam_res.json()['id']}", headers=admin_hdrs).status_code == 204
    assert client.delete(f"/subjects/{subj_res.json()['id']}", headers=admin_hdrs).status_code == 204
    assert client.delete(f"/classes/{new_class['id']}", headers=admin_hdrs).status_code == 204
    assert client.delete(f"/teachers/{teacher['id']}", headers=admin_hdrs).status_code == 204
