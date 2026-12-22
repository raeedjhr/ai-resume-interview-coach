import base64
import io
from zipfile import ZipFile
import pytest
from PIL import Image
from pypdf import PdfReader
from app.schemas import ResumeData
from app.services.exporter import export_resume_docx, export_resume_pdf


def sample(position, layout):
    out = io.BytesIO()
    Image.new("RGB", (240, 300), "green").save(out, "JPEG")
    return ResumeData.model_validate(
        dict(
            contact=dict(full_name="Test Candidate"),
            summary="Hidden summary",
            languages=[dict(language="English", proficiency="CEFR C1")],
            personal_details=dict(notice_period="30 days", date_of_birth="SECRET"),
            awards=[dict(title="Merit", description="Volunteer")],
            references=[dict(name="Referee", email="test@example.com")],
            custom_sections=[
                dict(
                    id="vol",
                    title="Volunteering",
                    items=[dict(heading="Coordinator", bullets=["Organised event"])],
                )
            ],
            photo_data_url="data:image/jpeg;base64,"
            + base64.b64encode(out.getvalue()).decode(),
            style_config=dict(
                layout=layout,
                photo=True,
                position=position,
                shape="circle",
                ring=True,
                zoom=1.3,
                grayscale=True,
                paper="Letter",
                order=["vol", "awards"],
                hidden=["summary"],
                titles={"awards": "Medals"},
                accent="#883333",
            ),
        )
    )


@pytest.mark.parametrize(
    "position,layout",
    [
        ("top-left", "split-grid"),
        ("top-right", "formal-table"),
        ("sidebar-top", "sidebar-right"),
        ("top-center", "top-banner"),
        ("top-right", "single-column"),
        ("sidebar-top", "sidebar-left"),
    ],
)
@pytest.mark.parametrize("plain", [False, True])
def test_export(position, layout, plain):
    data = sample(position, layout)
    pdf = PdfReader(io.BytesIO(export_resume_pdf(data, language="ms", ats_plain=plain)))
    assert pdf.pages[0].mediabox.width == 612
    assert any(len(page.images) for page in pdf.pages) is not plain
    text = " ".join(p.extract_text() for p in pdf.pages)
    with ZipFile(
        io.BytesIO(export_resume_docx(data, language="ms", ats_plain=plain))
    ) as doc:
        assert any("word/media/" in n for n in doc.namelist()) is not plain
        xml = doc.read("word/document.xml").decode()
        assert 'w:w="12240"' in xml
    for output in (text, xml):
        assert "Hidden summary" not in output and "SECRET" not in output
        assert output.index("Coordinator") < output.index("Medals")
        for value in ("Bahasa", "CEFR C1", "Referee", "30 days", "Organised event"):
            assert value in output
    assert data.style_config.photo
    for secret in ("base64", "SECRET", "Referee", "style_config"):
        assert secret not in data.prompt_json()


def test_storage(client):
    r = client.post(
        "/api/resumes", json={"template_id": "modern", "content": {"summary": "Old"}}
    )
    rec = r.json()
    assert rec["content"]["style_config"]["accent"] == "#0f766e"
    url = f"/api/resumes/{rec['id']}"
    d = sample("top-center", "sidebar-left")
    d.references_on_request = True
    assert client.put(
        url, json={"language": "ms", "content": d.model_dump()}
    ).is_success
    saved = client.get(url).json()["content"]
    assert saved == d.model_dump()
    out = client.get(url + "/export/pdf?ats_plain=true")
    reader = PdfReader(io.BytesIO(out.content))
    assert not len(reader.pages[0].images)
    assert "Rujukan disediakan" in reader.pages[0].extract_text()
