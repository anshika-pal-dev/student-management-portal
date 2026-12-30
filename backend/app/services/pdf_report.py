from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..schemas import ReportCardResponse


def render_report_card_pdf(report: ReportCardResponse) -> bytes:
    """Render a structured, print-ready PDF report card for a student."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"Report Card - {report.student.name}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "ReportTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "ReportSubtitle",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#475569"),
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#1E293B"),
        spaceBefore=10,
        spaceAfter=6,
    )

    elements = [
        Paragraph("Official Academic Report Card", title_style),
        Paragraph("EduPulse Student Management Portal", subtitle_style),
    ]

    info_data = [
        ["Student Name", report.student.name, "Roll Number", report.student.roll_no],
        [
            "Class",
            report.student.class_name or "Unassigned",
            "Email",
            report.student.email,
        ],
        [
            "Overall Average",
            f"{report.overall_percentage:.1f}% ({report.overall_obtained:.0f}/{report.overall_max:.0f})",
            "Overall Grade",
            report.overall_grade,
        ],
        [
            "Attendance Rate",
            f"{report.attendance_rate_pct:.1f}%",
            "Enrolled Subjects",
            str(len(report.subject_summaries)),
        ],
    ]

    info_table = Table(info_data, colWidths=[34 * mm, 58 * mm, 34 * mm, 52 * mm])
    info_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F1F5F9")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#F1F5F9")),
                ("TEXTCOLOR", (0, 0), (-1, -1), colors.HexColor("#0F172A")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    elements.append(info_table)
    elements.append(Spacer(1, 8))

    # Subject summary table
    elements.append(Paragraph("Subject-Wise Performance", section_style))
    subject_rows = [
        ["Subject", "Teacher", "Exams", "Score", "Avg %", "Grade", "Attendance"]
    ]
    for sub in report.subject_summaries:
        subject_rows.append(
            [
                sub.subject_name,
                sub.teacher_name or "TBA",
                str(sub.exams_taken),
                f"{sub.total_obtained:.0f}/{sub.total_max:.0f}",
                f"{sub.average_pct:.1f}%",
                sub.grade,
                f"{sub.attendance_rate_pct:.1f}%",
            ]
        )
    if len(subject_rows) == 1:
        subject_rows.append(["No subjects recorded", "-", "0", "0/0", "0.0%", "N/A", "0.0%"])

    sub_table = Table(
        subject_rows,
        colWidths=[42 * mm, 36 * mm, 16 * mm, 24 * mm, 20 * mm, 16 * mm, 24 * mm],
    )
    sub_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A8A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (2, 0), (-1, -1), "CENTER"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(sub_table)
    elements.append(Spacer(1, 8))

    # Exam breakdown table
    elements.append(Paragraph("Exam Marks History", section_style))
    mark_rows = [["Exam", "Date", "Subject", "Marks Obtained", "Max Marks", "Percentage"]]
    for m in report.marks:
        mark_rows.append(
            [
                m.exam_name,
                m.exam_date.isoformat(),
                m.subject_name,
                f"{m.marks_obtained:.1f}",
                f"{m.max_marks:.1f}",
                f"{m.percentage:.1f}%",
            ]
        )
    if len(mark_rows) == 1:
        mark_rows.append(["No exam entries", "-", "-", "-", "-", "-"])

    mark_table = Table(
        mark_rows,
        colWidths=[38 * mm, 24 * mm, 46 * mm, 24 * mm, 22 * mm, 24 * mm],
    )
    mark_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F172A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("ALIGN", (3, 0), (-1, -1), "CENTER"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    elements.append(mark_table)

    doc.build(elements)
    return buffer.getvalue()
