"""Public résumé, gallery and assistant contracts. No network access required."""
import importlib.util
import os
import re
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

from public_assets import PUBLIC_FILES, PUBLIC_ROOT


class ProfileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Load an isolated app so these tests never read local credentials or
        # change the Gemini settings used by another suite.
        spec = importlib.util.spec_from_file_location("profile_test_app", PUBLIC_ROOT / "server.py")
        cls.server = importlib.util.module_from_spec(spec)
        with patch.dict(os.environ, {"VERCEL": "1", "GEMINI_API_KEY": "test-placeholder"}):
            spec.loader.exec_module(cls.server)
        cls.client = cls.server.app.test_client()
        with cls.client.get("/profile.json") as response:
            cls.profile = response.get_json()

    def test_gallery_order_and_project_links(self):
        projects = self.profile["projects"]
        self.assertEqual([p["title"] for p in projects], [
            "Teach Chhota", "Palmivo", "Crowd Flow Optimiser", "KAVACH",
            "ExoScope", "Tracelight", "TESSERACTZ", "CodeAlpha",
        ])
        self.assertEqual(len({p["id"] for p in projects}), len(projects))
        for url in [p["url"] for p in projects] + [projects[-1]["credit"]]:
            self.assertRegex(url, r"^https://github\.com/[\w.-]+/[\w.-]+/?$")

    def test_public_resume_and_assistant_sources(self):
        self.assertEqual(self.profile["linkedin"], "https://www.linkedin.com/in/aniket-sidhu-9bb180373")
        self.assertEqual(self.profile, self.server.PROFILE)
        for fact in ("Campus Ambassador", "CampusCrew Certificate of Excellence", self.profile["linkedin"]):
            self.assertIn(fact, self.server.PERSONA)
        self.assertFalse(any(path.lower().endswith(".docx") for path in PUBLIC_FILES))
        for content in (self.server.PERSONA, (PUBLIC_ROOT / "index.html").read_text(encoding="utf-8")):
            self.assertIsNone(re.search(r"(?:\d[\s().-]*){10,}", content), "Check for a phone number")
        with self.client.get("/assets/Aniket-Sidhu-Resume.pdf") as response:
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.mimetype, "application/pdf")
            self.assertTrue(response.data.startswith(b"%PDF-"))

    def test_phone_request_uses_public_contact_without_calling_gemini(self):
        with patch.object(self.server, "_get_client") as gemini:
            result = self.client.post("/api/chat", json={"message": "What is your phone number?"})
            gemini.assert_not_called()
        answer = result.get_json()["response"]
        self.assertIn(self.profile["email"], answer)
        self.assertIn(self.profile["linkedin"], answer)

    def test_phone_number_from_model_is_replaced(self):
        generate = Mock(return_value=SimpleNamespace(text="Call +1 (202) 555-0100."))
        client = SimpleNamespace(models=SimpleNamespace(generate_content=generate))
        with patch.object(self.server, "_get_client", return_value=client):
            result = self.client.post("/api/chat", json={"message": "How do I reach you?"})
        generate.assert_called_once()
        self.assertEqual(result.get_json()["response"], self.server.CONTACT_REPLY)
