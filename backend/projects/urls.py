"""URL routing for projects and stateless NFA endpoints."""

from django.urls import path

from .views import (
    NfaBatchSimulateView,
    NfaStepSimulateView,
    NfaTableView,
    NfaValidateView,
    ProjectDetailView,
    ProjectListCreateView,
)

urlpatterns = [
    path("projects/", ProjectListCreateView.as_view(), name="project-list-create"),
    path("projects/<int:pk>/", ProjectDetailView.as_view(), name="project-detail"),
    path("nfa/validate/", NfaValidateView.as_view(), name="nfa-validate"),
    path("nfa/table/", NfaTableView.as_view(), name="nfa-table"),
    path("nfa/simulate/step/", NfaStepSimulateView.as_view(), name="nfa-simulate-step"),
    path("nfa/simulate/batch/", NfaBatchSimulateView.as_view(), name="nfa-simulate-batch"),
]
