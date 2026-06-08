from __future__ import annotations

from app.admin.gate import parse_admin_emails


def test_parse_admin_emails_empty() -> None:
    assert parse_admin_emails("") == set()


def test_parse_admin_emails_single() -> None:
    assert parse_admin_emails("admin@example.com") == {"admin@example.com"}


def test_parse_admin_emails_strips_whitespace() -> None:
    assert parse_admin_emails(" a@x.com , b@x.com ") == {"a@x.com", "b@x.com"}


def test_parse_admin_emails_lowercases() -> None:
    assert parse_admin_emails("ADMIN@EXAMPLE.COM") == {"admin@example.com"}


def test_parse_admin_emails_drops_empties() -> None:
    assert parse_admin_emails("a@x.com,,,b@x.com,") == {"a@x.com", "b@x.com"}


def test_parse_admin_emails_dedupes_case_variants() -> None:
    assert parse_admin_emails("Admin@x.com,admin@X.COM") == {"admin@x.com"}
