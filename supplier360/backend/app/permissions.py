"""Catalogue of permissions and the default role matrix. Administrators can adjust roles at runtime."""

PERMISSIONS: dict[str, str] = {
    "users.manage": "Create, edit and deactivate user accounts and role permissions",
    "settings.manage": "Configure criteria, weights, thresholds, institutions and notifications",
    "audit.view": "View and verify the audit trail",
    "analytics.view": "View dashboards, rankings, comparisons and value-for-money analytics",
    "suppliers.view": "View supplier profiles and scorecards",
    "suppliers.view_sensitive": "View TIN, contact details and registration documents",
    "suppliers.manage": "Register suppliers, edit profiles and change supplier status",
    "contracts.view": "View contracts, deliveries and obligations",
    "contracts.manage": "Create and edit contracts and purchase orders",
    "contracts.monitor": "Record milestones, amendments, breaches, compliance checks and documented costs",
    "deliveries.record": "Record deliveries",
    "inspections.record": "Record delivery inspections and quality assessments",
    "evaluations.view": "View evaluation records",
    "evaluations.initiate": "Open evaluations and assign evaluators",
    "evaluations.score": "Score and submit assigned evaluations",
    "evaluations.approve": "Approve, return, publish and correct evaluations",
    "documents.upload": "Upload supporting documents",
    "actions.manage": "Create and close corrective actions",
    "disputes.respond": "Respond to supplier clarifications and disputes",
    "insights.view": "View risk indicators and analytical insights",
    "insights.review": "Record the human review of an insight",
    "consistency.view": "View scoring-consistency checks on evaluators",
    "reports.generate": "Generate and export reports",
    "portal.access": "Use the supplier portal for the linked supplier only",
}

_READ = ["analytics.view", "suppliers.view", "contracts.view", "evaluations.view", "insights.view", "reports.generate"]

ROLES: dict[str, tuple[str, str, list[str]]] = {
    "admin": (
        "System Administrator",
        "Manages users, roles, evaluation criteria and system settings",
        [*_READ, "users.manage", "settings.manage", "audit.view", "suppliers.view_sensitive", "suppliers.manage",
         "consistency.view", "documents.upload"],
    ),
    "procurement_officer": (
        "Procurement Officer",
        "Registers suppliers and contracts, opens and approves evaluations",
        [*_READ, "suppliers.view_sensitive", "suppliers.manage", "contracts.manage", "deliveries.record",
         "evaluations.initiate", "evaluations.approve", "documents.upload", "actions.manage", "disputes.respond",
         "insights.review"],
    ),
    "contract_manager": (
        "Contract Manager",
        "Tracks delivery, milestones and contractual compliance",
        [*_READ, "contracts.monitor", "deliveries.record", "inspections.record", "documents.upload", "actions.manage",
         "insights.review"],
    ),
    "evaluator": (
        "Evaluation Committee",
        "Independently scores suppliers and submits evaluations",
        ["analytics.view", "suppliers.view", "contracts.view", "evaluations.view", "insights.view",
         "inspections.record", "evaluations.score", "documents.upload"],
    ),
    "auditor": (
        "Internal Auditor",
        "Reviews evidence, scoring consistency and the audit trail",
        [*_READ, "suppliers.view_sensitive", "audit.view", "consistency.view"],
    ),
    "supplier": ("Supplier", "Views published evaluations and responds to feedback", ["portal.access"]),
}
