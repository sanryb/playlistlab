"""Trasy kont: rejestracja, logowanie, wylogowanie, dane konta, zmiana hasła, eksport i usunięcie."""

import sqlite3

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response

from .. import accounts, library, mailer
from ..deps import SESSION_COOKIE, current_user, get_conn, require_app_header, session_token
from ..errors import TooManyRequests
from ..schemas import AccountDeleteIn, AccountUpdateIn, ResetConfirmIn, ResetRequestIn, Credentials, PasswordChangeIn, RegisterIn, UserOut

router = APIRouter(prefix="/api/auth", tags=["Konto"])


def _set_session_cookie(request: Request, response: Response, token: str) -> None:
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=accounts.SESSION_DAYS * 24 * 3600,
        httponly=True,  # JavaScript nie ma dostępu do tokenu
        samesite="lax",
        secure=request.app.state.secure_cookies,
        path="/",
    )


@router.post("/register", response_model=UserOut, status_code=201, dependencies=[Depends(require_app_header)])
def register(body: RegisterIn, request: Request, response: Response, conn: sqlite3.Connection = Depends(get_conn)):
    """Zakłada konto i od razu loguje. Opcjonalnie zapisuje plany przeniesione z przeglądarki."""
    client = request.client.host if request.client else "?"
    if not request.app.state.register_limiter.allowed(client):
        raise TooManyRequests("Z tego adresu założono już kilka kont. Spróbuj ponownie za godzinę.")
    user = accounts.register(conn, body.name, body.email, body.password)
    if body.library is not None:
        library.save_library(conn, user["id"], body.library.model_dump(exclude_none=True), 0)
    _set_session_cookie(request, response, accounts.create_session(conn, user["id"]))
    return user


@router.post("/login", response_model=UserOut, dependencies=[Depends(require_app_header)])
def login(body: Credentials, request: Request, response: Response, conn: sqlite3.Connection = Depends(get_conn)):
    user = accounts.authenticate(conn, body.email, body.password, request.app.state.limiter)
    _set_session_cookie(request, response, accounts.create_session(conn, user["id"]))
    return user


@router.post("/logout", status_code=204, dependencies=[Depends(require_app_header)])
def logout(request: Request, conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    accounts.end_session(conn, session_token(request))
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, samesite="lax")
    return response


@router.get("/me", response_model=UserOut)
def me(user: dict = Depends(current_user)):
    return user


@router.post("/password", status_code=204, dependencies=[Depends(require_app_header)])
def change_password(
    body: PasswordChangeIn,
    request: Request,
    user: dict = Depends(current_user),
    conn: sqlite3.Connection = Depends(get_conn),
) -> Response:
    """Zmienia hasło i wylogowuje pozostałe urządzenia."""
    accounts.change_password(conn, user["id"], body.current_password, body.new_password, session_token(request))
    return Response(status_code=204)


@router.patch("/account", response_model=UserOut, dependencies=[Depends(require_app_header)])
def update_account(
    body: AccountUpdateIn,
    user: dict = Depends(current_user),
    conn: sqlite3.Connection = Depends(get_conn),
):
    """Zmienia imię lub adres e-mail. Do zmiany e-maila potrzebne jest hasło."""
    return accounts.update_account(conn, user["id"], body.name, body.email, body.password)


@router.get("/export")
def export(user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    """Pobiera wszystkie dane konta jako plik JSON."""
    import json

    body = json.dumps(accounts.export_data(conn, user["id"]), ensure_ascii=False, indent=2)
    return Response(
        body,
        media_type="application/json; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="playlistlab-moje-dane.json"'},
    )


@router.post("/delete-account", status_code=204, dependencies=[Depends(require_app_header)])
def delete_account(
    body: AccountDeleteIn,
    user: dict = Depends(current_user),
    conn: sqlite3.Connection = Depends(get_conn),
) -> Response:
    """Usuwa konto, plany i sesje. Wymaga podania hasła."""
    accounts.delete_account(conn, user["id"], body.password)
    response = Response(status_code=204)
    response.delete_cookie(SESSION_COOKIE, path="/", httponly=True, samesite="lax")
    return response


@router.get("/reset/info")
def reset_info(request: Request) -> dict:
    """Czy link resetu idzie e-mailem; ``local`` = wersja na własnym komputerze (bez HTTPS)."""
    return {"email_enabled": mailer.smtp_configured(), "local": not request.app.state.secure_cookies}


@router.post("/reset/request", status_code=204, dependencies=[Depends(require_app_header)])
def reset_request(
    body: ResetRequestIn,
    request: Request,
    background: BackgroundTasks,
    conn: sqlite3.Connection = Depends(get_conn),
) -> Response:
    """Wysyła link do ustawienia nowego hasła.

    Odpowiedź jest zawsze taka sama — nie zdradzamy, czy konto z tym adresem istnieje.
    Najwyżej 3 prośby na adres w ciągu 15 minut.
    """
    limiter = request.app.state.reset_limiter
    if limiter.allowed(body.email):
        created = accounts.create_password_reset(conn, body.email)
        if created:
            user, token = created
            link = request.app.state.app_url + "/#/reset?token=" + token
            background.add_task(
                request.app.state.send_reset_link, user["email"], user["name"], link, accounts.RESET_MINUTES
            )
    return Response(status_code=204)


@router.post("/reset/confirm", status_code=204, dependencies=[Depends(require_app_header)])
def reset_confirm(body: ResetConfirmIn, request: Request, conn: sqlite3.Connection = Depends(get_conn)) -> Response:
    """Ustawia nowe hasło z linku. Wszystkie urządzenia zostają wylogowane."""
    user = accounts.reset_password(conn, body.token, body.new_password)
    request.app.state.limiter.reset(user["email"])  # odblokuj logowanie po wcześniejszych nieudanych próbach
    return Response(status_code=204)
