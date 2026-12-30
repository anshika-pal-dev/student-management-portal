from fastapi.testclient import TestClient

from tests.conftest import auth_headers


def test_teacher_marks_attendance_and_class_analytics(client: TestClient):
    teacher_hdrs = auth_headers(client, "vikram@portal.edu", "Teacher@123")
    classes = client.get("/classes", headers=teacher_hdrs).json()
    class_10a = next(c for c in classes if c["name"] == "Grade 10 - A")

    analytics_res = client.get(
        f"/classes/{class_10a['id']}/analytics?threshold=60",
        headers=teacher_hdrs,
    )
    assert analytics_res.status_code == 200
    analytics = analytics_res.json()
    assert analytics["total_students"] == 4
    assert analytics["top_scorer"]["roll_no"] == "CS-102"
    below_rolls = [s["roll_no"] for s in analytics["students_below_threshold"]]
    assert "CS-103" in below_rolls

    # Teacher enters marks & attendance for a subject they teach (Mathematics)
    subjects = client.get("/subjects", headers=teacher_hdrs).json()
    math_subj = next(s for s in subjects if s["name"] == "Mathematics")
    exams = client.get("/exams", headers=teacher_hdrs).json()
    students = client.get(f"/classes/{class_10a['id']}/students", headers=teacher_hdrs).json()
    aarav = next(s for s in students if s["roll_no"] == "CS-101")

    mark_res = client.post(
        "/marks",
        headers=teacher_hdrs,
        json={
            "student_id": aarav["id"],
            "subject_id": math_subj["id"],
            "exam_id": exams[0]["id"],
            "marks_obtained": 95,
        },
    )
    assert mark_res.status_code == 201
    assert mark_res.json()["marks_obtained"] == 95

    # Rejects marks exceeding max_marks
    invalid_mark = client.post(
        "/marks",
        headers=teacher_hdrs,
        json={
            "student_id": aarav["id"],
            "subject_id": math_subj["id"],
            "exam_id": exams[0]["id"],
            "marks_obtained": 150,
        },
    )
    assert invalid_mark.status_code == 422

    # Teacher marks daily attendance
    att_res = client.post(
        "/attendance",
        headers=teacher_hdrs,
        json={
            "student_id": aarav["id"],
            "subject_id": math_subj["id"],
            "date": "2026-12-22",
            "status": "present",
        },
    )
    assert att_res.status_code == 201
    assert att_res.json()["status"] == "present"


def test_student_report_card_json_and_pdf_download(client: TestClient):
    student_hdrs = auth_headers(client, "aarav@portal.edu", "Student@123")
    me = client.get("/auth/me", headers=student_hdrs).json()
    sid = me["student_id"]

    marks_res = client.get(f"/students/{sid}/marks", headers=student_hdrs)
    assert marks_res.status_code == 200
    assert len(marks_res.json()) == 9

    att_res = client.get(f"/students/{sid}/attendance", headers=student_hdrs)
    assert att_res.status_code == 200
    assert att_res.json()["total_classes"] == 15

    rc_res = client.get(f"/students/{sid}/report-card", headers=student_hdrs)
    assert rc_res.status_code == 200
    rc = rc_res.json()
    assert rc["student"]["roll_no"] == "CS-101"
    assert len(rc["exam_timeline"]) == 3
    assert rc["overall_percentage"] > 80

    pdf_res = client.get(f"/students/{sid}/report-card/pdf", headers=student_hdrs)
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF")
