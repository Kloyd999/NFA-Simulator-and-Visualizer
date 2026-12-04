"""API contract and persistence tests (Phase 2 & Phase 3, A01-A11, B05)."""

from __future__ import annotations

from unittest.mock import patch

from django.db import DatabaseError
from django.test import TestCase
from rest_framework.test import APIClient

from projects.models import AlphabetSymbol, Project, State, Transition


N8_NFA = {
    "alphabet": ["0", "1"],
    "states": [
        {"name": "q0", "x": 120.0, "y": 180.0, "isInitial": True, "isAccepting": False},
        {"name": "q1", "x": 320.0, "y": 180.0, "isInitial": False, "isAccepting": False},
        {"name": "q2", "x": 520.0, "y": 180.0, "isInitial": False, "isAccepting": True},
    ],
    "transitions": [
        {"source": "q0", "target": "q0", "symbol": "0", "isEpsilon": False},
        {"source": "q0", "target": "q1", "symbol": "1", "isEpsilon": False},
        {"source": "q1", "target": "q2", "symbol": "0", "isEpsilon": False},
        {"source": "q1", "target": "q0", "symbol": "1", "isEpsilon": False},
        {"source": "q1", "target": "q2", "symbol": "", "isEpsilon": True},
        {"source": "q2", "target": "q2", "symbol": "0", "isEpsilon": False},
    ],
}


class StatelessNfaApiTests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()

    def test_validate_endpoint_returns_200_with_errors_and_input_errors(self) -> None:
        bad_nfa = {
            "alphabet": ["0", "1"],
            "states": [
                {"name": "q0", "x": 0, "y": 0, "isInitial": False, "isAccepting": False},
                {"name": "q3", "x": 100, "y": 0, "isInitial": False, "isAccepting": False},
            ],
            "transitions": [],
        }
        resp = self.client.post(
            "/api/nfa/validate/",
            {"nfa": bad_nfa, "inputs": ["101", "12"]},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertFalse(data["valid"])
        self.assertTrue(any(e["code"] == "NO_INITIAL_STATE" for e in data["errors"]))
        self.assertEqual(
            data["inputErrors"],
            [{"index": 1, "input": "12", "invalidSymbols": ["2"]}],
        )

    def test_table_endpoint_n8(self) -> None:
        resp = self.client.post("/api/nfa/table/", {"nfa": N8_NFA}, format="json")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["columns"], ["0", "1", "ε"])
        self.assertEqual(data["rows"][0]["label"], "→q0")
        self.assertEqual(data["rows"][2]["label"], "*q2")

    def test_step_simulation_endpoint_n8(self) -> None:
        resp = self.client.post(
            "/api/nfa/simulate/step/",
            {"nfa": N8_NFA, "input": "10"},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertTrue(data["accepted"])
        self.assertEqual(data["stepCount"], 3)
        self.assertEqual(data["finalStates"], ["q2"])
        self.assertEqual(data["steps"][1]["activeAfter"], ["q1", "q2"])

    def test_a10_simulation_on_invalid_nfa_returns_422(self) -> None:
        bad_nfa = {
            "alphabet": ["0"],
            "states": [{"name": "q0", "x": 0, "y": 0, "isInitial": False, "isAccepting": True}],
            "transitions": [],
        }
        resp = self.client.post(
            "/api/nfa/simulate/step/",
            {"nfa": bad_nfa, "input": "0"},
            format="json",
        )
        self.assertEqual(resp.status_code, 422)
        err = resp.json()["error"]
        self.assertEqual(err["code"], "INVALID_NFA")
        self.assertTrue(any(d["code"] == "NO_INITIAL_STATE" for d in err["details"]))

    def test_step_simulation_invalid_input_returns_422(self) -> None:
        resp = self.client.post(
            "/api/nfa/simulate/step/",
            {"nfa": N8_NFA, "input": "12"},
            format="json",
        )
        self.assertEqual(resp.status_code, 422)
        self.assertEqual(resp.json()["error"]["code"], "INVALID_INPUT")

    def test_batch_simulation_and_b05_limit(self) -> None:
        resp = self.client.post(
            "/api/nfa/simulate/batch/",
            {"nfa": N8_NFA, "inputs": ["10", "", "12", "11"]},
            format="json",
        )
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["summary"], {"total": 4, "accepted": 1, "rejected": 2, "invalid": 1})

        # B05: 501 inputs -> 400
        too_many = ["0"] * 501
        resp_limit = self.client.post(
            "/api/nfa/simulate/batch/",
            {"nfa": N8_NFA, "inputs": too_many},
            format="json",
        )
        self.assertEqual(resp_limit.status_code, 400)
        self.assertIn("error", resp_limit.json())


class ProjectPersistenceApiTests(TestCase):
    def setUp(self) -> None:
        self.client = APIClient()

    def test_a01_create_and_get_empty_project(self) -> None:
        resp = self.client.post(
            "/api/projects/",
            {"name": "Empty Project", "description": "Initial draft"},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        created = resp.json()
        self.assertEqual(created["name"], "Empty Project")
        self.assertEqual(created["nfa"], {"alphabet": [], "states": [], "transitions": []})

        get_resp = self.client.get(f"/api/projects/{created['id']}/")
        self.assertEqual(get_resp.status_code, 200)
        self.assertEqual(get_resp.json()["nfa"], {"alphabet": [], "states": [], "transitions": []})

    def test_a02_put_and_get_round_trip(self) -> None:
        resp = self.client.post(
            "/api/projects/",
            {"name": "Example N8", "description": "Lecture 4", "nfa": N8_NFA},
            format="json",
        )
        self.assertEqual(resp.status_code, 201)
        pid = resp.json()["id"]

        put_resp = self.client.put(
            f"/api/projects/{pid}/",
            {"name": "Example N8 Updated", "description": "Updated desc", "nfa": N8_NFA},
            format="json",
        )
        self.assertEqual(put_resp.status_code, 200)

        get_resp = self.client.get(f"/api/projects/{pid}/")
        self.assertEqual(get_resp.status_code, 200)
        loaded = get_resp.json()
        self.assertEqual(loaded["name"], "Example N8 Updated")
        self.assertEqual(loaded["nfa"]["alphabet"], ["0", "1"])
        self.assertEqual(loaded["nfa"]["states"], N8_NFA["states"])
        self.assertEqual(len(loaded["nfa"]["transitions"]), len(N8_NFA["transitions"]))
        self.assertIn(
            {"source": "q1", "target": "q2", "symbol": "", "isEpsilon": True},
            loaded["nfa"]["transitions"],
        )

        list_resp = self.client.get("/api/projects/")
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(list_resp.json()[0]["stateCount"], 3)

    def test_a03_put_two_initial_states_rejected_400_and_unchanged(self) -> None:
        resp = self.client.post(
            "/api/projects/",
            {"name": "Two Initial Check", "nfa": N8_NFA},
            format="json",
        )
        pid = resp.json()["id"]

        bad_nfa = {
            "alphabet": ["0"],
            "states": [
                {"name": "q0", "x": 10, "y": 20, "isInitial": True, "isAccepting": False},
                {"name": "q1", "x": 30, "y": 40, "isInitial": True, "isAccepting": True},
            ],
            "transitions": [],
        }
        put_resp = self.client.put(
            f"/api/projects/{pid}/",
            {"name": "Two Initial Check", "nfa": bad_nfa},
            format="json",
        )
        self.assertEqual(put_resp.status_code, 400)
        self.assertEqual(put_resp.json()["error"]["code"], "INVALID_NFA")

        # Stored project unchanged
        loaded = self.client.get(f"/api/projects/{pid}/").json()
        self.assertEqual(len(loaded["nfa"]["states"]), 3)

    def test_a04_put_invalid_transition_or_db_error_rolls_back(self) -> None:
        resp = self.client.post(
            "/api/projects/",
            {"name": "Rollback Test", "nfa": N8_NFA},
            format="json",
        )
        pid = resp.json()["id"]

        # Invalid transition target
        bad_nfa = {
            "alphabet": ["0"],
            "states": [{"name": "q0", "x": 0, "y": 0, "isInitial": True, "isAccepting": True}],
            "transitions": [{"source": "q0", "target": "missing", "symbol": "0", "isEpsilon": False}],
        }
        put_resp = self.client.put(
            f"/api/projects/{pid}/",
            {"name": "Rollback Test", "nfa": bad_nfa},
            format="json",
        )
        self.assertEqual(put_resp.status_code, 400)
        loaded = self.client.get(f"/api/projects/{pid}/").json()
        self.assertEqual(len(loaded["nfa"]["states"]), 3)

        # Simulated DB error mid-transaction rolls back old deletes too and returns 500
        with patch("projects.services.Transition.objects.bulk_create", side_effect=DatabaseError("boom")):
            with self.assertLogs("config.exceptions", level="ERROR"):
                err_resp = self.client.put(
                    f"/api/projects/{pid}/",
                    {
                        "name": "Renamed During Failed Tx",
                        "nfa": {
                            "alphabet": ["a"],
                            "states": [{"name": "s0", "x": 1, "y": 2, "isInitial": True, "isAccepting": True}],
                            "transitions": [{"source": "s0", "target": "s0", "symbol": "a", "isEpsilon": False}],
                        },
                    },
                    format="json",
                )
        self.assertEqual(err_resp.status_code, 500)
        self.assertEqual(err_resp.json()["error"]["code"], "INTERNAL_SERVER_ERROR")
        project = Project.objects.get(pk=pid)
        self.assertEqual(project.name, "Rollback Test")
        self.assertEqual(project.states.count(), 3)

    def test_a05_delete_project_cascades(self) -> None:
        resp = self.client.post("/api/projects/", {"name": "To Delete", "nfa": N8_NFA}, format="json")
        pid = resp.json()["id"]
        del_resp = self.client.delete(f"/api/projects/{pid}/")
        self.assertEqual(del_resp.status_code, 204)
        self.assertEqual(Project.objects.filter(pk=pid).count(), 0)
        self.assertEqual(State.objects.filter(project_id=pid).count(), 0)
        self.assertEqual(AlphabetSymbol.objects.filter(project_id=pid).count(), 0)
        self.assertEqual(Transition.objects.filter(project_id=pid).count(), 0)

    def test_a06_a07_a08_update_delete_transition_and_state(self) -> None:
        pid = self.client.post("/api/projects/", {"name": "Mutate Test", "nfa": N8_NFA}, format="json").json()["id"]

        # A06 & A07: delete one transition, add another
        modified = {
            "alphabet": ["0", "1"],
            "states": N8_NFA["states"],
            "transitions": N8_NFA["transitions"][:-1]
            + [{"source": "q2", "target": "q0", "symbol": "1", "isEpsilon": False}],
        }
        self.client.put(f"/api/projects/{pid}/", {"name": "Mutate Test", "nfa": modified}, format="json")
        loaded = self.client.get(f"/api/projects/{pid}/").json()["nfa"]
        self.assertNotIn({"source": "q2", "target": "q2", "symbol": "0", "isEpsilon": False}, loaded["transitions"])
        self.assertIn({"source": "q2", "target": "q0", "symbol": "1", "isEpsilon": False}, loaded["transitions"])

        # A08: delete state q2 and its transitions
        without_q2 = {
            "alphabet": ["0", "1"],
            "states": N8_NFA["states"][:2],
            "transitions": [
                {"source": "q0", "target": "q0", "symbol": "0", "isEpsilon": False},
                {"source": "q0", "target": "q1", "symbol": "1", "isEpsilon": False},
                {"source": "q1", "target": "q0", "symbol": "1", "isEpsilon": False},
            ],
        }
        self.client.put(f"/api/projects/{pid}/", {"name": "Mutate Test", "nfa": without_q2}, format="json")
        loaded2 = self.client.get(f"/api/projects/{pid}/").json()["nfa"]
        self.assertEqual(len(loaded2["states"]), 2)
        self.assertEqual(len(loaded2["transitions"]), 3)

    def test_a09_duplicate_epsilon_transition_rejected(self) -> None:
        dup_eps_nfa = {
            "alphabet": ["0"],
            "states": [
                {"name": "q0", "x": 0, "y": 0, "isInitial": True, "isAccepting": False},
                {"name": "q1", "x": 100, "y": 0, "isInitial": False, "isAccepting": True},
            ],
            "transitions": [
                {"source": "q0", "target": "q1", "symbol": "", "isEpsilon": True},
                {"source": "q0", "target": "q1", "symbol": "", "isEpsilon": True},
            ],
        }
        resp = self.client.post(
            "/api/projects/",
            {"name": "Dup Eps", "nfa": dup_eps_nfa},
            format="json",
        )
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["error"]["code"], "INVALID_NFA")

    def test_a11_get_missing_project_returns_404_standard_error(self) -> None:
        resp = self.client.get("/api/projects/99999/")
        self.assertEqual(resp.status_code, 404)
        self.assertEqual(resp.json()["error"]["code"], "NOT_FOUND")

    def test_duplicate_project_name_case_insensitive_rejected(self) -> None:
        self.client.post("/api/projects/", {"name": "My Automaton"}, format="json")
        resp = self.client.post("/api/projects/", {"name": "my automaton"}, format="json")
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["error"]["code"], "DUPLICATE_PROJECT_NAME")
