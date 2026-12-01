"""Create the initial owner and send the password setup link."""

import argparse

from pydantic import EmailStr, TypeAdapter

from app.config import get_settings
from app.services.admin_auth import auth_request


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("email")
    args = parser.parse_args()
    email = TypeAdapter(EmailStr).validate_python(args.email)
    auth_request(
        "POST",
        "admin/users",
        elevated=True,
        body={"email": email, "email_confirm": True, "app_metadata": {"assetto_role": "owner"}},
    )
    print("Administrador geral criado.")
    auth_request(
        "POST", "recover", body={"email": email},
        params={"redirect_to": get_settings().admin_redirect_url},
    )
    print("Link para definir a senha solicitado.")


if __name__ == "__main__":
    main()
