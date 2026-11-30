"""Trasy biblioteki: odczyt i zapis utworów oraz planów zalogowanego użytkownika."""

import sqlite3

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from .. import library
from ..deps import current_user, get_conn, require_app_header
from ..errors import Conflict
from ..schemas import LibraryIn, LibraryOut, RevisionOut

router = APIRouter(prefix="/api/library", tags=["Plany"])


@router.get("", response_model=LibraryOut)
def get_library(user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)):
    return library.get_library(conn, user["id"])


@router.put(
    "",
    response_model=RevisionOut,
    dependencies=[Depends(require_app_header)],
    responses={409: {"description": "Plany zmieniły się na innym urządzeniu; odpowiedź zawiera najnowszą wersję."}},
)
def save_library(body: LibraryIn, user: dict = Depends(current_user), conn: sqlite3.Connection = Depends(get_conn)):
    data = body.model_dump(exclude_none=True, exclude={"revision"})
    try:
        return {"revision": library.save_library(conn, user["id"], data, body.revision)}
    except Conflict as conflict:
        # Zwracamy aktualny stan, żeby frontend mógł od razu go wczytać.
        return JSONResponse(
            status_code=409,
            content={"detail": conflict.message, "library": library.get_library(conn, user["id"])},
        )
